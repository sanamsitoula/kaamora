import Foundation

struct TokenPair: Equatable, Sendable {
    let access: String
    let refresh: String
}

/// An access token and the session it belongs to. A new sign-in is a new session.
struct AccessGrant: Equatable, Sendable {
    let token: String
    let generation: Int
}

enum SessionEvent: Sendable {
    case expired
}

protocol TokenRefreshing: Sendable {
    func refresh(using refreshToken: String) async throws -> TokenPair
    func revoke(_ refreshToken: String) async
}

/// Owns both tokens. The access token stays in memory. Refresh tokens rotate, so callers
/// share one refresh call and the new token is stored before anything uses it.
actor TokenManager {
    private let store: any RefreshTokenStoring
    private let refresher: any TokenRefreshing
    private var accessToken: String?
    private var refreshTask: Task<AccessGrant, any Error>?
    /// Changes at every sign-in and sign-out, so a late refresh cannot revive an old session.
    private var generation = 0
    private var eventContinuation: AsyncStream<SessionEvent>.Continuation?

    init(store: any RefreshTokenStoring, refresher: any TokenRefreshing) {
        self.store = store
        self.refresher = refresher
    }

    /// A stream for the one listener, the session model. A new call replaces the old stream.
    func events() -> AsyncStream<SessionEvent> {
        eventContinuation?.finish()
        let (stream, continuation) = AsyncStream<SessionEvent>.makeStream(
            of: SessionEvent.self,
            bufferingPolicy: .bufferingNewest(1)
        )
        eventContinuation = continuation
        return stream
    }

    func hasSavedSession() throws -> Bool {
        try store.load() != nil
    }

    func startSession(_ pair: TokenPair) throws {
        endGeneration()
        try store.save(pair.refresh)
        accessToken = pair.access
    }

    /// Clears this phone at once and tells the server in the background.
    func signOut() throws {
        let savedToken = try? store.load()
        endGeneration()
        if let savedToken {
            let refresher = self.refresher
            Task {
                await refresher.revoke(savedToken)
            }
        }
        try store.delete()
    }

    /// Forgets the session without telling the server, which has already ended it.
    func clearSession() throws {
        endGeneration()
        try store.delete()
    }

    func validAccess() async throws -> AccessGrant {
        if let accessToken {
            return AccessGrant(token: accessToken, generation: generation)
        }
        return try await sharedRefresh()
    }

    /// Returns a token newer than the refused one. Fails when that one belongs to an earlier
    /// session, so a late call is never repeated as the person who signed in next.
    func refreshedAccess(replacing refused: AccessGrant) async throws -> AccessGrant {
        guard refused.generation == generation else {
            throw APIError.sessionExpired
        }
        if let accessToken, accessToken != refused.token {
            return AccessGrant(token: accessToken, generation: generation)
        }
        return try await sharedRefresh()
    }

    /// Called when the server refuses a token that was only just issued.
    func expireSession(using grant: AccessGrant) {
        if grant.generation == generation && grant.token == accessToken {
            expire()
        }
    }

    /// Concurrent callers share one refresh.
    private func sharedRefresh() async throws -> AccessGrant {
        if let refreshTask {
            return try await refreshTask.value
        }
        let startedIn = generation
        let task = Task<AccessGrant, any Error> {
            try await self.refreshInBackgroundTime(startedIn: startedIn)
        }
        refreshTask = task
        return try await task.value
    }

    /// Leaving the app between the server's answer and the save would lose the new token.
    private func refreshInBackgroundTime(startedIn: Int) async throws -> AccessGrant {
        let hold = await BackgroundHold(name: "Refresh sign-in")
        do {
            let grant = try await performRefresh(startedIn: startedIn)
            await hold.end()
            return grant
        } catch {
            await hold.end()
            throw error
        }
    }

    private func performRefresh(startedIn: Int) async throws -> AccessGrant {
        // The saved token may already belong to the next session.
        guard generation == startedIn else {
            throw APIError.sessionExpired
        }
        defer {
            if generation == startedIn {
                refreshTask = nil
            }
        }
        guard let savedToken = try store.load() else {
            expire()
            throw APIError.sessionExpired
        }
        let pair: TokenPair
        do {
            pair = try await refresher.refresh(using: savedToken)
        } catch let error as APIError where error.isUnauthorized {
            if generation == startedIn {
                expire()
            }
            throw APIError.sessionExpired
        }
        guard generation == startedIn else {
            await refresher.revoke(pair.refresh)
            throw APIError.sessionExpired
        }
        do {
            try store.save(pair.refresh)
        } catch {
            // The old token is already dead and the new one cannot be kept.
            expire()
            throw APIError.sessionExpired
        }
        accessToken = pair.access
        return AccessGrant(token: pair.access, generation: startedIn)
    }

    private func expire() {
        endGeneration()
        // If this fails the token left behind is one the server already refuses.
        try? store.delete()
        eventContinuation?.yield(SessionEvent.expired)
    }

    private func endGeneration() {
        generation += 1
        accessToken = nil
        refreshTask = nil
    }
}

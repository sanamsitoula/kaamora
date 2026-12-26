import Foundation
import Observation

/// A message for the sign-in screen about why the user is there.
struct SessionNotice: Equatable {
    let text: String
    let isProblem: Bool
}

/// Who is signed in. The root view switches screens on `phase`.
@MainActor
@Observable
final class SessionModel {
    enum Phase: Equatable {
        case restoring
        case restoreFailed(String)
        case signedOut
        case signedIn(User)
    }

    private(set) var phase: Phase = .restoring
    /// Explains on the sign-in screen why the user is back there.
    private(set) var notice: SessionNotice?

    private let auth: any AuthServicing

    init(auth: any AuthServicing) {
        self.auth = auth
    }

    func restore() async {
        phase = .restoring
        do {
            if let user = try await auth.restoreSession() {
                phase = .signedIn(user)
            } else {
                phase = .signedOut
            }
        } catch {
            handleRestoreFailure(APIError(error))
        }
    }

    /// Runs as long as the root view exists and reacts to expired sessions.
    func watchEvents() async {
        let events = await auth.events()
        for await event in events {
            switch event {
            case .expired:
                await handleExpiry()
            }
        }
    }

    func didSignIn(_ user: User) {
        notice = nil
        phase = .signedIn(user)
    }

    func didUpdate(_ user: User) {
        // A late answer must not bring back the person who was signed in before.
        if case .signedIn(let current) = phase, current.id == user.id {
            phase = .signedIn(user)
        }
    }

    func signOut() async {
        do {
            try await auth.signOut()
            notice = nil
        } catch {
            notice = SessionNotice(
                text: "You are signed out, but the saved sign-in could not be removed. "
                    + "Unlock the phone, sign in and sign out again.",
                isProblem: true
            )
        }
        phase = .signedOut
    }

    /// Returns a message when the account could not be deleted.
    func deleteAccount() async -> String? {
        do {
            try await auth.deleteAccount()
        } catch {
            return APIError(error).message
        }
        notice = SessionNotice(text: "Your account was deleted.", isProblem: false)
        phase = .signedOut
        return nil
    }

    private func handleRestoreFailure(_ error: APIError) {
        if error == .sessionExpired {
            notice = SessionNotice(text: error.message, isProblem: true)
            phase = .signedOut
        } else {
            phase = .restoreFailed(error.message)
        }
    }

    private func handleExpiry() async {
        // A late event must not end a session that started after it.
        let hasSession = (try? await auth.hasSavedSession()) ?? false
        guard !hasSession, phase != .signedOut else {
            return
        }
        notice = SessionNotice(text: APIError.sessionExpired.message, isProblem: true)
        phase = .signedOut
    }
}

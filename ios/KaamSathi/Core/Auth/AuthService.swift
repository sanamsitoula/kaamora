import Foundation

struct SignInResult: Sendable {
    let user: User
    let isNewUser: Bool
}

struct SignUpDetails: Sendable {
    let role: UserRole
    let fullName: String
}

protocol AuthServicing: Sendable {
    func events() async -> AsyncStream<SessionEvent>
    func requestCode(phone: String) async throws -> OtpRequested
    func verify(phone: String, code: String, signUp: SignUpDetails?) async throws -> SignInResult
    /// The signed-in user, or nil when nobody is signed in on this phone.
    func restoreSession() async throws -> User?
    func hasSavedSession() async throws -> Bool
    func updateName(_ fullName: String) async throws -> User
    func signOut() async throws
    func deleteAccount() async throws
}

struct LiveAuthService: AuthServicing {
    let api: any APIRequesting
    let tokens: TokenManager

    func events() async -> AsyncStream<SessionEvent> {
        await tokens.events()
    }

    func requestCode(phone: String) async throws -> OtpRequested {
        let body = OtpRequestBody(phone: phone)
        return try await api.send(
            APIRequest<OtpRequested>.post("auth/otp/request/", json: body, needsSignIn: false)
        )
    }

    func verify(phone: String, code: String, signUp: SignUpDetails?) async throws -> SignInResult {
        let body = OtpVerifyBody(
            phone: phone,
            code: code,
            role: signUp?.role.rawValue,
            fullName: signUp?.fullName
        )
        let session = try await api.send(
            APIRequest<SessionResponse>.post("auth/otp/verify/", json: body, needsSignIn: false)
        )
        guard let refresh = session.refresh, let user = session.user else {
            throw APIError.invalidResponse
        }
        try await tokens.startSession(TokenPair(access: session.access, refresh: refresh))
        return SignInResult(user: user, isNewUser: session.isNewUser ?? false)
    }

    func restoreSession() async throws -> User? {
        guard try await tokens.hasSavedSession() else {
            return nil
        }
        return try await api.send(APIRequest<User>.get("me/"))
    }

    func hasSavedSession() async throws -> Bool {
        try await tokens.hasSavedSession()
    }

    func updateName(_ fullName: String) async throws -> User {
        try await api.send(APIRequest<User>.patch("me/", json: UserUpdateBody(fullName: fullName)))
    }

    func signOut() async throws {
        try await tokens.signOut()
    }

    func deleteAccount() async throws {
        let body = DeleteAccountBody(confirm: true)
        _ = try await api.send(APIRequest<EmptyResponse>.post("me/delete/", json: body))
        do {
            try await tokens.clearSession()
        } catch {
            // The account is gone and the server refuses the token that is left behind.
        }
    }
}

/// Talks to the refresh and logout endpoints without going through `APIClient`.
struct LiveTokenRefresher: TokenRefreshing {
    let executor: RequestExecutor

    func refresh(using refreshToken: String) async throws -> TokenPair {
        let request = try APIRequest<SessionResponse>.post(
            "auth/refresh/",
            json: RefreshBody(refresh: refreshToken),
            needsSignIn: false
        )
        let session = try await executor.perform(request, accessToken: nil)
        guard let rotated = session.refresh else {
            throw APIError.invalidResponse
        }
        return TokenPair(access: session.access, refresh: rotated)
    }

    func revoke(_ refreshToken: String) async {
        do {
            let request = try APIRequest<EmptyResponse>.post(
                "auth/logout/",
                json: RefreshBody(refresh: refreshToken),
                needsSignIn: false
            )
            _ = try await executor.perform(request, accessToken: nil)
        } catch {
            // Best effort. The token is already gone from this phone and will expire.
        }
    }
}

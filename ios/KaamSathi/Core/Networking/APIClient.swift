import Foundation

protocol APIRequesting: Sendable {
    func send<Response: Decodable & Sendable>(
        _ request: APIRequest<Response>
    ) async throws -> Response
}

/// Adds the access token, and on a 401 refreshes once and retries once.
actor APIClient: APIRequesting {
    private let executor: RequestExecutor
    private let tokens: TokenManager

    init(executor: RequestExecutor, tokens: TokenManager) {
        self.executor = executor
        self.tokens = tokens
    }

    func send<Response: Decodable & Sendable>(
        _ request: APIRequest<Response>
    ) async throws -> Response {
        guard request.needsSignIn else {
            return try await executor.perform(request, accessToken: nil)
        }
        let grant = try await tokens.validAccess()
        do {
            return try await executor.perform(request, accessToken: grant.token)
        } catch let error as APIError where error.isUnauthorized {
            let freshGrant = try await tokens.refreshedAccess(replacing: grant)
            return try await retry(request, grant: freshGrant)
        }
    }

    private func retry<Response: Decodable & Sendable>(
        _ request: APIRequest<Response>,
        grant: AccessGrant
    ) async throws -> Response {
        do {
            return try await executor.perform(request, accessToken: grant.token)
        } catch let error as APIError where error.isUnauthorized {
            await tokens.expireSession(using: grant)
            throw APIError.sessionExpired
        }
    }
}

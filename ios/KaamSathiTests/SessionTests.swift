import XCTest
@testable import KaamSathi

final class SessionTests: XCTestCase {
    private static let mePath = "/api/v1/me"
    private static let refreshPath = "/api/v1/auth/refresh"
    private static let unauthorized = StubReply(
        status: 401,
        body: "{\"error\": {\"code\": \"not_authenticated\", \"message\": \"No.\", \"fields\": {}}}"
    )

    private static func session(access: String, refresh: String) -> StubReply {
        StubReply(status: 200, body: "{\"access\": \"\(access)\", \"refresh\": \"\(refresh)\"}")
    }

    private static func callMe(_ api: APIClient, times: Int) async throws -> Int {
        try await withThrowingTaskGroup(of: User.self) { group in
            for _ in 0..<times {
                group.addTask {
                    try await api.send(APIRequest<User>.get("me/"))
                }
            }
            var finished = 0
            for try await _ in group {
                finished += 1
            }
            return finished
        }
    }

    func testConcurrentCallsShareOneRefresh() async throws {
        StubServer.shared.reset { request in
            if request.path == SessionTests.refreshPath {
                return SessionTests.session(access: "access-1", refresh: "refresh-1")
            }
            return StubReply(status: 200, body: Samples.user)
        }
        let stack = try TestStack(refreshToken: "refresh-0")

        let finished = try await Self.callMe(stack.api, times: 8)

        XCTAssertEqual(finished, 8)
        XCTAssertEqual(StubServer.shared.requests(to: Self.refreshPath).count, 1)
        XCTAssertEqual(stack.store.savedTokens(), ["refresh-1"])
        let headers = StubServer.shared.requests(to: Self.mePath).compactMap { $0.authorization }
        XCTAssertEqual(Set(headers), ["Bearer access-1"])
    }

    func testExpiredAccessTokenIsRefreshedOnceForAllCallers() async throws {
        StubServer.shared.reset { request in
            if request.path == SessionTests.refreshPath {
                return SessionTests.session(access: "fresh", refresh: "refresh-2")
            }
            if request.authorization == "Bearer fresh" {
                return StubReply(status: 200, body: Samples.user)
            }
            return SessionTests.unauthorized
        }
        let stack = try TestStack(refreshToken: nil)
        try await stack.tokens.startSession(TokenPair(access: "stale", refresh: "refresh-1"))

        let finished = try await Self.callMe(stack.api, times: 5)

        XCTAssertEqual(finished, 5)
        let refreshes = StubServer.shared.requests(to: Self.refreshPath)
        XCTAssertEqual(refreshes.count, 1)
        XCTAssertEqual(refreshes.first?.body.contains("refresh-1"), true)
        XCTAssertNil(refreshes.first?.authorization)
        XCTAssertEqual(stack.store.savedTokens(), ["refresh-1", "refresh-2"])
    }

    func testLateRefusalIsNotRepeatedAsTheNextPerson() async throws {
        let gate = DispatchSemaphore(value: 0)
        StubServer.shared.reset { request in
            guard request.authorization == "Bearer first" else {
                return StubReply(status: 200, body: Samples.user)
            }
            gate.wait()
            return SessionTests.unauthorized
        }
        let stack = try TestStack(refreshToken: nil)
        try await stack.tokens.startSession(TokenPair(access: "first", refresh: "refresh-1"))
        let api = stack.api
        let late = Task {
            try await api.send(APIRequest<User>.get("me/"))
        }
        while StubServer.shared.requests(to: Self.mePath).isEmpty {
            try await Task.sleep(nanoseconds: 5_000_000)
        }
        try await stack.tokens.clearSession()
        try await stack.tokens.startSession(TokenPair(access: "second", refresh: "refresh-2"))
        gate.signal()

        await assertFailure(.sessionExpired) {
            _ = try await late.value
        }
        XCTAssertEqual(StubServer.shared.requests(to: Self.mePath).count, 1)
        XCTAssertTrue(StubServer.shared.requests(to: Self.refreshPath).isEmpty)
        XCTAssertEqual(try stack.store.load(), "refresh-2")
    }

    func testRefusedRefreshEndsTheSession() async throws {
        StubServer.shared.reset { _ in SessionTests.unauthorized }
        let stack = try TestStack(refreshToken: "refresh-0")

        await assertFailure(.sessionExpired) {
            _ = try await stack.api.send(APIRequest<User>.get("me/"))
        }

        XCTAssertNil(try stack.store.load())
    }

    func testOfflineRefreshKeepsTheSession() async throws {
        StubServer.shared.reset { _ in
            StubReply(status: 0, failure: URLError.Code.notConnectedToInternet)
        }
        let stack = try TestStack(refreshToken: "refresh-0")

        await assertFailure(.offline) {
            _ = try await stack.api.send(APIRequest<User>.get("me/"))
        }

        XCTAssertEqual(try stack.store.load(), "refresh-0")
    }

    func testBusyServerDuringRefreshKeepsTheSession() async throws {
        let body = "{\"error\": {\"code\": \"busy\", \"message\": \"Try again.\", \"fields\": {}}}"
        StubServer.shared.reset { _ in StubReply(status: 503, body: body) }
        let stack = try TestStack(refreshToken: "refresh-0")
        do {
            _ = try await stack.api.send(APIRequest<User>.get("me/"))
            XCTFail("The server was busy.")
        } catch {
            XCTAssertEqual(APIError(error).message, "Try again.")
        }
        XCTAssertEqual(try stack.store.load(), "refresh-0")
    }

    func testWrongCodeShowsTheMessageAndDoesNotRefresh() async throws {
        StubServer.shared.reset { _ in SessionTests.unauthorized }
        let stack = try TestStack(refreshToken: "refresh-0")
        let auth = LiveAuthService(api: stack.api, tokens: stack.tokens)

        do {
            _ = try await auth.verify(phone: "9841234567", code: "000000", signUp: nil)
            XCTFail("A wrong code must fail.")
        } catch {
            XCTAssertEqual(APIError(error).message, "No.")
        }

        XCTAssertTrue(StubServer.shared.requests(to: Self.refreshPath).isEmpty)
    }

    func testDeletingTheAccountClearsTheSession() async throws {
        StubServer.shared.reset { _ in StubReply(status: 204) }
        let stack = try TestStack(refreshToken: nil)
        try await stack.tokens.startSession(TokenPair(access: "access", refresh: "refresh"))
        let auth = LiveAuthService(api: stack.api, tokens: stack.tokens)

        try await auth.deleteAccount()

        XCTAssertNil(try stack.store.load())
        let sent = StubServer.shared.requests(to: "/api/v1/me/delete")
        XCTAssertEqual(sent.first?.body, "{\"confirm\":true}")
    }

    func testRefusedDeletionKeepsTheSession() async throws {
        let body = "{\"error\": {\"code\": \"conflict\", \"message\": \"Finish your work first.\"}}"
        StubServer.shared.reset { _ in StubReply(status: 409, body: body) }
        let stack = try TestStack(refreshToken: nil)
        try await stack.tokens.startSession(TokenPair(access: "access", refresh: "refresh"))
        let auth = LiveAuthService(api: stack.api, tokens: stack.tokens)

        do {
            try await auth.deleteAccount()
            XCTFail("The server refused.")
        } catch {
            XCTAssertEqual(APIError(error).message, "Finish your work first.")
        }

        XCTAssertEqual(try stack.store.load(), "refresh")
    }

    func testAccessTokenStaysOnTheAPIAddress() throws {
        let configuration = try APIConfiguration(
            urlString: "https://api.test/api/v1/",
            requiresHTTPS: true
        )
        let api = try XCTUnwrap(URL(string: "https://api.test/api/v1/me/"))
        let otherHost = try XCTUnwrap(URL(string: "https://evil.test/api/v1/me/"))
        let plain = try XCTUnwrap(URL(string: "http://api.test/api/v1/me/"))
        XCTAssertTrue(configuration.isAPIAddress(api))
        XCTAssertFalse(configuration.isAPIAddress(otherHost))
        XCTAssertFalse(configuration.isAPIAddress(plain))
        XCTAssertThrowsError(
            try APIConfiguration(urlString: "http://api.test/", requiresHTTPS: true)
        )
    }

    private func assertFailure(
        _ expected: APIError,
        _ work: () async throws -> Void
    ) async {
        do {
            try await work()
            XCTFail("Expected \(expected)")
        } catch {
            XCTAssertEqual(APIError(error), expected)
        }
    }
}

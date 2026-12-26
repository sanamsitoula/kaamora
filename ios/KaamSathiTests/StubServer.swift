import Foundation
@testable import KaamSathi

struct StubReply: Sendable {
    let status: Int
    let body: String
    /// When set, the request fails with this error instead of getting an answer.
    let failure: URLError.Code?

    init(status: Int, body: String = "", failure: URLError.Code? = nil) {
        self.status = status
        self.body = body
        self.failure = failure
    }
}

struct RecordedRequest: Sendable {
    let method: String
    let path: String
    let authorization: String?
    let idempotencyKey: String?
    let body: String
}

/// Holds the answers for the current test and records what was asked.
final class StubServer: @unchecked Sendable {
    typealias Handler = @Sendable (RecordedRequest) -> StubReply

    static let shared = StubServer()

    private let lock = NSLock()
    private var handler: Handler?
    private var recorded: [RecordedRequest] = []

    func reset(_ newHandler: @escaping Handler) {
        lock.lock()
        defer { lock.unlock() }
        handler = newHandler
        recorded = []
    }

    func answer(_ request: RecordedRequest) -> StubReply {
        lock.lock()
        recorded.append(request)
        let current = handler
        lock.unlock()
        return current?(request) ?? StubReply(status: 500)
    }

    func requests(to path: String) -> [RecordedRequest] {
        lock.lock()
        defer { lock.unlock() }
        return recorded.filter { $0.path == path }
    }
}

/// Answers every request from `StubServer` after a short delay, so calls overlap.
final class StubURLProtocol: URLProtocol, @unchecked Sendable {
    override class func canInit(with request: URLRequest) -> Bool {
        true
    }

    override class func canonicalRequest(for request: URLRequest) -> URLRequest {
        request
    }

    override func startLoading() {
        let recorded = RecordedRequest(
            method: request.httpMethod ?? "",
            path: request.url?.path ?? "",
            authorization: request.value(forHTTPHeaderField: "Authorization"),
            idempotencyKey: request.value(forHTTPHeaderField: "Idempotency-Key"),
            body: Self.bodyText(of: request)
        )
        let reply = StubServer.shared.answer(recorded)
        DispatchQueue.global().asyncAfter(deadline: .now() + 0.05) {
            self.finish(with: reply)
        }
    }

    override func stopLoading() {}

    private func finish(with reply: StubReply) {
        if let failure = reply.failure {
            client?.urlProtocol(self, didFailWithError: URLError(failure))
            return
        }
        guard let url = request.url,
              let response = HTTPURLResponse(
                  url: url,
                  statusCode: reply.status,
                  httpVersion: "HTTP/1.1",
                  headerFields: ["Content-Type": "application/json"]
              )
        else {
            client?.urlProtocol(self, didFailWithError: URLError(.badServerResponse))
            return
        }
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: Data(reply.body.utf8))
        client?.urlProtocolDidFinishLoading(self)
    }

    /// URLSession hands the body to a protocol as a stream.
    private static func bodyText(of request: URLRequest) -> String {
        if let body = request.httpBody {
            return String(decoding: body, as: UTF8.self)
        }
        guard let stream = request.httpBodyStream else {
            return ""
        }
        stream.open()
        defer { stream.close() }
        var data = Data()
        let bufferSize = 4_096
        var buffer = [UInt8](repeating: 0, count: bufferSize)
        while true {
            let count = stream.read(&buffer, maxLength: bufferSize)
            if count <= 0 {
                break
            }
            data.append(contentsOf: buffer.prefix(count))
        }
        return String(decoding: data, as: UTF8.self)
    }
}

/// Keeps the refresh token in memory and remembers every save.
final class MemoryTokenStore: RefreshTokenStoring, @unchecked Sendable {
    private let lock = NSLock()
    private var token: String?
    private var saves: [String] = []

    init(token: String?) {
        self.token = token
    }

    func load() throws -> String? {
        lock.lock()
        defer { lock.unlock() }
        return token
    }

    func save(_ newToken: String) throws {
        lock.lock()
        defer { lock.unlock() }
        token = newToken
        saves.append(newToken)
    }

    func delete() throws {
        lock.lock()
        defer { lock.unlock() }
        token = nil
    }

    func savedTokens() -> [String] {
        lock.lock()
        defer { lock.unlock() }
        return saves
    }
}

/// The real client stack, with only the network and the Keychain replaced.
struct TestStack {
    let api: APIClient
    let tokens: TokenManager
    let store: MemoryTokenStore

    init(refreshToken: String?) throws {
        let configuration = try APIConfiguration(
            urlString: "https://api.test/api/v1/",
            requiresHTTPS: true
        )
        let sessionConfiguration = URLSessionTransport.privateConfiguration()
        sessionConfiguration.protocolClasses = [StubURLProtocol.self]
        let executor = RequestExecutor(
            configuration: configuration,
            transport: URLSessionTransport(configuration: sessionConfiguration)
        )
        let memoryStore = MemoryTokenStore(token: refreshToken)
        let manager = TokenManager(
            store: memoryStore,
            refresher: LiveTokenRefresher(executor: executor)
        )
        store = memoryStore
        tokens = manager
        api = APIClient(executor: executor, tokens: manager)
    }
}

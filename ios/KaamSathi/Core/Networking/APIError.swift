import Foundation

/// Everything that can go wrong with a call, with text that is safe to show.
enum APIError: Error, Equatable, Sendable {
    case server(ServerError)
    /// The phone has no connection, so nothing was sent.
    case offline
    case timedOut
    case network
    case invalidResponse
    case sessionExpired
    case secureStorage
    case invalidRequest
    case cancelled

    /// Turns any thrown error into an `APIError`.
    init(_ error: any Error) {
        if let apiError = error as? APIError {
            self = apiError
        } else if error is CancellationError {
            self = .cancelled
        } else if let urlError = error as? URLError {
            self = Self.kind(of: urlError.code)
        } else if error is KeychainError {
            self = .secureStorage
        } else {
            self = .invalidResponse
        }
    }

    private static func kind(of code: URLError.Code) -> APIError {
        switch code {
        case .cancelled:
            return .cancelled
        case .notConnectedToInternet, .dataNotAllowed, .internationalRoamingOff:
            return .offline
        case .timedOut:
            return .timedOut
        default:
            return .network
        }
    }

    var message: String {
        switch self {
        case .server(let error):
            return error.message
        case .offline:
            return "You are offline. Connect to the internet and try again."
        case .timedOut:
            return "KaamSathi took too long to answer. Try again."
        case .network:
            return "Could not reach KaamSathi. Check your connection and try again."
        case .invalidResponse:
            return "KaamSathi sent an answer this app does not understand. Try again later."
        case .sessionExpired:
            return "Please sign in again."
        case .secureStorage:
            return "This phone could not open its secure storage. Unlock it and try again."
        case .invalidRequest:
            return "This request could not be sent."
        case .cancelled:
            return "The request was cancelled."
        }
    }

    var fields: [String: [String]] {
        if case .server(let error) = self {
            return error.fields
        }
        return [:]
    }

    var isUnauthorized: Bool {
        if case .server(let error) = self {
            return error.status == 401
        }
        return false
    }

    /// True when the request may have arrived even though no clear answer came back.
    var hasUnknownOutcome: Bool {
        switch self {
        case .network, .timedOut, .invalidResponse:
            return true
        case .server(let error):
            // 503 means busy: the server did nothing. Other 5xx answers can hide a success.
            return error.status >= 500 && error.status != 503
        case .offline, .sessionExpired, .secureStorage, .invalidRequest, .cancelled:
            return false
        }
    }

    /// True when an `Idempotency-Key` was sent again with changed details.
    var isReusedKey: Bool {
        if case .server(let error) = self {
            return error.code == "idempotency_key_reused"
        }
        return false
    }

    var isNotFound: Bool {
        if case .server(let error) = self {
            return error.status == 404
        }
        return false
    }
}

/// The API's error envelope: `{"error": {"code", "message", "fields"}}`.
struct ServerError: Equatable, Sendable {
    let status: Int
    let code: String
    let message: String
    let fields: [String: [String]]

    init(status: Int, code: String, message: String, fields: [String: [String]] = [:]) {
        self.status = status
        self.code = code
        self.message = message
        self.fields = fields
    }

    init(status: Int, body: Data) {
        // Field names stay exactly as the API spells them, so no key conversion here.
        guard let envelope = try? JSONDecoder().decode(ErrorEnvelope.self, from: body) else {
            self.init(status: status, code: "error", message: Self.fallbackMessage(for: status))
            return
        }
        let fields = (envelope.error.fields ?? [:]).mapValues { $0.messages }
        self.init(
            status: status,
            code: envelope.error.code,
            message: envelope.error.message,
            fields: fields
        )
    }

    private static func fallbackMessage(for status: Int) -> String {
        if status == 429 {
            return "Too many requests. Wait a moment and try again."
        }
        if status == 503 {
            return "KaamSathi is busy. Try again in a moment."
        }
        return "Something went wrong at KaamSathi. Try again later."
    }
}

private struct ErrorEnvelope: Decodable {
    struct Details: Decodable {
        let code: String
        let message: String
        let fields: [String: FieldMessages]?
    }

    let error: Details
}

/// Normally a list of strings. Any other shape becomes an empty list, not a failure.
private struct FieldMessages: Decodable {
    let messages: [String]

    init(from decoder: any Decoder) throws {
        let container = try decoder.singleValueContainer()
        if let list = try? container.decode([String].self) {
            messages = list
        } else if let text = try? container.decode(String.self) {
            messages = [text]
        } else {
            messages = []
        }
    }
}

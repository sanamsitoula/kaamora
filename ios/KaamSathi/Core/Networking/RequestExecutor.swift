import Foundation

/// Builds, sends and decodes a single call. Knows nothing about refreshing tokens.
struct RequestExecutor: Sendable {
    private static let requestTimeout: TimeInterval = 30
    private static let uploadTimeout: TimeInterval = 120

    let configuration: APIConfiguration
    let transport: any HTTPTransport

    func perform<Response: Decodable & Sendable>(
        _ request: APIRequest<Response>,
        accessToken: String?
    ) async throws -> Response {
        let urlRequest = try makeURLRequest(request, accessToken: accessToken)
        let (data, http) = try await transport.send(urlRequest)
        guard (200..<300).contains(http.statusCode) else {
            throw APIError.server(ServerError(status: http.statusCode, body: data))
        }
        if let empty = EmptyResponse() as? Response {
            return empty
        }
        do {
            return try JSONCoding.decoder().decode(Response.self, from: data)
        } catch {
            throw APIError.invalidResponse
        }
    }

    func makeURLRequest<Response: Decodable & Sendable>(
        _ request: APIRequest<Response>,
        accessToken: String?
    ) throws -> URLRequest {
        let url = try makeURL(path: request.path, query: request.query)
        var urlRequest = URLRequest(url: url)
        urlRequest.httpMethod = request.method.rawValue
        urlRequest.timeoutInterval = Self.requestTimeout
        for (name, value) in request.headers {
            urlRequest.setValue(value, forHTTPHeaderField: name)
        }
        urlRequest.setValue("application/json", forHTTPHeaderField: "Accept")
        if let accessToken, configuration.isAPIAddress(url) {
            urlRequest.setValue("Bearer \(accessToken)", forHTTPHeaderField: "Authorization")
        }
        if let body = request.body {
            switch body {
            case .json(let data):
                urlRequest.setValue("application/json", forHTTPHeaderField: "Content-Type")
                urlRequest.httpBody = data
            case .multipart(let form):
                let type = "multipart/form-data; boundary=\(form.boundary)"
                urlRequest.setValue(type, forHTTPHeaderField: "Content-Type")
                urlRequest.httpBody = form.data
                urlRequest.timeoutInterval = Self.uploadTimeout
            }
        }
        return urlRequest
    }

    private func makeURL(path: String, query: [URLQueryItem]) throws -> URL {
        guard let joined = URL(string: path, relativeTo: configuration.baseURL),
              var components = URLComponents(url: joined, resolvingAgainstBaseURL: true)
        else {
            throw APIError.invalidRequest
        }
        if !query.isEmpty {
            components.queryItems = query
        }
        guard let url = components.url, configuration.isAPIAddress(url) else {
            throw APIError.invalidRequest
        }
        return url
    }
}

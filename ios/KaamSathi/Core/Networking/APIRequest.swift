import Foundation

enum HTTPMethod: String, Sendable {
    case get = "GET"
    case post = "POST"
    case patch = "PATCH"
    case delete = "DELETE"
}

enum RequestBody: Sendable {
    case json(Data)
    case multipart(MultipartForm)
}

/// Stands in for the body of a 204 response.
struct EmptyResponse: Decodable, Sendable {}

/// One API call. `path` is relative to the base URL and ends with a slash.
struct APIRequest<Response: Decodable & Sendable>: Sendable {
    let method: HTTPMethod
    let path: String
    let query: [URLQueryItem]
    let body: RequestBody?
    let headers: [String: String]
    let needsSignIn: Bool

    init(
        method: HTTPMethod,
        path: String,
        query: [URLQueryItem] = [],
        body: RequestBody? = nil,
        headers: [String: String] = [:],
        needsSignIn: Bool = true
    ) {
        self.method = method
        self.path = path
        self.query = query
        self.body = body
        self.headers = headers
        self.needsSignIn = needsSignIn
    }

    static func get(
        _ path: String,
        query: [URLQueryItem] = [],
        needsSignIn: Bool = true
    ) -> APIRequest<Response> {
        APIRequest<Response>(method: .get, path: path, query: query, needsSignIn: needsSignIn)
    }

    static func post(_ path: String) -> APIRequest<Response> {
        APIRequest<Response>(method: .post, path: path)
    }

    static func post<Body: Encodable>(
        _ path: String,
        json: Body,
        headers: [String: String] = [:],
        needsSignIn: Bool = true
    ) throws -> APIRequest<Response> {
        let data = try JSONCoding.encoder().encode(json)
        return APIRequest<Response>(
            method: .post,
            path: path,
            body: RequestBody.json(data),
            headers: headers,
            needsSignIn: needsSignIn
        )
    }

    static func post(_ path: String, form: MultipartForm) -> APIRequest<Response> {
        APIRequest<Response>(method: .post, path: path, body: RequestBody.multipart(form))
    }

    static func patch<Body: Encodable>(_ path: String, json: Body) throws -> APIRequest<Response> {
        let data = try JSONCoding.encoder().encode(json)
        return APIRequest<Response>(method: .patch, path: path, body: RequestBody.json(data))
    }

    static func delete(_ path: String) -> APIRequest<Response> {
        APIRequest<Response>(method: .delete, path: path)
    }
}

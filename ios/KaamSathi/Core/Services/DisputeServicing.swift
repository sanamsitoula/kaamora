import Foundation

/// Problem reports about bookings and shifts, for the person who sent them.
protocol DisputeServicing: Sendable {
    func disputes(page: Int) async throws -> Page<Dispute>
    func raiseDispute(_ body: DisputeCreateBody) async throws -> Dispute
}

/// A service that talks to the API.
protocol APIBacked {
    var api: any APIRequesting { get }
}

extension DisputeServicing where Self: APIBacked {
    func disputes(page: Int) async throws -> Page<Dispute> {
        let query = [
            URLQueryItem(name: "page", value: String(page)),
            URLQueryItem(name: "page_size", value: "100")
        ]
        return try await api.send(APIRequest<Page<Dispute>>.get("disputes/", query: query))
    }

    func raiseDispute(_ body: DisputeCreateBody) async throws -> Dispute {
        try await api.send(APIRequest<Dispute>.post("disputes/", json: body))
    }
}

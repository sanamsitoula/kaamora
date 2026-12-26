import Foundation

protocol BookingServicing: DisputeServicing {
    func quote(_ body: QuoteBody) async throws -> Quote
    /// Sending the same key again returns the booking already made with it.
    func create(_ body: BookingCreateBody, idempotencyKey: UUID) async throws -> Booking
    func bookings(status: BookingStatus?, page: Int) async throws -> Page<Booking>
    func booking(id: Int) async throws -> Booking
    func accept(id: Int) async throws -> Booking
    func decline(id: Int, note: String) async throws
    func checkIn(id: Int) async throws -> Booking
    func checkOut(id: Int) async throws -> Booking
    func cancel(id: Int, note: String) async throws -> Booking
    func review(_ body: ReviewCreateBody) async throws -> Review
}

struct LiveBookingService: BookingServicing, APIBacked {
    let api: any APIRequesting

    func quote(_ body: QuoteBody) async throws -> Quote {
        try await api.send(APIRequest<Quote>.post("bookings/quote/", json: body))
    }

    func create(_ body: BookingCreateBody, idempotencyKey: UUID) async throws -> Booking {
        let headers = ["Idempotency-Key": idempotencyKey.uuidString.lowercased()]
        return try await api.send(
            APIRequest<Booking>.post("bookings/", json: body, headers: headers)
        )
    }

    func bookings(status: BookingStatus?, page: Int) async throws -> Page<Booking> {
        var query = [URLQueryItem(name: "page", value: String(page))]
        if let status {
            query.append(URLQueryItem(name: "status", value: status.rawValue))
        }
        return try await api.send(APIRequest<Page<Booking>>.get("bookings/", query: query))
    }

    func booking(id: Int) async throws -> Booking {
        try await api.send(APIRequest<Booking>.get("bookings/\(id)/"))
    }

    func accept(id: Int) async throws -> Booking {
        try await api.send(APIRequest<Booking>.post("bookings/\(id)/accept/"))
    }

    func decline(id: Int, note: String) async throws {
        let body = NoteBody(note: note)
        _ = try await api.send(
            APIRequest<EmptyResponse>.post("bookings/\(id)/decline/", json: body)
        )
    }

    func checkIn(id: Int) async throws -> Booking {
        try await api.send(APIRequest<Booking>.post("bookings/\(id)/check-in/"))
    }

    func checkOut(id: Int) async throws -> Booking {
        try await api.send(APIRequest<Booking>.post("bookings/\(id)/check-out/"))
    }

    func cancel(id: Int, note: String) async throws -> Booking {
        let body = NoteBody(note: note)
        return try await api.send(APIRequest<Booking>.post("bookings/\(id)/cancel/", json: body))
    }

    func review(_ body: ReviewCreateBody) async throws -> Review {
        try await api.send(APIRequest<Review>.post("reviews/", json: body))
    }
}

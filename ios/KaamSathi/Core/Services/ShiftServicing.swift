import Foundation

protocol ShiftServicing: DisputeServicing {
    func shifts(zoneID: Int?, page: Int) async throws -> Page<Shift>
    func shift(id: Int) async throws -> Shift
    func apply(shiftID: Int) async throws -> ShiftApplication
    func applications(page: Int) async throws -> Page<ShiftApplication>
    /// This student's application for a shift, or nil when there is none.
    func application(shiftID: Int) async throws -> ShiftApplication?
    func withdraw(applicationID: Int) async throws -> ShiftApplication
    func checkIn(applicationID: Int) async throws -> ShiftApplication
    func checkOut(applicationID: Int) async throws -> ShiftApplication
}

struct LiveShiftService: ShiftServicing, APIBacked {
    let api: any APIRequesting

    func shifts(zoneID: Int?, page: Int) async throws -> Page<Shift> {
        var query = [URLQueryItem(name: "page", value: String(page))]
        if let zoneID {
            query.append(URLQueryItem(name: "zone", value: String(zoneID)))
        }
        return try await api.send(APIRequest<Page<Shift>>.get("shifts/", query: query))
    }

    func shift(id: Int) async throws -> Shift {
        try await api.send(APIRequest<Shift>.get("shifts/\(id)/"))
    }

    func apply(shiftID: Int) async throws -> ShiftApplication {
        try await api.send(APIRequest<ShiftApplication>.post("shifts/\(shiftID)/apply/"))
    }

    func applications(page: Int) async throws -> Page<ShiftApplication> {
        let query = [URLQueryItem(name: "page", value: String(page))]
        return try await api.send(
            APIRequest<Page<ShiftApplication>>.get("applications/", query: query)
        )
    }

    /// The API cannot search by shift, so this looks through the student's own list.
    func application(shiftID: Int) async throws -> ShiftApplication? {
        var number = 1
        while true {
            let query = [
                URLQueryItem(name: "page", value: String(number)),
                URLQueryItem(name: "page_size", value: "100")
            ]
            let page = try await api.send(
                APIRequest<Page<ShiftApplication>>.get("applications/", query: query)
            )
            if let match = page.results.first(where: { $0.shift.id == shiftID }) {
                return match
            }
            guard page.hasMore else {
                return nil
            }
            number += 1
        }
    }

    func withdraw(applicationID: Int) async throws -> ShiftApplication {
        try await api.send(
            APIRequest<ShiftApplication>.post("applications/\(applicationID)/withdraw/")
        )
    }

    func checkIn(applicationID: Int) async throws -> ShiftApplication {
        try await api.send(
            APIRequest<ShiftApplication>.post("applications/\(applicationID)/check-in/")
        )
    }

    func checkOut(applicationID: Int) async throws -> ShiftApplication {
        try await api.send(
            APIRequest<ShiftApplication>.post("applications/\(applicationID)/check-out/")
        )
    }
}

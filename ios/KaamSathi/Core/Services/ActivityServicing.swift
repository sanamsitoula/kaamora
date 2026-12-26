import Foundation

/// Read-mostly lists: earnings and notifications.
protocol ActivityServicing: Sendable {
    func payouts(page: Int) async throws -> Page<Payout>
    func notifications(page: Int) async throws -> Page<AppNotification>
    func markAllNotificationsRead() async throws
}

struct LiveActivityService: ActivityServicing {
    let api: any APIRequesting

    func payouts(page: Int) async throws -> Page<Payout> {
        let query = [URLQueryItem(name: "page", value: String(page))]
        return try await api.send(APIRequest<Page<Payout>>.get("payouts/", query: query))
    }

    func notifications(page: Int) async throws -> Page<AppNotification> {
        let query = [URLQueryItem(name: "page", value: String(page))]
        return try await api.send(
            APIRequest<Page<AppNotification>>.get("notifications/", query: query)
        )
    }

    func markAllNotificationsRead() async throws {
        _ = try await api.send(APIRequest<EmptyResponse>.post("notifications/read-all/"))
    }
}

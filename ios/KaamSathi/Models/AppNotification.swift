import Foundation

struct AppNotification: Decodable, Sendable, Hashable, Identifiable {
    let id: Int
    let title: String
    let body: String
    let readAt: Date?
    let createdAt: Date

    var isUnread: Bool {
        readAt == nil
    }
}

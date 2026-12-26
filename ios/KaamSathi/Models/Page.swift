import Foundation

/// One page of a paginated list.
struct Page<Item: Decodable & Sendable>: Decodable, Sendable {
    let count: Int
    let next: String?
    let previous: String?
    let results: [Item]

    var hasMore: Bool {
        next != nil
    }
}

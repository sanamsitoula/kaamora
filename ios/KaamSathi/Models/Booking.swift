import Foundation

enum BookingStatus: String, Decodable, Sendable, Hashable {
    case requested
    case assigned
    case accepted
    case inProgress = "in_progress"
    case completed
    case cancelled
    case unknown

    init(from decoder: any Decoder) throws {
        let value = try decoder.singleValueContainer().decode(String.self)
        self = BookingStatus(rawValue: value) ?? .unknown
    }
}

struct Person: Decodable, Sendable, Hashable {
    let id: Int
    let fullName: String
    /// Hidden by the API until the booking is accepted.
    let phone: String?
}

struct BookingEvent: Decodable, Sendable, Hashable {
    /// Empty for the first event.
    let fromStatus: String
    let toStatus: String
    let note: String
    let createdAt: Date
}

struct Booking: Decodable, Sendable, Hashable, Identifiable {
    let id: Int
    let status: BookingStatus
    let service: Int
    let serviceName: String
    let zone: Int
    let zoneName: String
    /// Hidden from the student except while the booking is accepted or in progress.
    let address: String?
    let notes: String
    let startsAt: Date
    let endsAt: Date
    let durationMinutes: Int
    let isHomeVisit: Bool
    let customer: Person
    let student: Person?
    /// Null for the student.
    let pricePaisa: Int?
    /// Only the student sees this.
    let payoutPaisa: Int?
    let paidPaisa: Int?
    /// The final bill. Null for the student.
    let duePaisa: Int?
    let hasReviewed: Bool
    let events: [BookingEvent]
    let createdAt: Date

    /// The address and area, or only the area while the address is hidden.
    var placeText: String {
        PlaceText.make(address: address, zoneName: zoneName)
    }
}

/// Puts an address the API may hide in front of its area.
enum PlaceText {
    static func make(address: String?, zoneName: String) -> String {
        guard let address, !address.isEmpty else {
            return zoneName
        }
        return "\(address), \(zoneName)"
    }
}

struct Quote: Decodable, Sendable {
    let pricePaisa: Int
}

struct QuoteBody: Encodable, Sendable {
    let service: Int
    let durationMinutes: Int
}

struct BookingCreateBody: Encodable, Sendable {
    let service: Int
    let durationMinutes: Int
    let zone: Int
    let address: String
    let notes: String
    let startsAt: Date
}

struct NoteBody: Encodable, Sendable {
    let note: String
}

struct Review: Decodable, Sendable, Hashable, Identifiable {
    let id: Int
    let booking: Int
    let rating: Int
    let comment: String
    let createdAt: Date
}

struct ReviewCreateBody: Encodable, Sendable {
    let booking: Int
    let rating: Int
    let comment: String
}

enum DisputeStatus: String, Decodable, Sendable, Hashable {
    case open
    case resolved
    case unknown

    init(from decoder: any Decoder) throws {
        let value = try decoder.singleValueContainer().decode(String.self)
        self = DisputeStatus(rawValue: value) ?? .unknown
    }
}

struct Dispute: Decodable, Sendable, Hashable, Identifiable {
    let id: Int
    let booking: Int?
    let shift: Int?
    let reason: String
    let status: DisputeStatus
    let resolution: String
    let resolvedAt: Date?
    let createdAt: Date
}

/// Names a booking or a shift, never both. The one that is nil is left out of the request.
struct DisputeCreateBody: Encodable, Sendable {
    let booking: Int?
    let shift: Int?
    let reason: String

    static func booking(_ id: Int, reason: String) -> DisputeCreateBody {
        DisputeCreateBody(booking: id, shift: nil, reason: reason)
    }

    static func shift(_ id: Int, reason: String) -> DisputeCreateBody {
        DisputeCreateBody(booking: nil, shift: id, reason: reason)
    }
}

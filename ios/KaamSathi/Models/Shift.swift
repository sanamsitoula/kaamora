import Foundation

enum ShiftStatus: String, Decodable, Sendable, Hashable {
    case open
    case closed
    case cancelled
    case unknown

    init(from decoder: any Decoder) throws {
        let value = try decoder.singleValueContainer().decode(String.self)
        self = ShiftStatus(rawValue: value) ?? .unknown
    }
}

struct Shift: Decodable, Sendable, Hashable, Identifiable {
    let id: Int
    let job: Int
    let jobTitle: String
    let description: String
    let businessName: String
    let zoneName: String
    /// Hidden until this student's application is approved.
    let address: String?
    let isHomeVisit: Bool
    let startsAt: Date
    let endsAt: Date
    let headcount: Int
    let approvedCount: Int
    let hourlyPayPaisa: Int
    let status: ShiftStatus

    /// The address and area, or only the area while the address is hidden.
    var placeText: String {
        PlaceText.make(address: address, zoneName: zoneName)
    }
}

enum ApplicationStatus: String, Decodable, Sendable, Hashable {
    case applied
    case approved
    case rejected
    case withdrawn
    case noShow = "no_show"
    case completed
    case cancelled
    case unknown

    init(from decoder: any Decoder) throws {
        let value = try decoder.singleValueContainer().decode(String.self)
        self = ApplicationStatus(rawValue: value) ?? .unknown
    }
}

struct ShiftApplication: Decodable, Sendable, Hashable, Identifiable {
    let id: Int
    let status: ApplicationStatus
    let shift: Shift
    let checkedInAt: Date?
    let checkedOutAt: Date?
    let paidMinutes: Int?
    let createdAt: Date
}

import Foundation

enum VerificationStatus: String, Decodable, Sendable, Hashable {
    case unsubmitted
    case pending
    case approved
    case rejected
    case unknown

    init(from decoder: any Decoder) throws {
        let value = try decoder.singleValueContainer().decode(String.self)
        self = VerificationStatus(rawValue: value) ?? .unknown
    }

    /// The API refuses changes to checked details while this is true.
    var isLocked: Bool {
        self == .pending || self == .approved
    }
}

struct StudentProfile: Decodable, Sendable, Hashable {
    /// "2004-05-17"
    let dateOfBirth: String?
    let college: String?
    let bio: String?
    let skills: [Int]?
    let zones: [Int]?
    let verificationStatus: VerificationStatus
    let verificationNote: String
}

/// Nil values are left out of the request, so locked details are not sent.
struct StudentProfileUpdateBody: Encodable, Sendable {
    let dateOfBirth: String?
    let college: String?
    let bio: String
    let skills: [Int]
    let zones: [Int]
}

struct CustomerProfile: Decodable, Sendable, Hashable {
    let defaultAddress: String?
    let defaultZone: Int?
}

struct CustomerProfileUpdateBody: Encodable, Sendable {
    let defaultAddress: String
    let defaultZone: Int?

    enum CodingKeys: String, CodingKey {
        case defaultAddress
        case defaultZone
    }

    /// Writes an explicit null, which is how the API clears the default area.
    func encode(to encoder: any Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(defaultAddress, forKey: .defaultAddress)
        try container.encode(defaultZone, forKey: .defaultZone)
    }
}

struct Availability: Decodable, Sendable, Hashable, Identifiable {
    let id: Int
    /// 0 is Monday.
    let weekday: Int
    let startTime: String
    let endTime: String
}

struct AvailabilityBody: Encodable, Sendable {
    let weekday: Int
    let startTime: String
    let endTime: String
}

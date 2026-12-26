import Foundation

enum UserRole: String, Decodable, Sendable, Hashable {
    case customer
    case student
    case business
    case admin
    case unknown

    init(from decoder: any Decoder) throws {
        let value = try decoder.singleValueContainer().decode(String.self)
        self = UserRole(rawValue: value) ?? .unknown
    }
}

struct User: Decodable, Sendable, Hashable, Identifiable {
    let id: Int
    let phone: String
    let fullName: String?
    let role: UserRole
    let isStaff: Bool
    let createdAt: Date

    var displayName: String {
        let name = fullName ?? ""
        return name.isEmpty ? phone : name
    }
}

struct OtpRequested: Decodable, Sendable {
    let message: String
    let expiresIn: Int
    /// Sent only by a development server.
    let debugCode: String?
}

struct SessionResponse: Decodable, Sendable {
    let access: String
    let refresh: String?
    let user: User?
    let isNewUser: Bool?
}

struct OtpRequestBody: Encodable, Sendable {
    let phone: String
}

struct OtpVerifyBody: Encodable, Sendable {
    let phone: String
    let code: String
    let role: String?
    let fullName: String?
}

struct RefreshBody: Encodable, Sendable {
    let refresh: String
}

struct UserUpdateBody: Encodable, Sendable {
    let fullName: String
}

struct DeleteAccountBody: Encodable, Sendable {
    let confirm: Bool
}

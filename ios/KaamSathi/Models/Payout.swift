import Foundation

enum PayoutStatus: String, Decodable, Sendable, Hashable {
    case pending
    case paid
    case void
    case unknown

    init(from decoder: any Decoder) throws {
        let value = try decoder.singleValueContainer().decode(String.self)
        self = PayoutStatus(rawValue: value) ?? .unknown
    }
}

struct Payout: Decodable, Sendable, Hashable, Identifiable {
    let id: Int
    let title: String
    let booking: Int?
    let application: Int?
    let amountPaisa: Int
    let status: PayoutStatus
    /// Null until the payout is paid. Text, so that a new method never breaks the list.
    let method: String?
    let reference: String
    let paidAt: Date?
    let createdAt: Date

    var methodName: String {
        switch method {
        case "cash":
            return "Cash"
        case "bank":
            return "Bank transfer"
        case "esewa":
            return "eSewa"
        case "khalti":
            return "Khalti"
        default:
            return method ?? ""
        }
    }
}

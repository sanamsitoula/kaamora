import Foundation

enum DocumentType: String, Decodable, Sendable, Hashable {
    case citizenship
    case studentID = "student_id"
    case photo
    case businessRegistration = "business_registration"
    case pan
    case unknown

    init(from decoder: any Decoder) throws {
        let value = try decoder.singleValueContainer().decode(String.self)
        self = DocumentType(rawValue: value) ?? .unknown
    }

    static let studentChoices: [DocumentType] = [.citizenship, .studentID, .photo]

    var title: String {
        switch self {
        case .citizenship:
            return "Citizenship"
        case .studentID:
            return "Student ID card"
        case .photo:
            return "Photo of you"
        case .businessRegistration:
            return "Business registration"
        case .pan:
            return "PAN"
        case .unknown:
            return "Document"
        }
    }
}

struct KycDocument: Decodable, Sendable, Hashable, Identifiable {
    let id: Int
    let docType: DocumentType
    let contentType: String
    let size: Int
    let createdAt: Date
}

struct KycStatus: Decodable, Sendable, Hashable {
    let status: VerificationStatus
    let note: String
    let submittedAt: Date?
    let reviewedAt: Date?
}

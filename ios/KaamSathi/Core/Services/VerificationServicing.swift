import Foundation

protocol VerificationServicing: Sendable {
    func status() async throws -> KycStatus
    func documents() async throws -> [KycDocument]
    func upload(_ document: PreparedDocument, type: DocumentType) async throws -> KycDocument
    func deleteDocument(id: Int) async throws
    func submit() async throws -> KycStatus
}

struct LiveVerificationService: VerificationServicing {
    let api: any APIRequesting

    func status() async throws -> KycStatus {
        try await api.send(APIRequest<KycStatus>.get("kyc/status/"))
    }

    func documents() async throws -> [KycDocument] {
        try await api.send(APIRequest<[KycDocument]>.get("kyc/documents/"))
    }

    func upload(_ document: PreparedDocument, type: DocumentType) async throws -> KycDocument {
        let form = MultipartForm(
            fields: ["doc_type": type.rawValue],
            fileField: "file",
            document: document
        )
        return try await api.send(APIRequest<KycDocument>.post("kyc/documents/", form: form))
    }

    func deleteDocument(id: Int) async throws {
        _ = try await api.send(APIRequest<EmptyResponse>.delete("kyc/documents/\(id)/"))
    }

    func submit() async throws -> KycStatus {
        try await api.send(APIRequest<KycStatus>.post("kyc/submit/"))
    }
}

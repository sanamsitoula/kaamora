import Foundation
import Observation

struct VerificationDetail: Sendable {
    let status: KycStatus
    let documents: [KycDocument]
}

@MainActor
@Observable
final class VerificationModel {
    enum Activity: Equatable {
        case uploading
        case deleting(Int)
        case submitting
    }

    private(set) var state: LoadState<VerificationDetail> = .loading
    private(set) var activity: Activity?
    private(set) var failure: FormFailure?
    private(set) var confirmation: String?
    var documentType: DocumentType = .citizenship

    private let service: any VerificationServicing
    private let preparer: any DocumentPreparing

    init(service: any VerificationServicing, preparer: any DocumentPreparing) {
        self.service = service
        self.preparer = preparer
    }

    var isBusy: Bool {
        activity != nil
    }

    func load() async {
        if state.value == nil {
            state = .loading
        }
        do {
            let status = try await service.status()
            let documents = try await service.documents()
            state = .loaded(VerificationDetail(status: status, documents: documents))
        } catch {
            let apiError = APIError(error)
            if apiError == .cancelled {
                return
            }
            if state.value == nil {
                state = .failed(apiError.message)
            } else {
                failure = FormFailure(apiError)
            }
        }
    }

    /// `loadData` reads the chosen photo. It returns nil when the photo cannot be read.
    func uploadPhoto(_ loadData: @escaping @Sendable () async throws -> Data?) async {
        let preparer = self.preparer
        await upload {
            guard let data = try await loadData() else {
                throw DocumentError.unreadable
            }
            return try await preparer.prepareImage(data)
        }
    }

    func uploadFile(at url: URL) async {
        let preparer = self.preparer
        await upload {
            try await preparer.prepareFile(at: url)
        }
    }

    func reportUnreadableFile() {
        failure = FormFailure(message: DocumentError.unreadable.message)
    }

    func delete(_ document: KycDocument) async {
        guard begin(.deleting(document.id)) else {
            return
        }
        defer { activity = nil }
        do {
            try await service.deleteDocument(id: document.id)
            confirmation = "Document deleted."
            await load()
        } catch {
            failure = FormFailure(APIError(error))
        }
    }

    func submit() async {
        guard begin(.submitting) else {
            return
        }
        defer { activity = nil }
        do {
            _ = try await service.submit()
            confirmation = "Sent for review."
            await load()
        } catch {
            failure = FormFailure(APIError(error))
        }
    }

    private func upload(_ prepare: @escaping @Sendable () async throws -> PreparedDocument) async {
        guard begin(.uploading) else {
            return
        }
        defer { activity = nil }
        let type = documentType
        let document: PreparedDocument
        do {
            document = try await prepare()
        } catch {
            let documentError = error as? DocumentError ?? DocumentError.unreadable
            failure = FormFailure(message: documentError.message)
            return
        }
        do {
            _ = try await service.upload(document, type: type)
            confirmation = "\(type.title) added."
            await load()
        } catch {
            failure = FormFailure(APIError(error))
        }
    }

    private func begin(_ next: Activity) -> Bool {
        guard activity == nil else {
            return false
        }
        activity = next
        failure = nil
        confirmation = nil
        return true
    }
}

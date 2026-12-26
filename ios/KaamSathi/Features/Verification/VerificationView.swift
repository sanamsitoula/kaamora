import SwiftUI

struct VerificationView: View {
    @State private var model: VerificationModel

    init(service: any VerificationServicing, preparer: any DocumentPreparing) {
        _model = State(initialValue: VerificationModel(service: service, preparer: preparer))
    }

    var body: some View {
        ZStack {
            content
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(KSColor.background)
        .navigationTitle("Verification")
        .navigationBarTitleDisplayMode(.inline)
        .task {
            await model.load()
        }
        .hiddenInAppSwitcher()
    }

    @ViewBuilder
    private var content: some View {
        switch model.state {
        case .loading:
            LoadingStateView()
        case .failed(let message):
            ErrorStateView(message: message) {
                await model.load()
            }
        case .loaded(let detail):
            form(detail)
        }
    }

    private func form(_ detail: VerificationDetail) -> some View {
        Form {
            VerificationStatusSection(status: detail.status)
            messages
            DocumentsSection(
                documents: detail.documents,
                isLocked: detail.status.status.isLocked,
                model: model
            )
            if !detail.status.status.isLocked {
                AddDocumentSection(model: model)
                SubmitSection(model: model)
            }
        }
        .ksFormBackground()
        .refreshable {
            await model.load()
        }
    }

    @ViewBuilder
    private var messages: some View {
        if let failure = model.failure {
            MessageBanner(failure.message)
                .listRowBackground(Color.clear)
        }
        if let confirmation = model.confirmation {
            MessageBanner(confirmation, kind: .success)
                .listRowBackground(Color.clear)
        }
    }
}

private struct VerificationStatusSection: View {
    let status: KycStatus

    var body: some View {
        Section("Status") {
            StatusBadge(status: StatusText.verification(status.status))
            Text(explanation)
                .foregroundStyle(KSColor.ink)
            if !status.note.isEmpty {
                FactRow(label: "Note from our team", value: status.note)
            }
            if let submittedAt = status.submittedAt {
                FactRow(label: "Sent", value: KathmanduTime.dateTime(submittedAt))
            }
            if let reviewedAt = status.reviewedAt {
                FactRow(label: "Reviewed", value: KathmanduTime.dateTime(reviewedAt))
            }
        }
    }

    private var explanation: String {
        switch status.status {
        case .unsubmitted:
            return "Add your documents, then send them for review. You can take work once verified."
        case .pending:
            return "Our team is checking your documents. You cannot change them for now."
        case .approved:
            return "You can take gigs and apply for shifts."
        case .rejected:
            return "Fix what the note asks for, then send for review again."
        case .unknown:
            return "Update the app to see this status."
        }
    }
}

private struct DocumentsSection: View {
    let documents: [KycDocument]
    let isLocked: Bool
    let model: VerificationModel

    var body: some View {
        Section("Documents") {
            if documents.isEmpty {
                Text("No documents yet.")
                    .foregroundStyle(KSColor.inkMuted)
            }
            ForEach(documents) { document in
                row(document)
            }
        }
    }

    private func row(_ document: KycDocument) -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text(document.docType.title)
                    .foregroundStyle(KSColor.ink)
                Text("Added \(KathmanduTime.dateTime(document.createdAt))")
                    .font(.subheadline)
                    .foregroundStyle(KSColor.inkMuted)
            }
            .accessibilityElement(children: .combine)
            Spacer()
            if !isLocked {
                DeleteDocumentButton(document: document, model: model)
            }
        }
    }
}

private struct DeleteDocumentButton: View {
    @State private var isConfirming = false

    private let document: KycDocument
    private let model: VerificationModel

    init(document: KycDocument, model: VerificationModel) {
        self.document = document
        self.model = model
    }

    var body: some View {
        Button {
            isConfirming = true
        } label: {
            Image(systemName: "trash")
                .foregroundStyle(KSColor.danger)
                .frame(minWidth: 44, minHeight: 44)
        }
        .buttonStyle(.plain)
        .disabled(model.isBusy)
        .accessibilityLabel("Delete \(document.docType.title)")
        .confirmationDialog(
            "Delete this document?",
            isPresented: $isConfirming,
            titleVisibility: .visible
        ) {
            Button("Delete document", role: .destructive) {
                Task { await model.delete(document) }
            }
            Button("Keep document", role: .cancel) {}
        }
    }
}

private struct SubmitSection: View {
    @State private var isConfirming = false

    private let model: VerificationModel

    init(model: VerificationModel) {
        self.model = model
    }

    var body: some View {
        Section {
            Button {
                isConfirming = true
            } label: {
                BusyLabel(title: "Send for review", isBusy: model.activity == .submitting)
            }
            .buttonStyle(PrimaryButtonStyle())
            .disabled(model.isBusy)
            .confirmationDialog(
                "Send for review?",
                isPresented: $isConfirming,
                titleVisibility: .visible
            ) {
                Button("Send for review") {
                    Task { await model.submit() }
                }
                Button("Not yet", role: .cancel) {}
            } message: {
                Text("Your name, date of birth, college and documents lock while we check them.")
            }
            .listRowBackground(Color.clear)
        } footer: {
            Text("You also need your name, date of birth and college filled in.")
        }
    }
}

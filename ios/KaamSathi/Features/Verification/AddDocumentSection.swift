import PhotosUI
import SwiftUI
import UniformTypeIdentifiers

struct AddDocumentSection: View {
    private static let fileTypes: [UTType] = [.jpeg, .png, .heic]

    @State private var photo: PhotosPickerItem?
    @State private var isChoosingFile = false
    @Bindable private var model: VerificationModel

    init(model: VerificationModel) {
        self._model = Bindable(wrappedValue: model)
    }

    var body: some View {
        Section {
            FormField("Document type", error: model.failure?.text(for: "doc_type")) {
                Picker("Document type", selection: $model.documentType) {
                    ForEach(DocumentType.studentChoices, id: \.self) { type in
                        Text(type.title).tag(type)
                    }
                }
            }
            photoButton
            fileButton
            if model.activity == .uploading {
                ProgressView("Uploading")
            }
        } header: {
            Text("Add a document")
        } footer: {
            Text("Citizenship and student ID card are required. Use clear photos, not PDFs.")
        }
        .disabled(model.isBusy)
    }

    private var photoButton: some View {
        PhotosPicker(selection: $photo, matching: .images) {
            Label("Choose a photo", systemImage: "photo")
                .frame(minHeight: 44)
        }
        .onChange(of: photo) { _, chosen in
            guard let chosen else {
                return
            }
            photo = nil
            Task { await upload(chosen) }
        }
    }

    private var fileButton: some View {
        Button {
            isChoosingFile = true
        } label: {
            Label("Choose a file", systemImage: "doc")
                .frame(minHeight: 44)
        }
        .fileImporter(
            isPresented: $isChoosingFile,
            allowedContentTypes: Self.fileTypes
        ) { result in
            switch result {
            case .success(let url):
                Task { await model.uploadFile(at: url) }
            case .failure:
                model.reportUnreadableFile()
            }
        }
    }

    private func upload(_ item: PhotosPickerItem) async {
        await model.uploadPhoto {
            try await item.loadTransferable(type: Data.self)
        }
    }
}

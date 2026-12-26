import SwiftUI

/// Confirms an action and collects a note for it. Closes itself when the action works.
struct TextActionSheet: View {
    @Environment(\.dismiss) private var dismiss
    @State private var text = ""
    @State private var isBusy = false
    @State private var failure: FormFailure?

    private let title: String
    private let message: String
    private let fieldLabel: String
    private let fieldName: String
    private let characterLimit: Int
    private let isTextRequired: Bool
    private let confirmTitle: String
    private let cancelTitle: String
    private let submit: @MainActor (String) async -> FormFailure?

    init(
        title: String,
        message: String,
        fieldLabel: String,
        fieldName: String,
        characterLimit: Int,
        isTextRequired: Bool,
        confirmTitle: String,
        cancelTitle: String,
        submit: @escaping @MainActor (String) async -> FormFailure?
    ) {
        self.title = title
        self.message = message
        self.fieldLabel = fieldLabel
        self.fieldName = fieldName
        self.characterLimit = characterLimit
        self.isTextRequired = isTextRequired
        self.confirmTitle = confirmTitle
        self.cancelTitle = cancelTitle
        self.submit = submit
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text(message)
                        .foregroundStyle(KSColor.ink)
                    noteField
                    if let banner = failure?.banner(besides: [fieldName]) {
                        MessageBanner(banner)
                    }
                    buttons
                }
                .padding(20)
            }
            .background(KSColor.background)
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
        }
        .interactiveDismissDisabled(isBusy)
    }

    private var noteField: some View {
        FormField(fieldLabel, error: failure?.text(for: fieldName)) {
            TextField(fieldLabel, text: $text, axis: .vertical)
                .lineLimit(3...8)
                .textFieldStyle(.roundedBorder)
                .onChange(of: text) { _, newText in
                    if newText.count > characterLimit {
                        text = String(newText.prefix(characterLimit))
                    }
                }
        }
    }

    private var buttons: some View {
        VStack(spacing: 12) {
            Button {
                Task { await confirm() }
            } label: {
                BusyLabel(title: confirmTitle, isBusy: isBusy)
            }
            .buttonStyle(SecondaryButtonStyle(tint: KSColor.danger))
            .disabled(isTextRequired && trimmedText.isEmpty)
            Button(cancelTitle) {
                dismiss()
            }
            .buttonStyle(SecondaryButtonStyle())
        }
        .disabled(isBusy)
    }

    private var trimmedText: String {
        text.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private func confirm() async {
        isBusy = true
        failure = await submit(trimmedText)
        isBusy = false
        if failure == nil {
            dismiss()
        }
    }
}

struct RateSheet: View {
    @Environment(\.dismiss) private var dismiss
    @State private var rating = 0
    @State private var comment = ""
    @State private var isBusy = false
    @State private var failure: FormFailure?

    private let submit: @MainActor (Int, String) async -> FormFailure?

    init(submit: @escaping @MainActor (Int, String) async -> FormFailure?) {
        self.submit = submit
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    FormField("Rating", error: failure?.text(for: "rating")) {
                        StarPicker(rating: $rating)
                    }
                    FormField("Comment (optional)", error: failure?.text(for: "comment")) {
                        TextField("How did it go?", text: $comment, axis: .vertical)
                            .lineLimit(3...8)
                            .textFieldStyle(.roundedBorder)
                    }
                    if let banner = failure?.banner(besides: ["rating", "comment"]) {
                        MessageBanner(banner)
                    }
                    buttons
                }
                .padding(20)
            }
            .background(KSColor.background)
            .navigationTitle("Rate this booking")
            .navigationBarTitleDisplayMode(.inline)
        }
        .interactiveDismissDisabled(isBusy)
    }

    private var buttons: some View {
        VStack(spacing: 12) {
            Button {
                Task { await send() }
            } label: {
                BusyLabel(title: "Send rating", isBusy: isBusy)
            }
            .buttonStyle(PrimaryButtonStyle())
            .disabled(rating == 0)
            Button("Not now") {
                dismiss()
            }
            .buttonStyle(SecondaryButtonStyle())
        }
        .disabled(isBusy)
    }

    private func send() async {
        isBusy = true
        let text = comment.trimmingCharacters(in: .whitespacesAndNewlines)
        failure = await submit(rating, text)
        isBusy = false
        if failure == nil {
            dismiss()
        }
    }
}

private struct StarPicker: View {
    @Binding var rating: Int

    var body: some View {
        HStack(spacing: 4) {
            ForEach(1...5, id: \.self) { value in
                Button {
                    rating = value
                } label: {
                    Image(systemName: value <= rating ? "star.fill" : "star")
                        .font(.title2)
                        .foregroundStyle(KSColor.primary)
                        .frame(minWidth: 44, minHeight: 44)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(value == 1 ? "1 star" : "\(value) stars")
                .accessibilityAddTraits(value == rating ? .isSelected : [])
            }
        }
    }
}

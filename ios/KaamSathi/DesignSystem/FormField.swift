import SwiftUI

/// A label, a control, and the API's message for that field.
struct FormField<Content: View>: View {
    private let label: String
    private let error: String?
    private let content: Content

    init(_ label: String, error: String? = nil, @ViewBuilder content: () -> Content) {
        self.label = label
        self.error = error
        self.content = content()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label)
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(KSColor.inkMuted)
                .accessibilityHidden(true)
            content
                .frame(minHeight: 44)
            if let error {
                Label(error, systemImage: "exclamationmark.circle")
                    .font(.subheadline)
                    .foregroundStyle(KSColor.danger)
                    .announced(error)
            }
        }
    }
}

/// The failure of one form submission: a general message plus messages per field.
struct FormFailure: Equatable {
    let message: String
    let fields: [String: [String]]

    init(message: String, fields: [String: [String]] = [:]) {
        self.message = message
        self.fields = fields
    }

    init(_ error: APIError) {
        self.init(message: error.message, fields: error.fields)
    }

    func text(for field: String) -> String? {
        fields[field]?.first
    }

    /// The general message, unless the form already shows it beside one of its fields.
    func banner(besides shownFields: [String]) -> String? {
        let shown = shownFields.compactMap { text(for: $0) }
        return shown.contains(message) ? nil : message
    }
}

extension View {
    func ksFormBackground() -> some View {
        scrollContentBackground(.hidden)
            .background(KSColor.background)
    }
}

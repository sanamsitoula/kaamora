import SwiftUI

/// Opens the form that tells our team about a problem with a booking or a shift.
struct ReportProblemButton: View {
    @State private var isReporting = false

    private let submit: @MainActor (String) async -> FormFailure?

    init(submit: @escaping @MainActor (String) async -> FormFailure?) {
        self.submit = submit
    }

    var body: some View {
        Button("Report a problem") {
            isReporting = true
        }
        .buttonStyle(SecondaryButtonStyle())
        .sheet(isPresented: $isReporting) {
            TextActionSheet(
                title: "Report a problem",
                message: "Our team reads every report and decides what happens next.",
                fieldLabel: "What went wrong?",
                fieldName: "reason",
                characterLimit: 2_000,
                isTextRequired: true,
                confirmTitle: "Send report",
                cancelTitle: "Go back",
                submit: submit
            )
        }
    }
}

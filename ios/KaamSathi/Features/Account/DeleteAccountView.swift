import SwiftUI

struct DeleteAccountView: View {
    @Environment(SessionModel.self) private var session
    @State private var hasUnderstood = false
    @State private var isConfirming = false
    @State private var isDeleting = false
    @State private var failureMessage: String?

    init() {}

    var body: some View {
        Form {
            Section {
                Text("Deleting your account signs you out everywhere and removes your personal "
                    + "details. It cannot be undone.")
                Text("Finish or cancel open work first. Unpaid earnings and open problem reports "
                    + "must also be settled.")
                Toggle("I understand this cannot be undone", isOn: $hasUnderstood)
                    .frame(minHeight: 44)
            }
            .foregroundStyle(KSColor.ink)
            Section {
                if let failureMessage {
                    MessageBanner(failureMessage)
                }
                deleteButton
            }
            .listRowBackground(Color.clear)
        }
        .ksFormBackground()
        .navigationTitle("Delete account")
        .navigationBarTitleDisplayMode(.inline)
        .navigationBarBackButtonHidden(isDeleting)
    }

    private var deleteButton: some View {
        Button {
            isConfirming = true
        } label: {
            BusyLabel(title: "Delete my account", isBusy: isDeleting)
        }
        .buttonStyle(SecondaryButtonStyle(tint: KSColor.danger))
        .disabled(!hasUnderstood || isDeleting)
        .confirmationDialog(
            "Delete your account for good?",
            isPresented: $isConfirming,
            titleVisibility: .visible
        ) {
            Button("Delete my account", role: .destructive) {
                Task { await delete() }
            }
            Button("Keep my account", role: .cancel) {}
        }
    }

    private func delete() async {
        isDeleting = true
        failureMessage = nil
        failureMessage = await session.deleteAccount()
        isDeleting = false
    }
}

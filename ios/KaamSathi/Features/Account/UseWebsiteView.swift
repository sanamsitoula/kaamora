import SwiftUI

/// Business accounts have no mobile screens, so this explains where to go.
struct UseWebsiteView: View {
    @Environment(SessionModel.self) private var session

    let user: User

    var body: some View {
        NavigationStack {
            content
                .navigationTitle("KaamSathi")
                .navigationBarTitleDisplayMode(.inline)
        }
    }

    private var content: some View {
        ScrollView {
            VStack(spacing: 16) {
                Image(systemName: "desktopcomputer")
                    .font(.largeTitle)
                    .foregroundStyle(KSColor.inkMuted)
                    .accessibilityHidden(true)
                Text(title)
                    .font(.title2.weight(.bold))
                    .foregroundStyle(KSColor.ink)
                    .multilineTextAlignment(.center)
                Text("This app is for customers and students. Open the KaamSathi website and "
                    + "sign in with \(user.phone).")
                    .foregroundStyle(KSColor.ink)
                    .multilineTextAlignment(.center)
                Button("Sign out") {
                    Task { await session.signOut() }
                }
                .buttonStyle(PrimaryButtonStyle())
                if canDeleteAccount {
                    NavigationLink("Delete account") {
                        DeleteAccountView()
                    }
                    .foregroundStyle(KSColor.danger)
                    .frame(minHeight: 44)
                }
                PrivacyPolicyLink()
            }
            .padding(24)
            .frame(maxWidth: .infinity)
        }
        .background(KSColor.background)
    }

    /// The API does not let staff delete their own accounts.
    private var canDeleteAccount: Bool {
        !user.isStaff && user.role != .admin
    }

    private var title: String {
        user.role == .business
            ? "Use the website for your business account"
            : "Use the website for this account"
    }
}

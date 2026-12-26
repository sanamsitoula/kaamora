import SwiftUI

/// Replaces the whole app when this version is too old for the server.
struct UpdateRequiredView: View {
    let storeURL: URL?

    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                Image(systemName: "arrow.down.circle")
                    .font(.largeTitle)
                    .foregroundStyle(KSColor.primary)
                    .accessibilityHidden(true)
                Text("Update KaamSathi")
                    .font(.title2.weight(.bold))
                    .foregroundStyle(KSColor.ink)
                    .accessibilityAddTraits(.isHeader)
                Text("This version no longer works. Install the latest version to continue.")
                    .foregroundStyle(KSColor.ink)
                    .multilineTextAlignment(.center)
                if let storeURL {
                    Link("Open the App Store", destination: storeURL)
                        .buttonStyle(PrimaryButtonStyle())
                }
            }
            .padding(24)
            .frame(maxWidth: .infinity)
        }
        .background(KSColor.background)
    }
}

/// Shown only when the server sends a privacy policy address.
struct PrivacyPolicyLink: View {
    @Environment(AppInfoModel.self) private var appInfo

    var body: some View {
        if let url = appInfo.privacyPolicyURL {
            Link("Privacy policy", destination: url)
                .foregroundStyle(KSColor.primary)
                .frame(minHeight: 44)
        }
    }
}

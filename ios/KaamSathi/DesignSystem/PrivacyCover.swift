import SwiftUI

/// Hides a sensitive screen whenever the app is not active, so the picture iOS keeps for
/// the app switcher never contains codes or identity details.
private struct PrivacyCoverModifier: ViewModifier {
    @Environment(\.scenePhase) private var scenePhase

    func body(content: Content) -> some View {
        content.overlay {
            if scenePhase != .active {
                ZStack {
                    KSColor.background
                    Image(systemName: "lock")
                        .font(.largeTitle)
                        .foregroundStyle(KSColor.inkMuted)
                }
                .ignoresSafeArea()
                .accessibilityHidden(true)
            }
        }
    }
}

extension View {
    func hiddenInAppSwitcher() -> some View {
        modifier(PrivacyCoverModifier())
    }
}

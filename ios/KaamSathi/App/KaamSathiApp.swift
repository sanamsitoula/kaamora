import SwiftUI

@main
struct KaamSathiApp: App {
    private let dependencies: AppDependencies?

    init() {
        dependencies = Self.makeDependencies()
    }

    var body: some Scene {
        WindowGroup {
            if let dependencies {
                RootView(dependencies: dependencies)
            } else {
                ConfigurationErrorView()
            }
        }
    }

    /// Nil when the API address in the build settings is unusable.
    private static func makeDependencies() -> AppDependencies? {
        guard let configuration = try? APIConfiguration.fromMainBundle() else {
            return nil
        }
        return AppDependencies.live(configuration: configuration)
    }
}

/// Shown when the build has no usable API address. See ios/README.md.
struct ConfigurationErrorView: View {
    var body: some View {
        VStack(spacing: 12) {
            Text("This build is not set up")
                .font(.headline)
            Text("The API address is missing or does not use HTTPS. Install a correct build.")
                .multilineTextAlignment(.center)
        }
        .foregroundStyle(KSColor.ink)
        .padding(24)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(KSColor.background)
    }
}

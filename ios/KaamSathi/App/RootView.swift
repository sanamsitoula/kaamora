import SwiftUI

struct RootView: View {
    @Environment(\.scenePhase) private var scenePhase
    @State private var session: SessionModel
    @State private var appInfo: AppInfoModel

    private let dependencies: AppDependencies

    init(dependencies: AppDependencies) {
        self.dependencies = dependencies
        _session = State(initialValue: SessionModel(auth: dependencies.auth))
        _appInfo = State(initialValue: AppInfoModel(service: dependencies.appInfo))
    }

    var body: some View {
        ZStack {
            if appInfo.requiresUpdate {
                UpdateRequiredView(storeURL: appInfo.storeURL)
            } else {
                content
            }
        }
        .tint(KSColor.primary)
        .environment(session)
        .environment(appInfo)
        .task {
            await session.restore()
        }
        .task {
            await session.watchEvents()
        }
        .task(id: scenePhase) {
            if scenePhase == .active {
                await appInfo.refresh()
            }
        }
    }

    @ViewBuilder
    private var content: some View {
        switch session.phase {
        case .restoring:
            LoadingStateView()
        case .restoreFailed(let message):
            RestoreFailedView(message: message)
        case .signedOut:
            SignInView(auth: dependencies.auth)
        case .signedIn(let user):
            SignedInView(user: user, dependencies: dependencies)
        }
    }
}

private struct RestoreFailedView: View {
    @Environment(SessionModel.self) private var session

    let message: String

    var body: some View {
        VStack(spacing: 0) {
            ErrorStateView(message: message) {
                await session.restore()
            }
            Button("Sign out") {
                Task { await session.signOut() }
            }
            .buttonStyle(SecondaryButtonStyle(tint: KSColor.danger))
            .padding(24)
        }
        .background(KSColor.background)
    }
}

/// Picks the app for the account type.
private struct SignedInView: View {
    let user: User
    let dependencies: AppDependencies

    var body: some View {
        switch user.role {
        case .customer:
            CustomerHomeView(user: user, dependencies: dependencies)
        case .student:
            StudentHomeView(user: user, dependencies: dependencies)
        case .business, .admin, .unknown:
            UseWebsiteView(user: user)
        }
    }
}

import Foundation

protocol AppInfoServicing: Sendable {
    func versionInfo() async throws -> AppVersionInfo
}

struct LiveAppInfoService: AppInfoServicing {
    let api: any APIRequesting

    func versionInfo() async throws -> AppVersionInfo {
        let query = [URLQueryItem(name: "platform", value: "ios")]
        return try await api.send(
            APIRequest<AppVersionInfo>.get("app-version/", query: query, needsSignIn: false)
        )
    }
}

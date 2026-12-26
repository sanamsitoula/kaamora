import Foundation
import Observation

/// Whether this version may still be used, and where the store and privacy policy are.
@MainActor
@Observable
final class AppInfoModel {
    private static let refreshInterval: TimeInterval = 10 * 60

    private(set) var requiresUpdate = false
    private(set) var storeURL: URL?
    private(set) var privacyPolicyURL: URL?
    private var lastSuccess: Date?

    private let service: any AppInfoServicing
    private let installedVersion: String

    init(service: any AppInfoServicing, installedVersion: String = AppInfoModel.bundleVersion()) {
        self.service = service
        self.installedVersion = installedVersion
    }

    /// A failed check changes nothing, so it can never lock anyone out.
    func refresh(now: Date = Date()) async {
        if let lastSuccess, now.timeIntervalSince(lastSuccess) < Self.refreshInterval {
            return
        }
        guard let info = try? await service.versionInfo() else {
            return
        }
        lastSuccess = now
        requiresUpdate = Self.isOutdated(installedVersion, minimum: info.minimumVersion)
        storeURL = Self.secureURL(info.storeUrl)
        privacyPolicyURL = Self.secureURL(info.privacyPolicyUrl)
    }

    /// An unreadable version on either side never blocks the user.
    nonisolated static func isOutdated(_ installed: String, minimum: String) -> Bool {
        guard let current = AppVersion(installed), let required = AppVersion(minimum) else {
            return false
        }
        return current < required
    }

    /// Nil unless the text is a complete https address.
    nonisolated static func secureURL(_ text: String) -> URL? {
        guard let url = URL(string: text),
              url.scheme?.lowercased() == "https",
              let host = url.host,
              !host.isEmpty
        else {
            return nil
        }
        return url
    }

    nonisolated static func bundleVersion() -> String {
        let value = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString")
        return value as? String ?? ""
    }
}

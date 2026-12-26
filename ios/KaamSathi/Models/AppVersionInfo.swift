import Foundation

/// What the server says about this app. The addresses can be empty strings.
struct AppVersionInfo: Decodable, Sendable, Equatable {
    let minimumVersion: String
    let latestVersion: String
    let storeUrl: String
    let privacyPolicyUrl: String
}

/// MAJOR.MINOR.PATCH, compared as numbers so that 1.10.0 is newer than 1.9.0.
struct AppVersion: Comparable, Sendable {
    let major: Int
    let minor: Int
    let patch: Int

    init?(_ text: String) {
        let parts = text.split(separator: ".", omittingEmptySubsequences: false)
        let numbers = parts.compactMap { Int($0) }
        guard parts.count == 3, numbers.count == 3, numbers.allSatisfy({ $0 >= 0 }) else {
            return nil
        }
        major = numbers[0]
        minor = numbers[1]
        patch = numbers[2]
    }

    static func < (left: AppVersion, right: AppVersion) -> Bool {
        if left.major != right.major {
            return left.major < right.major
        }
        if left.minor != right.minor {
            return left.minor < right.minor
        }
        return left.patch < right.patch
    }
}

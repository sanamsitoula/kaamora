import Foundation
import Security

struct KeychainError: Error {
    let status: OSStatus
}

protocol RefreshTokenStoring: Sendable {
    func load() throws -> String?
    func save(_ token: String) throws
    func delete() throws
}

/// The refresh token lives only here: this device only, readable only while unlocked.
struct KeychainRefreshTokenStore: RefreshTokenStoring {
    private let service = "np.kaamsathi.app.session"
    private let account = "refresh-token"

    init() {}

    func load() throws -> String? {
        var query = baseQuery()
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var result: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &result)
        if status == errSecItemNotFound {
            return nil
        }
        guard status == errSecSuccess, let data = result as? Data else {
            throw KeychainError(status: status)
        }
        return String(data: data, encoding: .utf8)
    }

    func save(_ token: String) throws {
        let values: [String: Any] = [
            kSecValueData as String: Data(token.utf8),
            kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        ]
        let updateStatus = SecItemUpdate(baseQuery() as CFDictionary, values as CFDictionary)
        if updateStatus == errSecSuccess {
            return
        }
        guard updateStatus == errSecItemNotFound else {
            throw KeychainError(status: updateStatus)
        }
        let item = baseQuery().merging(values) { _, new in new }
        let addStatus = SecItemAdd(item as CFDictionary, nil)
        guard addStatus == errSecSuccess else {
            throw KeychainError(status: addStatus)
        }
    }

    func delete() throws {
        let status = SecItemDelete(baseQuery() as CFDictionary)
        guard status == errSecSuccess || status == errSecItemNotFound else {
            throw KeychainError(status: status)
        }
    }

    private func baseQuery() -> [String: Any] {
        [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecAttrSynchronizable as String: false
        ]
    }
}

/// Keychain items outlive the app. A fresh install must not inherit an old session.
enum FreshInstallCheck {
    private static let key = "hasLaunchedBefore"

    static func run(defaults: UserDefaults, store: any RefreshTokenStoring) {
        guard !defaults.bool(forKey: key) else {
            return
        }
        do {
            try store.delete()
            defaults.set(true, forKey: key)
        } catch {
            // The flag stays unset, so the next launch tries again.
        }
    }
}

import Foundation

enum ConfigurationError: Error {
    case invalidBaseURL
    case insecureBaseURL
}

/// Where the API lives. The value comes from the xcconfig files through Info.plist.
struct APIConfiguration: Sendable {
    static let infoKey = "KSAPIBaseURL"

    let baseURL: URL

    init(urlString: String, requiresHTTPS: Bool) throws {
        guard let url = URL(string: urlString),
              let scheme = url.scheme?.lowercased(),
              let host = url.host,
              !host.isEmpty,
              urlString.hasSuffix("/")
        else {
            throw ConfigurationError.invalidBaseURL
        }
        if requiresHTTPS && scheme != "https" {
            throw ConfigurationError.insecureBaseURL
        }
        self.baseURL = url
    }

    static func fromMainBundle() throws -> APIConfiguration {
        let value = Bundle.main.object(forInfoDictionaryKey: infoKey) as? String
        #if DEBUG
        let requiresHTTPS = false
        #else
        let requiresHTTPS = true
        #endif
        return try APIConfiguration(urlString: value ?? "", requiresHTTPS: requiresHTTPS)
    }

    /// True only for addresses under the API base. The access token goes nowhere else.
    func isAPIAddress(_ url: URL) -> Bool {
        let sameScheme = url.scheme?.lowercased() == baseURL.scheme?.lowercased()
        let sameHost = url.host?.lowercased() == baseURL.host?.lowercased()
        let samePort = url.port == baseURL.port
        return sameScheme && sameHost && samePort && url.path.hasPrefix(baseURL.path)
    }
}

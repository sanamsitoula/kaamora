import UIKit

/// Asks iOS for time to finish a short piece of work when the user leaves the app.
@MainActor
final class BackgroundHold {
    private var identifier = UIBackgroundTaskIdentifier.invalid

    init(name: String) {
        identifier = UIApplication.shared.beginBackgroundTask(withName: name) { [weak self] in
            self?.end()
        }
    }

    /// Must be called when the work is done. A second call does nothing.
    func end() {
        guard identifier != .invalid else {
            return
        }
        UIApplication.shared.endBackgroundTask(identifier)
        identifier = .invalid
    }
}

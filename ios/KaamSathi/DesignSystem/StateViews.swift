import Accessibility
import SwiftUI

/// What a screen shows while it waits for, or fails to get, its data.
enum LoadState<Value> {
    case loading
    case failed(String)
    case loaded(Value)

    var value: Value? {
        if case .loaded(let value) = self {
            return value
        }
        return nil
    }
}

struct LoadingStateView: View {
    var body: some View {
        ProgressView("Loading")
            .foregroundStyle(KSColor.inkMuted)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(KSColor.background)
    }
}

struct ErrorStateView: View {
    let message: String
    let retry: @MainActor () async -> Void

    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                Image(systemName: "exclamationmark.triangle")
                    .font(.largeTitle)
                    .foregroundStyle(KSColor.danger)
                    .accessibilityHidden(true)
                Text(message)
                    .foregroundStyle(KSColor.ink)
                    .multilineTextAlignment(.center)
                Button("Try again") {
                    Task { await retry() }
                }
                .buttonStyle(SecondaryButtonStyle())
            }
            .padding(24)
            .frame(maxWidth: .infinity)
        }
        .background(KSColor.background)
    }
}

struct EmptyStateView: View {
    let symbol: String
    let title: String
    let message: String
    let refresh: @MainActor () async -> Void

    var body: some View {
        ScrollView {
            VStack(spacing: 12) {
                Image(systemName: symbol)
                    .font(.largeTitle)
                    .foregroundStyle(KSColor.inkMuted)
                    .accessibilityHidden(true)
                Text(title)
                    .font(.headline)
                    .foregroundStyle(KSColor.ink)
                    .multilineTextAlignment(.center)
                Text(message)
                    .foregroundStyle(KSColor.inkMuted)
                    .multilineTextAlignment(.center)
                Button("Refresh") {
                    Task { await refresh() }
                }
                .buttonStyle(SecondaryButtonStyle())
            }
            .padding(24)
            .frame(maxWidth: .infinity)
        }
        .background(KSColor.background)
    }
}

extension View {
    /// Has VoiceOver read a message when it appears or changes.
    func announced(_ text: String) -> some View {
        onChange(of: text, initial: true) { _, newText in
            AccessibilityNotification.Announcement(newText).post()
        }
    }
}

/// A message about an action that failed, or one that worked.
struct MessageBanner: View {
    enum Kind {
        case error
        case success
    }

    let text: String
    let kind: Kind

    init(_ text: String, kind: Kind = .error) {
        self.text = text
        self.kind = kind
    }

    var body: some View {
        Label(text, systemImage: kind == .error ? "exclamationmark.circle" : "checkmark.circle")
            .font(.subheadline)
            .foregroundStyle(kind == .error ? KSColor.danger : KSColor.primary)
            .padding(12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(KSColor.surface)
            .clipShape(RoundedRectangle(cornerRadius: KSMetric.ticketRadius))
            .overlay(
                RoundedRectangle(cornerRadius: KSMetric.ticketRadius)
                    .stroke(kind == .error ? KSColor.danger : KSColor.primary, lineWidth: 1)
            )
            .announced(text)
    }
}

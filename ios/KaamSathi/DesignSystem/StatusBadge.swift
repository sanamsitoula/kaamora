import SwiftUI

struct StatusBadge: View {
    let status: StatusText

    var body: some View {
        Label(status.words, systemImage: symbol)
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(color)
            .accessibilityLabel("Status: \(status.words)")
    }

    private var symbol: String {
        switch status.tone {
        case .neutral:
            return "circle"
        case .waiting:
            return "clock"
        case .confirmed:
            return "checkmark.circle"
        case .active:
            return "play.circle"
        case .problem:
            return "exclamationmark.circle"
        }
    }

    private var color: Color {
        switch status.tone {
        case .neutral:
            return KSColor.inkMuted
        case .waiting:
            return KSColor.ink
        case .confirmed:
            return KSColor.primary
        case .active:
            return KSColor.info
        case .problem:
            return KSColor.danger
        }
    }
}

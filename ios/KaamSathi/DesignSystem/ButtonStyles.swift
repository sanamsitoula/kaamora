import SwiftUI

struct PrimaryButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled

    init() {}

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.body.weight(.semibold))
            .multilineTextAlignment(.center)
            .foregroundStyle(KSColor.onPrimary)
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
            .frame(maxWidth: .infinity, minHeight: KSMetric.touchTarget)
            .background(KSColor.primary)
            .clipShape(RoundedRectangle(cornerRadius: KSMetric.buttonRadius))
            .opacity(opacity(isPressed: configuration.isPressed))
    }

    private func opacity(isPressed: Bool) -> Double {
        if !isEnabled {
            return 0.5
        }
        return isPressed ? 0.8 : 1
    }
}

/// An outlined button. `tint` is the text colour, for example danger for "Cancel booking".
struct SecondaryButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled
    private let tint: Color

    init(tint: Color = KSColor.primary) {
        self.tint = tint
    }

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.body.weight(.semibold))
            .multilineTextAlignment(.center)
            .foregroundStyle(tint)
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
            .frame(maxWidth: .infinity, minHeight: KSMetric.touchTarget)
            .background(KSColor.surface)
            .clipShape(RoundedRectangle(cornerRadius: KSMetric.buttonRadius))
            .overlay(
                RoundedRectangle(cornerRadius: KSMetric.buttonRadius)
                    .stroke(KSColor.line, lineWidth: 1)
            )
            .opacity(opacity(isPressed: configuration.isPressed))
    }

    private func opacity(isPressed: Bool) -> Double {
        if !isEnabled {
            return 0.5
        }
        return isPressed ? 0.7 : 1
    }
}

/// Button text that turns into a spinner while the action runs.
struct BusyLabel: View {
    let title: String
    let isBusy: Bool

    var body: some View {
        HStack(spacing: 8) {
            if isBusy {
                ProgressView()
                    .accessibilityLabel("Working")
            }
            Text(title)
        }
    }
}

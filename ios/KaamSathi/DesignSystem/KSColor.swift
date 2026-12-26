import SwiftUI

/// Colour tokens from docs/DESIGN.md. Light and dark values are in the asset catalogue.
enum KSColor {
    static let background = Color("KSBackground")
    static let surface = Color("KSSurface")
    static let ink = Color("KSInk")
    static let inkMuted = Color("KSInkMuted")
    static let line = Color("KSLine")
    static let primary = Color("KSPrimary")
    static let onPrimary = Color("KSOnPrimary")
    static let marigold = Color("KSMarigold")
    static let onMarigold = Color("KSOnMarigold")
    static let info = Color("KSInfo")
    static let danger = Color("KSDanger")
}

enum KSMetric {
    static let ticketRadius: CGFloat = 10
    static let buttonRadius: CGFloat = 8
    static let touchTarget: CGFloat = 48
}

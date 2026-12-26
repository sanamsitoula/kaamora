import SwiftUI

/// The work ticket: a stub with day, date and start time, a perforation, then the details.
struct WorkTicket: View {
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    let title: String
    let place: String
    let startsAt: Date
    let endsAt: Date
    let money: String?
    let status: StatusText?
    /// Upcoming work gets the marigold stub.
    let isUpcoming: Bool

    var body: some View {
        layout
            .background(KSColor.surface)
            .clipShape(RoundedRectangle(cornerRadius: KSMetric.ticketRadius))
            .overlay(
                RoundedRectangle(cornerRadius: KSMetric.ticketRadius)
                    .stroke(KSColor.line, lineWidth: 1)
            )
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(spokenText)
    }

    @ViewBuilder
    private var layout: some View {
        if dynamicTypeSize.isAccessibilitySize {
            VStack(alignment: .leading, spacing: 0) {
                TicketStub(startsAt: startsAt, isUpcoming: isUpcoming, isWide: true)
                details
            }
        } else {
            HStack(spacing: 0) {
                TicketStub(startsAt: startsAt, isUpcoming: isUpcoming, isWide: false)
                Perforation()
                    .stroke(KSColor.line, style: StrokeStyle(lineWidth: 1, dash: [4, 4]))
                    .frame(width: 1)
                details
            }
            .fixedSize(horizontal: false, vertical: true)
        }
    }

    private var details: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title)
                .font(.headline)
                .foregroundStyle(KSColor.ink)
            Text(place)
                .font(.subheadline)
                .foregroundStyle(KSColor.inkMuted)
            Text("Until \(KathmanduTime.time(endsAt))")
                .font(.subheadline.monospacedDigit())
                .foregroundStyle(KSColor.inkMuted)
            if let money {
                Text(money)
                    .font(.body.weight(.semibold).monospacedDigit())
                    .foregroundStyle(KSColor.ink)
            }
            if let status {
                StatusBadge(status: status)
            }
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var spokenText: String {
        var parts = [title, KathmanduTime.range(from: startsAt, to: endsAt), place]
        if let money {
            parts.append(money)
        }
        if let status {
            parts.append(status.words)
        }
        return parts.joined(separator: ". ")
    }
}

private struct TicketStub: View {
    let startsAt: Date
    let isUpcoming: Bool
    let isWide: Bool

    var body: some View {
        VStack(spacing: 2) {
            Text(KathmanduTime.weekday(startsAt))
                .font(.subheadline.weight(.semibold))
            Text(KathmanduTime.day(startsAt))
                .font(.title.weight(.bold).monospacedDigit())
            Text(KathmanduTime.month(startsAt))
                .font(.subheadline)
            Text(KathmanduTime.time(startsAt))
                .font(.headline.monospacedDigit())
        }
        .foregroundStyle(isUpcoming ? KSColor.onMarigold : KSColor.ink)
        .padding(12)
        .frame(minWidth: 76)
        .frame(maxWidth: isWide ? .infinity : nil, maxHeight: isWide ? nil : .infinity)
        .background(isUpcoming ? KSColor.marigold : KSColor.background)
    }
}

/// A vertical line, drawn dashed by the ticket.
private struct Perforation: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        path.move(to: CGPoint(x: rect.midX, y: rect.minY))
        path.addLine(to: CGPoint(x: rect.midX, y: rect.maxY))
        return path
    }
}

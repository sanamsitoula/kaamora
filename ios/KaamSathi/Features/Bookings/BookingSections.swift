import SwiftUI

/// A titled block on a detail screen.
struct DetailSection<Content: View>: View {
    private let title: String
    private let content: Content

    init(_ title: String, @ViewBuilder content: () -> Content) {
        self.title = title
        self.content = content()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title)
                .font(.headline)
                .foregroundStyle(KSColor.ink)
                .accessibilityAddTraits(.isHeader)
            content
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct FactRow: View {
    let label: String
    let value: String

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(label)
                .font(.subheadline)
                .foregroundStyle(KSColor.inkMuted)
            Text(value)
                .foregroundStyle(KSColor.ink)
                .monospacedDigit()
        }
        .accessibilityElement(children: .combine)
    }
}

struct BookingFactsView: View {
    let booking: Booking
    let isStudent: Bool

    var body: some View {
        DetailSection("Details") {
            FactRow(
                label: "When (Nepal time)",
                value: KathmanduTime.range(from: booking.startsAt, to: booking.endsAt)
            )
            FactRow(
                label: "Length",
                value: KathmanduTime.duration(minutes: booking.durationMinutes)
            )
            FactRow(label: "Where", value: booking.placeText)
            if !booking.notes.isEmpty {
                FactRow(label: "Notes", value: booking.notes)
            }
            money
            otherPerson
        }
    }

    @ViewBuilder
    private var money: some View {
        if let payout = booking.payoutPaisa, isStudent {
            FactRow(label: "You earn", value: Money.text(paisa: payout))
        }
        if let price = booking.pricePaisa, !isStudent {
            FactRow(label: "Price", value: Money.text(paisa: price))
        }
        if let paid = booking.paidPaisa, !isStudent {
            FactRow(label: "Paid so far", value: Money.text(paisa: paid))
        }
        if let due = booking.duePaisa, !isStudent {
            FactRow(label: "Amount due", value: Money.text(paisa: due))
        }
    }

    @ViewBuilder
    private var otherPerson: some View {
        if isStudent {
            PersonRow(label: "Customer", person: booking.customer)
        } else if let student = booking.student {
            PersonRow(label: "Student", person: student)
        }
    }
}

private struct PersonRow: View {
    let label: String
    let person: Person

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            FactRow(label: label, value: person.fullName)
            if let phone = person.phone, let url = callURL(phone) {
                Link(destination: url) {
                    Label("Call \(phone)", systemImage: "phone")
                        .frame(minHeight: 44)
                }
                .foregroundStyle(KSColor.primary)
            }
        }
    }

    private func callURL(_ phone: String) -> URL? {
        let dialable = phone.filter { "+0123456789".contains($0) }
        return dialable.isEmpty ? nil : URL(string: "tel:\(dialable)")
    }
}

struct DisputeListView: View {
    let disputes: [Dispute]

    var body: some View {
        DetailSection("Reported problems") {
            ForEach(disputes) { dispute in
                VStack(alignment: .leading, spacing: 4) {
                    Text(statusWords(dispute.status))
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(KSColor.info)
                    Text(dispute.reason)
                        .foregroundStyle(KSColor.ink)
                    if !dispute.resolution.isEmpty {
                        Text("Answer: \(dispute.resolution)")
                            .foregroundStyle(KSColor.ink)
                    }
                }
                .accessibilityElement(children: .combine)
            }
        }
    }

    private func statusWords(_ status: DisputeStatus) -> String {
        switch status {
        case .open:
            return "Being looked into"
        case .resolved:
            return "Resolved"
        case .unknown:
            return "Updated"
        }
    }
}

struct BookingTimelineView: View {
    let events: [BookingEvent]
    let isStudent: Bool

    var body: some View {
        DetailSection("What happened") {
            ForEach(events, id: \.self) { event in
                HStack(alignment: .firstTextBaseline, spacing: 12) {
                    Image(systemName: "circle.fill")
                        .font(.caption2)
                        .foregroundStyle(KSColor.primary)
                        .accessibilityHidden(true)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(words(for: event))
                            .font(.body.weight(.semibold))
                            .foregroundStyle(KSColor.ink)
                        Text(KathmanduTime.dateTime(event.createdAt))
                            .font(.subheadline.monospacedDigit())
                            .foregroundStyle(KSColor.inkMuted)
                        if !event.note.isEmpty {
                            Text(event.note)
                                .foregroundStyle(KSColor.ink)
                        }
                    }
                }
                .accessibilityElement(children: .combine)
            }
        }
    }

    private func words(for event: BookingEvent) -> String {
        let status = BookingStatus(rawValue: event.toStatus) ?? .unknown
        return StatusText.booking(status, isStudent: isStudent).words
    }
}

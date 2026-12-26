import SwiftUI

struct EarningsView: View {
    @State private var model: PagedListModel<Payout>

    init(service: any ActivityServicing) {
        _model = State(initialValue: PagedListModel<Payout>(source: { page in
            try await service.payouts(page: page)
        }))
    }

    var body: some View {
        NavigationStack {
            PagedListView(
                model: model,
                emptySymbol: "banknote",
                emptyTitle: "No earnings yet",
                emptyMessage: "Pay for finished gigs and shifts appears here."
            ) { payout in
                PayoutRow(payout: payout)
            }
            .navigationTitle("Earnings")
        }
    }
}

private struct PayoutRow: View {
    let payout: Payout

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(payout.title)
                .font(.headline)
                .foregroundStyle(KSColor.ink)
            Text(Money.text(paisa: payout.amountPaisa))
                .font(.title3.weight(.semibold).monospacedDigit())
                .foregroundStyle(KSColor.ink)
            StatusBadge(status: StatusText.payout(payout.status))
            if let paidText {
                Text(paidText)
                    .font(.subheadline.monospacedDigit())
                    .foregroundStyle(KSColor.inkMuted)
            }
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(KSColor.surface)
        .clipShape(RoundedRectangle(cornerRadius: KSMetric.ticketRadius))
        .accessibilityElement(children: .combine)
    }

    /// "Sat 3 Jan, 10:00 · eSewa · REF123"
    private var paidText: String? {
        guard let paidAt = payout.paidAt else {
            return nil
        }
        let parts = [KathmanduTime.dateTime(paidAt), payout.methodName, payout.reference]
        return parts.filter { !$0.isEmpty }.joined(separator: " · ")
    }
}

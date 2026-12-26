import SwiftUI

struct BookingDetailView: View {
    @Environment(\.dismiss) private var dismiss
    @State private var model: BookingDetailModel

    init(bookingID: Int, isStudent: Bool, service: any BookingServicing) {
        _model = State(initialValue: BookingDetailModel(
            bookingID: bookingID,
            isStudent: isStudent,
            service: service
        ))
    }

    var body: some View {
        ZStack {
            content
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(KSColor.background)
        .navigationTitle(model.isStudent ? "Gig" : "Booking")
        .navigationBarTitleDisplayMode(.inline)
        .task {
            await model.load()
        }
        .onChange(of: model.isGone) { _, isGone in
            if isGone {
                dismiss()
            }
        }
    }

    @ViewBuilder
    private var content: some View {
        switch model.state {
        case .loading:
            LoadingStateView()
        case .failed(let message):
            ErrorStateView(message: message) {
                await model.load()
            }
        case .loaded(let detail):
            loaded(detail)
        }
    }

    private func loaded(_ detail: BookingDetail) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                WorkTicket(booking: detail.booking, isStudent: model.isStudent)
                if let confirmation = model.confirmation {
                    MessageBanner(confirmation, kind: .success)
                }
                if let actionError = model.actionError {
                    MessageBanner(actionError)
                }
                actions(for: detail.booking)
                if detail.booking.status != .requested {
                    ReportProblemButton { reason in
                        await model.raiseDispute(reason: reason)
                    }
                }
                BookingFactsView(booking: detail.booking, isStudent: model.isStudent)
                if !detail.disputes.isEmpty {
                    DisputeListView(disputes: detail.disputes)
                }
                BookingTimelineView(events: detail.booking.events, isStudent: model.isStudent)
            }
            .padding(16)
        }
        .refreshable {
            await model.load()
        }
    }

    @ViewBuilder
    private func actions(for booking: Booking) -> some View {
        if model.isStudent {
            StudentGigActions(status: booking.status, model: model)
        } else {
            CustomerBookingActions(booking: booking, model: model)
        }
    }
}

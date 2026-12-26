import SwiftUI

struct StudentGigActions: View {
    @State private var isDeclining = false
    @State private var isConfirmingCheckOut = false

    private let status: BookingStatus
    private let model: BookingDetailModel

    init(status: BookingStatus, model: BookingDetailModel) {
        self.status = status
        self.model = model
    }

    var body: some View {
        VStack(spacing: 12) {
            buttons
        }
        .disabled(model.isBusy)
        .sheet(isPresented: $isDeclining) {
            TextActionSheet(
                title: "Decline this gig?",
                message: "The gig goes back to our team, who will find another student.",
                fieldLabel: "Reason (optional)",
                fieldName: "note",
                characterLimit: 300,
                isTextRequired: false,
                confirmTitle: "Decline gig",
                cancelTitle: "Keep gig"
            ) { note in
                await model.decline(note: note)
            }
        }
        .confirmationDialog(
            "Finish this gig and check out?",
            isPresented: $isConfirmingCheckOut,
            titleVisibility: .visible
        ) {
            Button("Check out") {
                Task { await model.checkOut() }
            }
            Button("Not yet", role: .cancel) {}
        }
    }

    @ViewBuilder
    private var buttons: some View {
        switch status {
        case .assigned:
            Button {
                Task { await model.accept() }
            } label: {
                BusyLabel(title: "Accept gig", isBusy: model.isBusy)
            }
            .buttonStyle(PrimaryButtonStyle())
            Button("Decline gig") {
                isDeclining = true
            }
            .buttonStyle(SecondaryButtonStyle(tint: KSColor.danger))
        case .accepted:
            Button {
                Task { await model.checkIn() }
            } label: {
                BusyLabel(title: "Check in", isBusy: model.isBusy)
            }
            .buttonStyle(PrimaryButtonStyle())
        case .inProgress:
            Button {
                isConfirmingCheckOut = true
            } label: {
                BusyLabel(title: "Check out", isBusy: model.isBusy)
            }
            .buttonStyle(PrimaryButtonStyle())
        case .requested, .completed, .cancelled, .unknown:
            EmptyView()
        }
    }
}

struct CustomerBookingActions: View {
    private enum ActiveSheet: String, Identifiable {
        case cancel
        case rate

        var id: String {
            rawValue
        }
    }

    @State private var activeSheet: ActiveSheet?

    private let booking: Booking
    private let model: BookingDetailModel

    init(booking: Booking, model: BookingDetailModel) {
        self.booking = booking
        self.model = model
    }

    var body: some View {
        VStack(spacing: 12) {
            if canRate {
                Button("Rate this booking") {
                    activeSheet = .rate
                }
                .buttonStyle(PrimaryButtonStyle())
            }
            if canCancel {
                Button("Cancel booking") {
                    activeSheet = .cancel
                }
                .buttonStyle(SecondaryButtonStyle(tint: KSColor.danger))
            }
        }
        .sheet(item: $activeSheet) { sheet in
            sheetContent(sheet)
        }
    }

    private var canRate: Bool {
        booking.status == .completed && !booking.hasReviewed
    }

    /// Once a student has accepted, the API refuses to cancel after the start time.
    private var canCancel: Bool {
        switch booking.status {
        case .requested, .assigned:
            return true
        case .accepted:
            return booking.startsAt > Date()
        case .inProgress, .completed, .cancelled, .unknown:
            return false
        }
    }

    @ViewBuilder
    private func sheetContent(_ sheet: ActiveSheet) -> some View {
        switch sheet {
        case .cancel:
            TextActionSheet(
                title: "Cancel this booking?",
                message: "This cannot be undone.",
                fieldLabel: "Reason (optional)",
                fieldName: "note",
                characterLimit: 300,
                isTextRequired: false,
                confirmTitle: "Cancel booking",
                cancelTitle: "Keep booking"
            ) { note in
                await model.cancel(note: note)
            }
        case .rate:
            RateSheet { rating, comment in
                await model.rate(rating: rating, comment: comment)
            }
        }
    }
}

import Foundation

extension WorkTicket {
    init(booking: Booking, isStudent: Bool) {
        let upcoming: [BookingStatus] = [.requested, .assigned, .accepted]
        self.init(
            title: booking.serviceName,
            place: booking.placeText,
            startsAt: booking.startsAt,
            endsAt: booking.endsAt,
            money: booking.moneyText(isStudent: isStudent),
            status: StatusText.booking(booking.status, isStudent: isStudent),
            isUpcoming: upcoming.contains(booking.status)
        )
    }

    init(shift: Shift) {
        self.init(
            title: shift.jobTitle,
            place: "\(shift.businessName), \(shift.placeText)",
            startsAt: shift.startsAt,
            endsAt: shift.endsAt,
            money: "\(Money.text(paisa: shift.hourlyPayPaisa)) per hour",
            status: nil,
            isUpcoming: true
        )
    }

    init(application: ShiftApplication) {
        let shift = application.shift
        let isOpen = application.status == .applied || application.status == .approved
        self.init(
            title: shift.jobTitle,
            place: "\(shift.businessName), \(shift.placeText)",
            startsAt: shift.startsAt,
            endsAt: shift.endsAt,
            money: "\(Money.text(paisa: shift.hourlyPayPaisa)) per hour",
            status: StatusText.application(application),
            isUpcoming: isOpen && application.checkedInAt == nil
        )
    }
}

extension Booking {
    /// The student sees their payout and the customer sees the price, as the API sends them.
    func moneyText(isStudent: Bool) -> String? {
        if isStudent {
            return payoutPaisa.map { "You earn \(Money.text(paisa: $0))" }
        }
        return pricePaisa.map { Money.text(paisa: $0) }
    }
}

import Foundation
import Observation

struct BookingDetail: Sendable {
    let booking: Booking
    let disputes: [Dispute]
}

@MainActor
@Observable
final class BookingDetailModel {
    private(set) var state: LoadState<BookingDetail> = .loading
    private(set) var isBusy = false
    private(set) var actionError: String?
    private(set) var confirmation: String?
    /// True once a declined booking no longer belongs to this student.
    private(set) var isGone = false

    let isStudent: Bool
    private let bookingID: Int
    private let service: any BookingServicing

    init(bookingID: Int, isStudent: Bool, service: any BookingServicing) {
        self.bookingID = bookingID
        self.isStudent = isStudent
        self.service = service
    }

    func load() async {
        guard !isGone else {
            return
        }
        if state.value == nil {
            state = .loading
        }
        do {
            state = .loaded(try await fetch())
        } catch {
            let apiError = APIError(error)
            if apiError == .cancelled {
                return
            }
            if state.value == nil {
                state = .failed(apiError.message)
            } else {
                actionError = apiError.message
            }
        }
    }

    // MARK: Student

    func accept() async {
        let id = bookingID
        let service = self.service
        await perform(success: "Gig accepted.") {
            _ = try await service.accept(id: id)
        }
    }

    func checkIn() async {
        let id = bookingID
        let service = self.service
        await perform(success: "Checked in.") {
            _ = try await service.checkIn(id: id)
        }
    }

    func checkOut() async {
        let id = bookingID
        let service = self.service
        await perform(success: "Checked out. Your pay appears under Earnings.") {
            _ = try await service.checkOut(id: id)
        }
    }

    func decline(note: String) async -> FormFailure? {
        do {
            try await service.decline(id: bookingID, note: note)
            isGone = true
            return nil
        } catch {
            return FormFailure(APIError(error))
        }
    }

    // MARK: Customer

    func cancel(note: String) async -> FormFailure? {
        let id = bookingID
        let service = self.service
        return await submit(success: "Booking cancelled.") {
            _ = try await service.cancel(id: id, note: note)
        }
    }

    func rate(rating: Int, comment: String) async -> FormFailure? {
        let body = ReviewCreateBody(booking: bookingID, rating: rating, comment: comment)
        let service = self.service
        return await submit(success: "Thank you for your rating.") {
            _ = try await service.review(body)
        }
    }

    // MARK: Both

    func raiseDispute(reason: String) async -> FormFailure? {
        let body = DisputeCreateBody.booking(bookingID, reason: reason)
        let service = self.service
        return await submit(success: "Problem reported. Our team will look into it.") {
            _ = try await service.raiseDispute(body)
        }
    }

    // MARK: Helpers

    private func fetch() async throws -> BookingDetail {
        let id = bookingID
        let booking = try await service.booking(id: id)
        let page = try await service.disputes(page: 1)
        let disputes = page.results.filter { $0.booking == id }
        return BookingDetail(booking: booking, disputes: disputes)
    }

    private func perform(
        success: String,
        _ work: @Sendable () async throws -> Void
    ) async {
        guard !isBusy else {
            return
        }
        isBusy = true
        defer { isBusy = false }
        if let failure = await submit(success: success, work) {
            actionError = failure.message
        }
    }

    /// Runs an action, then loads the booking again so the screen shows the new state.
    private func submit(
        success: String,
        _ work: @Sendable () async throws -> Void
    ) async -> FormFailure? {
        actionError = nil
        confirmation = nil
        do {
            try await work()
        } catch {
            return FormFailure(APIError(error))
        }
        confirmation = success
        await load()
        return nil
    }
}

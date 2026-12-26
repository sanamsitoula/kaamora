import Foundation
import Observation

@MainActor
@Observable
final class BookingFormModel {
    private static let step = 30
    private static let longestMinutes = 720
    private static let daysAhead = 90

    let service: CatalogService
    let durations: [Int]

    private(set) var zones: LoadState<[Zone]> = .loading
    private(set) var quote: LoadState<Quote> = .loading
    private(set) var isSaving = false
    private(set) var failure: FormFailure?
    private(set) var earliestStart: Date
    private(set) var latestStart: Date

    var durationMinutes: Int
    var startsAt: Date
    var zoneID: Int?
    var address = ""
    var notes = ""

    /// One key per filled-in form. A retry reuses it, so it cannot make a second booking.
    private var idempotencyKey = UUID()
    private let bookings: any BookingServicing
    private let catalog: any CatalogServicing
    private let profiles: any ProfileServicing

    init(service: CatalogService, dependencies: AppDependencies, now: Date = Date()) {
        self.service = service
        self.bookings = dependencies.bookings
        self.catalog = dependencies.catalog
        self.profiles = dependencies.profiles

        let minimum = max(service.minDurationMinutes ?? Self.step, Self.step)
        let first = (minimum + Self.step - 1) / Self.step * Self.step
        let choices = Array(stride(from: first, through: Self.longestMinutes, by: Self.step))
        self.durations = choices
        self.durationMinutes = first
        self.earliestStart = now
        self.latestStart = KathmanduTime.adding(days: Self.daysAhead, to: now)
        let tomorrow = KathmanduTime.adding(days: 1, to: now)
        self.startsAt = KathmanduTime.todayAt(hour: 10, now: tomorrow)
    }

    var canSubmit: Bool {
        zoneID != nil && !trimmedAddress.isEmpty && quote.value != nil && !isSaving
    }

    /// Keeps the picker's limits right while the form stays open for a long time.
    func updateStartLimits(now: Date = Date()) {
        guard !isSaving else {
            return
        }
        earliestStart = now
        latestStart = KathmanduTime.adding(days: Self.daysAhead, to: now)
        if startsAt < now {
            startsAt = now
            let message = "The start time has passed. Choose a new one."
            failure = FormFailure(message: message, fields: ["starts_at": [message]])
        }
    }

    /// Loads the areas and fills in the customer's saved address.
    func load() async {
        if zones.value != nil {
            return
        }
        zones = .loading
        do {
            let list = try await catalog.zones()
            let profile = try await profiles.customerProfile()
            if address.isEmpty {
                address = profile.defaultAddress ?? ""
            }
            if zoneID == nil, list.contains(where: { $0.id == profile.defaultZone }) {
                zoneID = profile.defaultZone
            }
            zones = .loaded(list)
        } catch {
            let apiError = APIError(error)
            if apiError != .cancelled {
                zones = .failed(apiError.message)
            }
        }
    }

    /// The price always comes from the API. Waits briefly so quick changes send one request.
    func loadQuote() async {
        quote = .loading
        let body = QuoteBody(service: service.id, durationMinutes: durationMinutes)
        do {
            try await Task.sleep(nanoseconds: 300_000_000)
            let result = try await bookings.quote(body)
            try Task.checkCancellation()
            guard body.durationMinutes == durationMinutes else {
                return
            }
            quote = .loaded(result)
        } catch {
            let apiError = APIError(error)
            if apiError != .cancelled {
                quote = .failed(apiError.message)
            }
        }
    }

    func submit() async -> Booking? {
        guard canSubmit, let zoneID else {
            return nil
        }
        isSaving = true
        failure = nil
        defer { isSaving = false }
        let body = BookingCreateBody(
            service: service.id,
            durationMinutes: durationMinutes,
            zone: zoneID,
            address: trimmedAddress,
            notes: notes.trimmingCharacters(in: .whitespacesAndNewlines),
            startsAt: startsAt
        )
        do {
            let booking = try await bookings.create(body, idempotencyKey: idempotencyKey)
            idempotencyKey = UUID()
            return booking
        } catch {
            failure = Self.failure(for: APIError(error))
            return nil
        }
    }

    private static func failure(for error: APIError) -> FormFailure {
        if error.hasUnknownOutcome {
            return FormFailure(
                message: "No clear answer came back, so your booking may already be made. "
                    + "Check Bookings, or try again."
            )
        }
        // An earlier try with other details did make a booking.
        if error.isReusedKey {
            return FormFailure(
                message: "\(error.message) Look under Bookings. "
                    + "To book this service again, go back and open a new form."
            )
        }
        return FormFailure(error)
    }

    private var trimmedAddress: String {
        address.trimmingCharacters(in: .whitespacesAndNewlines)
    }
}

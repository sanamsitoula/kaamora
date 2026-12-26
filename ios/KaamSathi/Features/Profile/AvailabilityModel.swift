import Foundation
import Observation

/// Weekdays as the API numbers them: 0 is Monday.
enum WeekdayName {
    static let all = [
        "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"
    ]

    static func text(_ weekday: Int) -> String {
        all.indices.contains(weekday) ? all[weekday] : ""
    }
}

@MainActor
@Observable
final class AvailabilityModel {
    private(set) var state: LoadState<[Availability]> = .loading
    private(set) var actionError: String?
    private(set) var deletingID: Int?

    private let service: any ProfileServicing

    init(service: any ProfileServicing) {
        self.service = service
    }

    func load() async {
        if state.value == nil {
            state = .loading
        }
        do {
            let slots = try await service.availability()
            state = .loaded(slots.sorted(by: Self.comesBefore))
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

    func add(weekday: Int, start: Date, end: Date) async -> FormFailure? {
        let body = AvailabilityBody(
            weekday: weekday,
            startTime: KathmanduTime.time(start),
            endTime: KathmanduTime.time(end)
        )
        do {
            _ = try await service.addAvailability(body)
        } catch {
            return FormFailure(APIError(error))
        }
        actionError = nil
        await load()
        return nil
    }

    func delete(_ slot: Availability) async {
        guard deletingID == nil else {
            return
        }
        deletingID = slot.id
        actionError = nil
        defer { deletingID = nil }
        do {
            try await service.deleteAvailability(id: slot.id)
            await load()
        } catch {
            actionError = APIError(error).message
        }
    }

    private static func comesBefore(_ first: Availability, _ second: Availability) -> Bool {
        if first.weekday != second.weekday {
            return first.weekday < second.weekday
        }
        return first.startTime < second.startTime
    }
}

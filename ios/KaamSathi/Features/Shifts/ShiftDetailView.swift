import Observation
import SwiftUI

@MainActor
@Observable
final class ShiftDetailModel {
    private(set) var state: LoadState<Shift> = .loading
    private(set) var isBusy = false
    /// True until we know whether this student already applied.
    private(set) var isCheckingApplication = true
    private(set) var application: ShiftApplication?
    private(set) var actionError: String?

    private let shiftID: Int
    private let service: any ShiftServicing

    init(shift: Shift, service: any ShiftServicing) {
        self.service = service
        self.shiftID = shift.id
        self.state = .loaded(shift)
    }

    /// A withdrawn application can be sent again.
    var hasApplied: Bool {
        guard let application else {
            return false
        }
        return application.status != .withdrawn
    }

    /// The list already gave us the shift. This fetches the current numbers, and whether the
    /// student has applied. If that check fails, the API still refuses a second application.
    func load() async {
        actionError = nil
        do {
            application = try await service.application(shiftID: shiftID)
            isCheckingApplication = false
        } catch {
            let apiError = APIError(error)
            if apiError == .cancelled {
                return
            }
            isCheckingApplication = false
            actionError = apiError.message
        }
        await loadShift()
    }

    private func loadShift() async {
        do {
            state = .loaded(try await service.shift(id: shiftID))
        } catch {
            let apiError = APIError(error)
            if apiError == .cancelled {
                return
            }
            if apiError.isNotFound && !hasApplied {
                state = .failed("This shift is no longer open.")
            } else {
                actionError = apiError.message
            }
        }
    }

    func apply() async {
        guard !isBusy else {
            return
        }
        isBusy = true
        actionError = nil
        defer { isBusy = false }
        do {
            let sent = try await service.apply(shiftID: shiftID)
            state = .loaded(sent.shift)
            application = sent
        } catch {
            actionError = APIError(error).message
        }
    }
}

struct ShiftDetailView: View {
    @State private var model: ShiftDetailModel

    init(shift: Shift, service: any ShiftServicing) {
        _model = State(initialValue: ShiftDetailModel(shift: shift, service: service))
    }

    var body: some View {
        ZStack {
            content
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(KSColor.background)
        .navigationTitle("Shift")
        .navigationBarTitleDisplayMode(.inline)
        .task {
            await model.load()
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
        case .loaded(let shift):
            loaded(shift)
        }
    }

    private func loaded(_ shift: Shift) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                WorkTicket(shift: shift)
                if let actionError = model.actionError {
                    MessageBanner(actionError)
                }
                applyArea
                ShiftFactsView(shift: shift)
            }
            .padding(16)
        }
        .refreshable {
            await model.load()
        }
    }

    @ViewBuilder
    private var applyArea: some View {
        if let application = model.application, model.hasApplied {
            VStack(alignment: .leading, spacing: 8) {
                StatusBadge(status: StatusText.application(application))
                Text("You applied for this shift. Follow it under My applications.")
                    .foregroundStyle(KSColor.ink)
            }
            .announced("You applied for this shift.")
        } else {
            Button {
                Task { await model.apply() }
            } label: {
                BusyLabel(title: "Apply for this shift", isBusy: isWaiting)
            }
            .buttonStyle(PrimaryButtonStyle())
            .disabled(isWaiting)
        }
    }

    private var isWaiting: Bool {
        model.isBusy || model.isCheckingApplication
    }
}

struct ShiftFactsView: View {
    let shift: Shift

    var body: some View {
        DetailSection("Details") {
            FactRow(
                label: "When (Nepal time)",
                value: KathmanduTime.range(from: shift.startsAt, to: shift.endsAt)
            )
            FactRow(label: "Business", value: shift.businessName)
            FactRow(label: "Where", value: shift.placeText)
            FactRow(label: "Pay", value: "\(Money.text(paisa: shift.hourlyPayPaisa)) per hour")
            FactRow(
                label: "Students confirmed",
                value: "\(shift.approvedCount) of \(shift.headcount)"
            )
            if shift.isHomeVisit {
                FactRow(label: "Home visit", value: "Students must be 18 or older.")
            }
            if !shift.description.isEmpty {
                FactRow(label: "About the work", value: shift.description)
            }
        }
    }
}

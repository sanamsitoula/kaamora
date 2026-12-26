import Observation
import SwiftUI

@MainActor
@Observable
final class ApplicationDetailModel {
    private(set) var application: ShiftApplication
    private(set) var isBusy = false
    private(set) var actionError: String?
    private(set) var confirmation: String?
    private(set) var disputes: [Dispute] = []

    private let service: any ShiftServicing

    init(application: ShiftApplication, service: any ShiftServicing) {
        self.application = application
        self.service = service
    }

    var canWithdraw: Bool {
        let isOpen = application.status == .applied || application.status == .approved
        return isOpen && application.checkedInAt == nil
    }

    var canCheckIn: Bool {
        application.status == .approved && application.checkedInAt == nil
    }

    var canCheckOut: Bool {
        application.status == .approved
            && application.checkedInAt != nil
            && application.checkedOutAt == nil
    }

    /// The API takes reports only from students who were confirmed for the shift.
    var canDispute: Bool {
        switch application.status {
        case .approved, .completed, .noShow:
            return true
        case .applied, .rejected, .withdrawn, .cancelled, .unknown:
            return false
        }
    }

    func loadDisputes() async {
        guard canDispute else {
            return
        }
        let shiftID = application.shift.id
        do {
            let page = try await service.disputes(page: 1)
            disputes = page.results.filter { $0.shift == shiftID }
        } catch {
            let apiError = APIError(error)
            if apiError != .cancelled {
                actionError = apiError.message
            }
        }
    }

    func raiseDispute(reason: String) async -> FormFailure? {
        actionError = nil
        confirmation = nil
        let body = DisputeCreateBody.shift(application.shift.id, reason: reason)
        do {
            let dispute = try await service.raiseDispute(body)
            disputes = [dispute] + disputes
            confirmation = "Problem reported. Our team will look into it."
            return nil
        } catch {
            return FormFailure(APIError(error))
        }
    }

    func withdraw() async {
        let id = application.id
        let service = self.service
        await perform(success: "Application withdrawn.") {
            try await service.withdraw(applicationID: id)
        }
    }

    func checkIn() async {
        let id = application.id
        let service = self.service
        await perform(success: "Checked in.") {
            try await service.checkIn(applicationID: id)
        }
    }

    func checkOut() async {
        let id = application.id
        let service = self.service
        await perform(success: "Checked out.") {
            try await service.checkOut(applicationID: id)
        }
    }

    private func perform(
        success: String,
        _ work: @Sendable () async throws -> ShiftApplication
    ) async {
        guard !isBusy else {
            return
        }
        isBusy = true
        actionError = nil
        confirmation = nil
        defer { isBusy = false }
        do {
            application = try await work()
            confirmation = success
        } catch {
            actionError = APIError(error).message
        }
    }
}

struct ApplicationDetailView: View {
    @State private var model: ApplicationDetailModel
    @State private var isConfirmingWithdraw = false
    @State private var isConfirmingCheckOut = false

    init(application: ShiftApplication, service: any ShiftServicing) {
        _model = State(initialValue: ApplicationDetailModel(
            application: application,
            service: service
        ))
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                WorkTicket(application: model.application)
                if let confirmation = model.confirmation {
                    MessageBanner(confirmation, kind: .success)
                }
                if let actionError = model.actionError {
                    MessageBanner(actionError)
                }
                actions
                if model.canDispute {
                    ReportProblemButton { reason in
                        await model.raiseDispute(reason: reason)
                    }
                }
                if !model.disputes.isEmpty {
                    DisputeListView(disputes: model.disputes)
                }
                AttendanceView(application: model.application)
                ShiftFactsView(shift: model.application.shift)
            }
            .padding(16)
        }
        .background(KSColor.background)
        .navigationTitle("My application")
        .navigationBarTitleDisplayMode(.inline)
        .task {
            await model.loadDisputes()
        }
    }

    private var actions: some View {
        VStack(spacing: 12) {
            if model.canCheckIn {
                Button {
                    Task { await model.checkIn() }
                } label: {
                    BusyLabel(title: "Check in", isBusy: model.isBusy)
                }
                .buttonStyle(PrimaryButtonStyle())
            }
            if model.canCheckOut {
                checkOutButton
            }
            if model.canWithdraw {
                withdrawButton
            }
        }
        .disabled(model.isBusy)
    }

    private var checkOutButton: some View {
        Button {
            isConfirmingCheckOut = true
        } label: {
            BusyLabel(title: "Check out", isBusy: model.isBusy)
        }
        .buttonStyle(PrimaryButtonStyle())
        .confirmationDialog(
            "Finish this shift and check out?",
            isPresented: $isConfirmingCheckOut,
            titleVisibility: .visible
        ) {
            Button("Check out") {
                Task { await model.checkOut() }
            }
            Button("Not yet", role: .cancel) {}
        }
    }

    private var withdrawButton: some View {
        Button("Withdraw application") {
            isConfirmingWithdraw = true
        }
        .buttonStyle(SecondaryButtonStyle(tint: KSColor.danger))
        .confirmationDialog(
            "Withdraw from this shift?",
            isPresented: $isConfirmingWithdraw,
            titleVisibility: .visible
        ) {
            Button("Withdraw application", role: .destructive) {
                Task { await model.withdraw() }
            }
            Button("Keep application", role: .cancel) {}
        }
    }
}

private struct AttendanceView: View {
    let application: ShiftApplication

    var body: some View {
        DetailSection("Attendance") {
            FactRow(label: "Checked in", value: text(application.checkedInAt))
            FactRow(label: "Checked out", value: text(application.checkedOutAt))
            if let minutes = application.paidMinutes {
                FactRow(label: "Paid time", value: KathmanduTime.duration(minutes: minutes))
            }
        }
    }

    private func text(_ date: Date?) -> String {
        guard let date else {
            return "Not yet"
        }
        return KathmanduTime.dateTime(date)
    }
}

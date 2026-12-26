import SwiftUI

struct AvailabilityView: View {
    @State private var model: AvailabilityModel
    @State private var isAdding = false

    init(service: any ProfileServicing) {
        _model = State(initialValue: AvailabilityModel(service: service))
    }

    var body: some View {
        ZStack {
            content
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(KSColor.background)
        .navigationTitle("Availability")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button("Add time") {
                    isAdding = true
                }
                .disabled(model.state.value == nil)
            }
        }
        .sheet(isPresented: $isAdding) {
            AddAvailabilitySheet(model: model)
        }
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
        case .loaded(let slots):
            if slots.isEmpty {
                EmptyStateView(
                    symbol: "clock",
                    title: "No times added",
                    message: "Add the hours you can work each week, so we can offer you gigs."
                ) {
                    await model.load()
                }
            } else {
                list(slots)
            }
        }
    }

    private func list(_ slots: [Availability]) -> some View {
        List {
            if let actionError = model.actionError {
                MessageBanner(actionError)
                    .listRowBackground(Color.clear)
            }
            Section {
                ForEach(slots) { slot in
                    SlotRow(slot: slot, isDeleting: model.deletingID == slot.id) {
                        await model.delete(slot)
                    }
                    .listRowBackground(KSColor.surface)
                }
            } footer: {
                Text("Every week, in Nepal time.")
            }
        }
        .ksFormBackground()
        .refreshable {
            await model.load()
        }
    }
}

private struct SlotRow: View {
    let slot: Availability
    let isDeleting: Bool
    let delete: @MainActor () async -> Void

    var body: some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text(WeekdayName.text(slot.weekday))
                    .font(.headline)
                    .foregroundStyle(KSColor.ink)
                Text(hours)
                    .monospacedDigit()
                    .foregroundStyle(KSColor.inkMuted)
            }
            .accessibilityElement(children: .combine)
            Spacer()
            Button {
                Task { await delete() }
            } label: {
                deleteLabel
                    .frame(minWidth: 44, minHeight: 44)
            }
            .buttonStyle(.plain)
            .disabled(isDeleting)
            .accessibilityLabel("Remove \(WeekdayName.text(slot.weekday)), \(hours)")
        }
    }

    @ViewBuilder
    private var deleteLabel: some View {
        if isDeleting {
            ProgressView()
        } else {
            Image(systemName: "trash")
                .foregroundStyle(KSColor.danger)
        }
    }

    private var hours: String {
        let start = KathmanduTime.shortTime(slot.startTime)
        let end = KathmanduTime.shortTime(slot.endTime)
        return "\(start) to \(end)"
    }
}

private struct AddAvailabilitySheet: View {
    @Environment(\.dismiss) private var dismiss
    @State private var weekday = 0
    @State private var start: Date
    @State private var end: Date
    @State private var isSaving = false
    @State private var failure: FormFailure?

    private let model: AvailabilityModel

    init(model: AvailabilityModel) {
        self.model = model
        _start = State(initialValue: KathmanduTime.todayAt(hour: 9))
        _end = State(initialValue: KathmanduTime.todayAt(hour: 17))
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    FormField("Day", error: failure?.text(for: "weekday")) {
                        dayPicker
                    }
                    FormField("From", error: failure?.text(for: "start_time")) {
                        timePicker("From", selection: $start)
                    }
                    FormField("Until", error: failure?.text(for: "end_time")) {
                        timePicker("Until", selection: $end)
                    }
                    if let banner = failure?.banner(besides: Self.shownFields) {
                        MessageBanner(banner)
                    }
                } footer: {
                    Text("Times are in Nepal time.")
                }
            }
            .ksFormBackground()
            .navigationTitle("Add time")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        dismiss()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save time") {
                        Task { await save() }
                    }
                    .disabled(isSaving)
                }
            }
        }
        .interactiveDismissDisabled(isSaving)
    }

    private static let shownFields = ["weekday", "start_time", "end_time"]

    private var dayPicker: some View {
        Picker("Day", selection: $weekday) {
            ForEach(WeekdayName.all.indices, id: \.self) { index in
                Text(WeekdayName.all[index]).tag(index)
            }
        }
    }

    private func timePicker(_ title: String, selection: Binding<Date>) -> some View {
        DatePicker(title, selection: selection, displayedComponents: [.hourAndMinute])
            .environment(\.timeZone, KathmanduTime.timeZone)
            .environment(\.calendar, KathmanduTime.calendar)
    }

    private func save() async {
        isSaving = true
        failure = await model.add(weekday: weekday, start: start, end: end)
        isSaving = false
        if failure == nil {
            dismiss()
        }
    }
}

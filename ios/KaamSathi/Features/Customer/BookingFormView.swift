import SwiftUI

struct BookingFormView: View {
    @State private var model: BookingFormModel

    private let onCreated: @MainActor (Booking) -> Void

    init(
        service: CatalogService,
        dependencies: AppDependencies,
        onCreated: @escaping @MainActor (Booking) -> Void
    ) {
        _model = State(initialValue: BookingFormModel(
            service: service,
            dependencies: dependencies
        ))
        self.onCreated = onCreated
    }

    var body: some View {
        ZStack {
            content
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(KSColor.background)
        .navigationTitle(model.service.name)
        .navigationBarTitleDisplayMode(.inline)
        .task {
            await model.load()
        }
        .task(id: model.durationMinutes) {
            await model.loadQuote()
        }
        .task {
            while !Task.isCancelled {
                model.updateStartLimits()
                try? await Task.sleep(nanoseconds: Self.limitsInterval)
            }
        }
    }

    private static let limitsInterval: UInt64 = 60_000_000_000

    @ViewBuilder
    private var content: some View {
        switch model.zones {
        case .loading:
            LoadingStateView()
        case .failed(let message):
            ErrorStateView(message: message) {
                await model.load()
            }
        case .loaded(let zones):
            form(zones)
        }
    }

    private func form(_ zones: [Zone]) -> some View {
        Form {
            BookingTimeSection(model: model)
            BookingPlaceSection(model: model, zones: zones)
            Section("Price") {
                QuoteView(quote: model.quote) {
                    await model.loadQuote()
                }
            }
            Section {
                if let banner = model.failure?.banner(besides: Self.shownFields) {
                    MessageBanner(banner)
                }
                Button {
                    Task { await submit() }
                } label: {
                    BusyLabel(title: "Request booking", isBusy: model.isSaving)
                }
                .buttonStyle(PrimaryButtonStyle())
                .disabled(!model.canSubmit)
            }
            .listRowBackground(Color.clear)
        }
        .ksFormBackground()
    }

    private static let shownFields = [
        "duration_minutes", "starts_at", "zone", "address", "notes"
    ]

    private func submit() async {
        if let booking = await model.submit() {
            onCreated(booking)
        }
    }
}

private struct BookingTimeSection: View {
    @Bindable var model: BookingFormModel

    var body: some View {
        Section("When") {
            FormField("Start (Nepal time)", error: model.failure?.text(for: "starts_at")) {
                DatePicker(
                    "Start",
                    selection: $model.startsAt,
                    in: model.earliestStart...model.latestStart,
                    displayedComponents: [.date, .hourAndMinute]
                )
                .environment(\.timeZone, KathmanduTime.timeZone)
                .environment(\.calendar, KathmanduTime.calendar)
            }
            FormField("Length", error: model.failure?.text(for: "duration_minutes")) {
                Picker("Length", selection: $model.durationMinutes) {
                    ForEach(model.durations, id: \.self) { minutes in
                        Text(KathmanduTime.duration(minutes: minutes)).tag(minutes)
                    }
                }
            }
        }
    }
}

private struct BookingPlaceSection: View {
    @Bindable var model: BookingFormModel
    let zones: [Zone]

    var body: some View {
        Section("Where") {
            FormField("Area", error: model.failure?.text(for: "zone")) {
                Picker("Area", selection: $model.zoneID) {
                    Text("Choose an area").tag(Int?.none)
                    ForEach(zones) { zone in
                        Text(zone.name).tag(Int?.some(zone.id))
                    }
                }
            }
            FormField("Address", error: model.failure?.text(for: "address")) {
                TextField("Street, house, landmark", text: $model.address, axis: .vertical)
                    .textContentType(.fullStreetAddress)
                    .accessibilityLabel("Address")
            }
            FormField("Notes (optional)", error: model.failure?.text(for: "notes")) {
                TextField("Anything the student should know", text: $model.notes, axis: .vertical)
                    .lineLimit(2...6)
                    .accessibilityLabel("Notes, optional")
            }
        }
    }
}

private struct QuoteView: View {
    let quote: LoadState<Quote>
    let retry: @MainActor () async -> Void

    var body: some View {
        switch quote {
        case .loading:
            ProgressView("Getting the price")
        case .failed(let message):
            VStack(alignment: .leading, spacing: 8) {
                MessageBanner(message)
                Button("Try again") {
                    Task { await retry() }
                }
                .frame(minHeight: 44)
            }
        case .loaded(let value):
            Text(Money.text(paisa: value.pricePaisa))
                .font(.title2.weight(.bold).monospacedDigit())
                .foregroundStyle(KSColor.ink)
        }
    }
}

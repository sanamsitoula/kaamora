import SwiftUI

/// Open shifts to apply for, and the student's own applications.
struct ShiftsView: View {
    private enum ShiftTab: String, CaseIterable, Identifiable {
        case open = "Open shifts"
        case mine = "My applications"

        var id: String {
            rawValue
        }
    }

    @State private var tab: ShiftTab = .open

    private let service: any ShiftServicing
    private let catalog: any CatalogServicing

    init(service: any ShiftServicing, catalog: any CatalogServicing) {
        self.service = service
        self.catalog = catalog
    }

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                Picker("Show", selection: $tab) {
                    ForEach(ShiftTab.allCases) { item in
                        Text(item.rawValue).tag(item)
                    }
                }
                .pickerStyle(.segmented)
                .padding(16)
                list
            }
            .background(KSColor.background)
            .navigationTitle("Shifts")
            .navigationDestination(for: Shift.self) { shift in
                ShiftDetailView(shift: shift, service: service)
            }
            .navigationDestination(for: ShiftApplication.self) { application in
                ApplicationDetailView(application: application, service: service)
            }
        }
    }

    @ViewBuilder
    private var list: some View {
        switch tab {
        case .open:
            OpenShiftsView(service: service, catalog: catalog)
        case .mine:
            ApplicationListView(service: service)
        }
    }
}

private struct OpenShiftsView: View {
    @State private var zoneID: Int?
    @State private var zones: [Zone] = []
    @State private var zoneFailure: String?

    private let service: any ShiftServicing
    private let catalog: any CatalogServicing

    init(service: any ShiftServicing, catalog: any CatalogServicing) {
        self.service = service
        self.catalog = catalog
    }

    var body: some View {
        VStack(spacing: 0) {
            areaFilter
                .padding(.horizontal, 16)
            ShiftListView(zoneID: zoneID, service: service)
                .id(zoneID)
        }
        .task {
            await loadZones()
        }
    }

    @ViewBuilder
    private var areaFilter: some View {
        if let zoneFailure {
            VStack(spacing: 8) {
                MessageBanner(zoneFailure)
                Button("Load areas again") {
                    Task { await loadZones() }
                }
                .frame(minHeight: 44)
            }
        } else {
            LabeledContent("Area") {
                Picker("Area", selection: $zoneID) {
                    Text("All areas").tag(Int?.none)
                    ForEach(zones) { zone in
                        Text(zone.name).tag(Int?.some(zone.id))
                    }
                }
            }
            .frame(minHeight: 44)
        }
    }

    private func loadZones() async {
        do {
            zones = try await catalog.zones()
            zoneFailure = nil
        } catch {
            let apiError = APIError(error)
            // Areas that already loaded stay usable when a refresh fails.
            if apiError != .cancelled && zones.isEmpty {
                zoneFailure = apiError.message
            }
        }
    }
}

private struct ShiftListView: View {
    @State private var model: PagedListModel<Shift>

    init(zoneID: Int?, service: any ShiftServicing) {
        _model = State(initialValue: PagedListModel<Shift>(source: { page in
            try await service.shifts(zoneID: zoneID, page: page)
        }))
    }

    var body: some View {
        PagedListView(
            model: model,
            emptySymbol: "calendar",
            emptyTitle: "No open shifts",
            emptyMessage: "New shifts from verified businesses appear here."
        ) { shift in
            NavigationLink(value: shift) {
                WorkTicket(shift: shift)
            }
        }
    }
}

private struct ApplicationListView: View {
    @State private var model: PagedListModel<ShiftApplication>

    init(service: any ShiftServicing) {
        _model = State(initialValue: PagedListModel<ShiftApplication>(source: { page in
            try await service.applications(page: page)
        }))
    }

    var body: some View {
        PagedListView(
            model: model,
            emptySymbol: "tray",
            emptyTitle: "No applications yet",
            emptyMessage: "Shifts you apply for appear here."
        ) { application in
            NavigationLink(value: application) {
                WorkTicket(application: application)
            }
        }
    }
}

import Observation
import SwiftUI

@MainActor
@Observable
final class CustomerProfileModel {
    private(set) var state: LoadState<[Zone]> = .loading
    private(set) var isSaving = false
    private(set) var isSaved = false
    private(set) var failure: FormFailure?
    var address = ""
    var zoneID: Int?

    private let profiles: any ProfileServicing
    private let catalog: any CatalogServicing

    init(profiles: any ProfileServicing, catalog: any CatalogServicing) {
        self.profiles = profiles
        self.catalog = catalog
    }

    func load() async {
        if state.value != nil {
            return
        }
        state = .loading
        do {
            let zones = try await catalog.zones()
            let profile = try await profiles.customerProfile()
            address = profile.defaultAddress ?? ""
            zoneID = profile.defaultZone
            state = .loaded(zones)
        } catch {
            let apiError = APIError(error)
            if apiError != .cancelled {
                state = .failed(apiError.message)
            }
        }
    }

    func save() async {
        isSaving = true
        isSaved = false
        failure = nil
        defer { isSaving = false }
        let trimmed = address.trimmingCharacters(in: .whitespacesAndNewlines)
        let body = CustomerProfileUpdateBody(defaultAddress: trimmed, defaultZone: zoneID)
        do {
            let profile = try await profiles.updateCustomerProfile(body)
            address = profile.defaultAddress ?? ""
            zoneID = profile.defaultZone
            isSaved = true
        } catch {
            failure = FormFailure(APIError(error))
        }
    }
}

struct CustomerProfileView: View {
    @State private var model: CustomerProfileModel

    init(profiles: any ProfileServicing, catalog: any CatalogServicing) {
        _model = State(initialValue: CustomerProfileModel(profiles: profiles, catalog: catalog))
    }

    var body: some View {
        ZStack {
            content
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(KSColor.background)
        .navigationTitle("Default address")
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
        case .loaded(let zones):
            form(zones)
        }
    }

    private func form(_ zones: [Zone]) -> some View {
        Form {
            Section {
                FormField("Address", error: model.failure?.text(for: "default_address")) {
                    TextField("Street, house, landmark", text: $model.address, axis: .vertical)
                        .textContentType(.fullStreetAddress)
                        .accessibilityLabel("Address")
                }
                FormField("Area", error: model.failure?.text(for: "default_zone")) {
                    Picker("Area", selection: $model.zoneID) {
                        Text("No default").tag(Int?.none)
                        ForEach(zones) { zone in
                            Text(zone.name).tag(Int?.some(zone.id))
                        }
                    }
                }
            } footer: {
                Text("Used to fill in new bookings.")
            }
            saveSection
        }
        .ksFormBackground()
    }

    private var saveSection: some View {
        Section {
            if let banner = model.failure?.banner(besides: ["default_address", "default_zone"]) {
                MessageBanner(banner)
            }
            if model.isSaved {
                MessageBanner("Saved.", kind: .success)
            }
            Button {
                Task { await model.save() }
            } label: {
                BusyLabel(title: "Save address", isBusy: model.isSaving)
            }
            .buttonStyle(PrimaryButtonStyle())
            .disabled(model.isSaving)
        }
        .listRowBackground(Color.clear)
    }
}

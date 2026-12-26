import Observation
import SwiftUI

/// Services of one category, in the order the API lists them.
struct ServiceGroup: Identifiable, Sendable {
    let id: Int
    let name: String
    let services: [CatalogService]

    static func make(from services: [CatalogService]) -> [ServiceGroup] {
        var order: [Int] = []
        for service in services where !order.contains(service.category) {
            order.append(service.category)
        }
        return order.map { categoryID in
            let members = services.filter { $0.category == categoryID }
            return ServiceGroup(
                id: categoryID,
                name: members.first?.categoryName ?? "",
                services: members
            )
        }
    }
}

@MainActor
@Observable
final class ServicesModel {
    private(set) var state: LoadState<[ServiceGroup]> = .loading
    /// A refresh that failed while the loaded services stay on screen.
    private(set) var notice: String?
    private let catalog: any CatalogServicing

    init(catalog: any CatalogServicing) {
        self.catalog = catalog
    }

    func load() async {
        if state.value == nil {
            state = .loading
        }
        do {
            let services = try await catalog.services()
            state = .loaded(ServiceGroup.make(from: services))
            notice = nil
        } catch {
            let apiError = APIError(error)
            if apiError == .cancelled {
                return
            }
            if state.value == nil {
                state = .failed(apiError.message)
            } else {
                notice = apiError.message
            }
        }
    }
}

struct ServicesView: View {
    private enum Route: Hashable {
        case newBooking(CatalogService)
        case booking(Int)
    }

    @State private var model: ServicesModel
    @State private var path: [Route] = []

    private let dependencies: AppDependencies

    init(dependencies: AppDependencies) {
        self.dependencies = dependencies
        _model = State(initialValue: ServicesModel(catalog: dependencies.catalog))
    }

    var body: some View {
        NavigationStack(path: $path) {
            ZStack {
                content
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(KSColor.background)
            .navigationTitle("Book a student")
            .navigationDestination(for: Route.self) { route in
                destination(for: route)
            }
            .task {
                await model.load()
            }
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
        case .loaded(let groups):
            if groups.isEmpty {
                EmptyStateView(
                    symbol: "wrench.and.screwdriver",
                    title: "No services yet",
                    message: "Services you can book appear here."
                ) {
                    await model.load()
                }
            } else {
                list(groups)
            }
        }
    }

    private func list(_ groups: [ServiceGroup]) -> some View {
        List {
            if let notice = model.notice {
                MessageBanner(notice)
                    .listRowBackground(Color.clear)
            }
            ForEach(groups) { group in
                Section(group.name) {
                    ForEach(group.services) { service in
                        NavigationLink(value: Route.newBooking(service)) {
                            ServiceRow(service: service)
                        }
                        .listRowBackground(KSColor.surface)
                    }
                }
            }
        }
        .ksFormBackground()
        .refreshable {
            await model.load()
        }
    }

    @ViewBuilder
    private func destination(for route: Route) -> some View {
        switch route {
        case .newBooking(let service):
            BookingFormView(service: service, dependencies: dependencies) { booking in
                path = [Route.booking(booking.id)]
            }
        case .booking(let id):
            BookingDetailView(bookingID: id, isStudent: false, service: dependencies.bookings)
        }
    }
}

private struct ServiceRow: View {
    let service: CatalogService

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(service.name)
                .font(.headline)
                .foregroundStyle(KSColor.ink)
            if let description = service.description, !description.isEmpty {
                Text(description)
                    .font(.subheadline)
                    .foregroundStyle(KSColor.inkMuted)
            }
            Text("\(Money.text(paisa: service.hourlyRatePaisa)) per hour")
                .font(.subheadline.weight(.semibold).monospacedDigit())
                .foregroundStyle(KSColor.ink)
        }
        .padding(.vertical, 4)
        .frame(minHeight: 44)
        .accessibilityElement(children: .combine)
    }
}

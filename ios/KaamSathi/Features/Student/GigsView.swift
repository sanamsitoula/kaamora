import SwiftUI

enum GigFilter: String, CaseIterable, Identifiable, Sendable {
    case offered
    case upcoming
    case past

    var id: String {
        rawValue
    }

    var title: String {
        switch self {
        case .offered:
            return "Offered"
        case .upcoming:
            return "Upcoming"
        case .past:
            return "Past"
        }
    }

    /// The API filters by one status at a time, so a filter can need two lists.
    var statuses: [BookingStatus] {
        switch self {
        case .offered:
            return [.assigned]
        case .upcoming:
            return [.inProgress, .accepted]
        case .past:
            return [.completed, .cancelled]
        }
    }

    var emptyTitle: String {
        switch self {
        case .offered:
            return "No gigs offered"
        case .upcoming:
            return "No upcoming gigs"
        case .past:
            return "No past gigs"
        }
    }

    var emptyMessage: String {
        switch self {
        case .offered:
            return "Verified students get offers here. Keep your availability up to date."
        case .upcoming:
            return "Gigs you accept appear here."
        case .past:
            return "Finished and cancelled gigs appear here."
        }
    }
}

struct GigsView: View {
    @State private var filter: GigFilter = .offered

    private let service: any BookingServicing

    init(service: any BookingServicing) {
        self.service = service
    }

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                Picker("Show", selection: $filter) {
                    ForEach(GigFilter.allCases) { item in
                        Text(item.title).tag(item)
                    }
                }
                .pickerStyle(.segmented)
                .padding(16)
                GigListView(filter: filter, service: service)
                    .id(filter)
            }
            .background(KSColor.background)
            .navigationTitle("Gigs")
            .navigationDestination(for: BookingRoute.self) { route in
                BookingDetailView(bookingID: route.id, isStudent: true, service: service)
            }
        }
    }
}

private struct GigListView: View {
    @State private var model: PagedListModel<Booking>

    private let filter: GigFilter

    init(filter: GigFilter, service: any BookingServicing) {
        self.filter = filter
        var sources: [PagedListModel<Booking>.Fetch] = []
        for status in filter.statuses {
            sources.append({ page in
                try await service.bookings(status: status, page: page)
            })
        }
        let newestFirst = filter == .past
        _model = State(initialValue: PagedListModel<Booking>(
            sources: sources,
            order: { first, second in
                newestFirst ? first.startsAt > second.startsAt : first.startsAt < second.startsAt
            }
        ))
    }

    var body: some View {
        PagedListView(
            model: model,
            emptySymbol: "ticket",
            emptyTitle: filter.emptyTitle,
            emptyMessage: filter.emptyMessage
        ) { booking in
            NavigationLink(value: BookingRoute(id: booking.id)) {
                WorkTicket(booking: booking, isStudent: true)
            }
        }
    }
}

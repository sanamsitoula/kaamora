import SwiftUI

struct CustomerBookingsView: View {
    @State private var model: PagedListModel<Booking>

    private let service: any BookingServicing

    init(service: any BookingServicing) {
        self.service = service
        _model = State(initialValue: PagedListModel<Booking>(source: { page in
            try await service.bookings(status: nil, page: page)
        }))
    }

    var body: some View {
        NavigationStack {
            PagedListView(
                model: model,
                emptySymbol: "ticket",
                emptyTitle: "No bookings yet",
                emptyMessage: "Choose a service under Book to request a student."
            ) { booking in
                NavigationLink(value: BookingRoute(id: booking.id)) {
                    WorkTicket(booking: booking, isStudent: false)
                }
            }
            .navigationTitle("Bookings")
            .navigationDestination(for: BookingRoute.self) { route in
                BookingDetailView(bookingID: route.id, isStudent: false, service: service)
            }
        }
    }
}

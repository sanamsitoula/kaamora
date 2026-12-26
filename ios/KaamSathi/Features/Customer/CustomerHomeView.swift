import SwiftUI

struct CustomerHomeView: View {
    let user: User
    let dependencies: AppDependencies

    var body: some View {
        TabView {
            ServicesView(dependencies: dependencies)
                .tabItem { Label("Book", systemImage: "plus.circle") }
            CustomerBookingsView(service: dependencies.bookings)
                .tabItem { Label("Bookings", systemImage: "ticket") }
            NotificationsView(service: dependencies.activity)
                .tabItem { Label("Notifications", systemImage: "bell") }
            AccountView(user: user, dependencies: dependencies)
                .tabItem { Label("Account", systemImage: "person") }
        }
    }
}

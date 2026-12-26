import SwiftUI

struct StudentHomeView: View {
    let user: User
    let dependencies: AppDependencies

    var body: some View {
        TabView {
            GigsView(service: dependencies.bookings)
                .tabItem { Label("Gigs", systemImage: "ticket") }
            ShiftsView(service: dependencies.shifts, catalog: dependencies.catalog)
                .tabItem { Label("Shifts", systemImage: "calendar") }
            EarningsView(service: dependencies.activity)
                .tabItem { Label("Earnings", systemImage: "banknote") }
            NotificationsView(service: dependencies.activity)
                .tabItem { Label("Notifications", systemImage: "bell") }
            AccountView(user: user, dependencies: dependencies)
                .tabItem { Label("Account", systemImage: "person") }
        }
    }
}

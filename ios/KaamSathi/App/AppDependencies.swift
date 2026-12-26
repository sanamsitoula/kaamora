import Foundation

/// Every service the screens need, behind protocols so tests can replace them.
struct AppDependencies: Sendable {
    let appInfo: any AppInfoServicing
    let auth: any AuthServicing
    let catalog: any CatalogServicing
    let bookings: any BookingServicing
    let shifts: any ShiftServicing
    let profiles: any ProfileServicing
    let verification: any VerificationServicing
    let activity: any ActivityServicing
    let documents: any DocumentPreparing

    static func live(configuration: APIConfiguration) -> AppDependencies {
        let store = KeychainRefreshTokenStore()
        FreshInstallCheck.run(defaults: UserDefaults.standard, store: store)

        let executor = RequestExecutor(
            configuration: configuration,
            transport: URLSessionTransport()
        )
        let refresher = LiveTokenRefresher(executor: executor)
        let tokens = TokenManager(store: store, refresher: refresher)
        let api = APIClient(executor: executor, tokens: tokens)

        return AppDependencies(
            appInfo: LiveAppInfoService(api: api),
            auth: LiveAuthService(api: api, tokens: tokens),
            catalog: LiveCatalogService(api: api),
            bookings: LiveBookingService(api: api),
            shifts: LiveShiftService(api: api),
            profiles: LiveProfileService(api: api),
            verification: LiveVerificationService(api: api),
            activity: LiveActivityService(api: api),
            documents: DocumentPreparer()
        )
    }
}

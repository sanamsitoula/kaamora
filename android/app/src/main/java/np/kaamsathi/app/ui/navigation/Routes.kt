package np.kaamsathi.app.ui.navigation

import kotlinx.serialization.Serializable

@Serializable data object AuthRoute
@Serializable data object BusinessRoute

@Serializable data object CustomerGraph
@Serializable data object ServicesRoute
@Serializable data object BookingsRoute
@Serializable data object AccountRoute
@Serializable data class NewBookingRoute(val serviceId: Int)

@Serializable data object StudentGraph
@Serializable data object GigsRoute
@Serializable data object ShiftsRoute
@Serializable data object EarningsRoute
@Serializable data object ProfileRoute
@Serializable data class ShiftRoute(val id: Int)
@Serializable data object EditProfileRoute
@Serializable data object AvailabilityRoute
@Serializable data object KycRoute

/** Shared by customers and students. */
@Serializable data class BookingRoute(val id: Int)
@Serializable data object NotificationsRoute

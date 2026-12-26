package np.kaamsathi.app.domain.repository

import java.time.LocalDate
import java.time.LocalTime
import kotlinx.coroutines.flow.StateFlow
import np.kaamsathi.app.domain.model.AppError
import np.kaamsathi.app.domain.model.AppInfo
import np.kaamsathi.app.domain.model.AvailabilitySlot
import np.kaamsathi.app.domain.model.Booking
import np.kaamsathi.app.domain.model.BookingStatus
import np.kaamsathi.app.domain.model.Category
import np.kaamsathi.app.domain.model.CustomerProfile
import np.kaamsathi.app.domain.model.Dispute
import np.kaamsathi.app.domain.model.DocType
import np.kaamsathi.app.domain.model.KycDocument
import np.kaamsathi.app.domain.model.KycStatus
import np.kaamsathi.app.domain.model.NewBooking
import np.kaamsathi.app.domain.model.Notification
import np.kaamsathi.app.domain.model.OtpRequest
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.domain.model.Page
import np.kaamsathi.app.domain.model.Payout
import np.kaamsathi.app.domain.model.Role
import np.kaamsathi.app.domain.model.Service
import np.kaamsathi.app.domain.model.Shift
import np.kaamsathi.app.domain.model.ShiftApplication
import np.kaamsathi.app.domain.model.StudentProfile
import np.kaamsathi.app.domain.model.UploadFile
import np.kaamsathi.app.domain.model.User
import np.kaamsathi.app.domain.model.Zone

sealed interface SessionState {
    /** Checking whether a saved session still works. */
    data object Restoring : SessionState

    /** A session is saved, but it could not be checked, for example while offline. */
    data class RestoreFailed(val error: AppError) : SessionState

    data class SignedOut(val reason: SignOutReason) : SessionState
    data class SignedIn(val user: User) : SessionState
}

/** Why the sign-in screen is showing. */
enum class SignOutReason { NONE, EXPIRED, ACCOUNT_DELETED }

interface SessionRepository {
    val state: StateFlow<SessionState>
    suspend fun restore()
    suspend fun requestOtp(phone: String): Outcome<OtpRequest>

    /** [role] and [fullName] are only needed the first time a phone signs in. */
    suspend fun verifyOtp(
        phone: String,
        code: String,
        role: Role? = null,
        fullName: String? = null,
    ): Outcome<User>

    suspend fun updateName(fullName: String): Outcome<User>
    suspend fun signOut()

    /** Removes the account on the server, then forgets the session on this phone. */
    suspend fun deleteAccount(): Outcome<Unit>
}

interface AppInfoRepository {
    /** Null until the server has answered. The app must work normally while it is null. */
    val info: StateFlow<AppInfo?>
    suspend fun refresh()
}

interface CatalogRepository {
    suspend fun services(): Outcome<List<Service>>
    suspend fun categories(): Outcome<List<Category>>
    suspend fun zones(): Outcome<List<Zone>>
}

interface BookingRepository {
    /** The caller's bookings, newest first. An empty [statuses] means all of them. */
    suspend fun bookings(page: Int, statuses: Set<BookingStatus> = emptySet()): Outcome<Page<Booking>>
    suspend fun booking(id: Int): Outcome<Booking>
    suspend fun quote(serviceId: Int, durationMinutes: Int): Outcome<Long>

    /** Repeating a call with the same [idempotencyKey] returns the booking already made. */
    suspend fun create(booking: NewBooking, idempotencyKey: String): Outcome<Booking>
    suspend fun cancel(id: Int, note: String): Outcome<Booking>
    suspend fun accept(id: Int): Outcome<Booking>
    suspend fun decline(id: Int, note: String): Outcome<Unit>
    suspend fun checkIn(id: Int): Outcome<Booking>
    suspend fun checkOut(id: Int): Outcome<Booking>
    suspend fun review(bookingId: Int, rating: Int, comment: String): Outcome<Unit>
}

interface DisputeRepository {
    /** The problems the caller has reported, newest first. */
    suspend fun disputes(): Outcome<List<Dispute>>
    suspend fun disputeBooking(bookingId: Int, reason: String): Outcome<Dispute>
    suspend fun disputeShift(shiftId: Int, reason: String): Outcome<Dispute>
}

interface ShiftRepository {
    suspend fun shifts(page: Int, zoneId: Int?): Outcome<Page<Shift>>
    suspend fun shift(id: Int): Outcome<Shift>
    suspend fun apply(shiftId: Int): Outcome<ShiftApplication>
    suspend fun applications(page: Int): Outcome<Page<ShiftApplication>>
    suspend fun withdraw(applicationId: Int): Outcome<ShiftApplication>
    suspend fun checkIn(applicationId: Int): Outcome<ShiftApplication>
    suspend fun checkOut(applicationId: Int): Outcome<ShiftApplication>
    suspend fun payouts(page: Int): Outcome<Page<Payout>>
}

interface ProfileRepository {
    suspend fun customer(): Outcome<CustomerProfile>
    suspend fun saveCustomer(profile: CustomerProfile): Outcome<CustomerProfile>
    suspend fun student(): Outcome<StudentProfile>

    /** Sends the date of birth and college only while the server still allows changes to them. */
    suspend fun saveStudent(
        dateOfBirth: LocalDate?,
        college: String,
        bio: String,
        skillIds: Set<Int>,
        zoneIds: Set<Int>,
        identityLocked: Boolean,
    ): Outcome<StudentProfile>

    suspend fun availability(): Outcome<List<AvailabilitySlot>>
    suspend fun addAvailability(
        weekday: Int,
        start: LocalTime,
        end: LocalTime,
    ): Outcome<AvailabilitySlot>

    suspend fun deleteAvailability(id: Int): Outcome<Unit>
}

interface KycRepository {
    suspend fun status(): Outcome<KycStatus>
    suspend fun documents(): Outcome<List<KycDocument>>
    suspend fun upload(type: DocType, file: UploadFile): Outcome<KycDocument>
    suspend fun delete(documentId: Int): Outcome<Unit>
    suspend fun submit(): Outcome<KycStatus>
}

interface NotificationRepository {
    suspend fun notifications(page: Int): Outcome<Page<Notification>>
    suspend fun markAllRead(): Outcome<Unit>
}

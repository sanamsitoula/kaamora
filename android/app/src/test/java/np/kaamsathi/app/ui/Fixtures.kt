package np.kaamsathi.app.ui

import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import np.kaamsathi.app.domain.model.AppError
import np.kaamsathi.app.domain.model.Booking
import np.kaamsathi.app.domain.model.BookingStatus
import np.kaamsathi.app.domain.model.Category
import np.kaamsathi.app.domain.model.CustomerProfile
import np.kaamsathi.app.domain.model.Dispute
import np.kaamsathi.app.domain.model.ErrorKind
import np.kaamsathi.app.domain.model.NewBooking
import np.kaamsathi.app.domain.model.OtpRequest
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.domain.model.Page
import np.kaamsathi.app.domain.model.Role
import np.kaamsathi.app.domain.model.Service
import np.kaamsathi.app.domain.model.User
import np.kaamsathi.app.domain.model.Zone
import np.kaamsathi.app.domain.repository.BookingRepository
import np.kaamsathi.app.domain.repository.CatalogRepository
import np.kaamsathi.app.domain.repository.DisputeRepository
import np.kaamsathi.app.domain.repository.ProfileRepository
import np.kaamsathi.app.domain.repository.SessionRepository
import np.kaamsathi.app.domain.repository.SessionState
import np.kaamsathi.app.domain.repository.SignOutReason
import org.junit.rules.TestWatcher
import org.junit.runner.Description

/** ViewModels work on the main dispatcher, which does not exist in a JVM test. */
@OptIn(ExperimentalCoroutinesApi::class)
class MainDispatcherRule : TestWatcher() {
    override fun starting(description: Description) = Dispatchers.setMain(StandardTestDispatcher())
    override fun finished(description: Description) = Dispatchers.resetMain()
}

fun failure(kind: ErrorKind, message: String? = null, vararg fields: String) =
    Outcome.Failure(AppError(kind, message, fields.associateWith { listOf("Wrong.") }))

val start: Instant = Instant.parse("2026-01-03T04:15:00Z")

fun aBooking(id: Int = 1, status: BookingStatus = BookingStatus.REQUESTED) = Booking(
    id = id,
    status = status,
    serviceName = "Cleaning",
    zoneName = "Thamel",
    address = null,
    notes = "",
    startsAt = start,
    endsAt = start.plusSeconds(7_200),
    durationMinutes = 120,
    isHomeVisit = true,
    customer = null,
    student = null,
    pricePaisa = null,
    duePaisa = null,
    payoutPaisa = null,
    paidPaisa = null,
    hasReviewed = false,
    events = emptyList(),
)

class FakeSession : SessionRepository {
    override val state = MutableStateFlow<SessionState>(SessionState.SignedOut(SignOutReason.NONE))
    var otpAnswer: Outcome<OtpRequest> = Outcome.Success(OtpRequest(300, debugCode = null))
    val verifyAnswers = ArrayDeque<Outcome<User>>()
    val verified = mutableListOf<List<Any?>>()

    override suspend fun restore() = Unit
    override suspend fun requestOtp(phone: String) = otpAnswer
    override suspend fun verifyOtp(phone: String, code: String, role: Role?, fullName: String?) =
        verifyAnswers.removeFirst().also { verified += listOf(phone, code, role, fullName) }

    override suspend fun updateName(fullName: String): Outcome<User> = error("not used")
    override suspend fun signOut() = Unit
    override suspend fun deleteAccount(): Outcome<Unit> = error("not used")
}

class FakeBookings : BookingRepository {
    var current: Outcome<Booking> = Outcome.Success(aBooking())
    var createAnswer: Outcome<Booking> = Outcome.Success(aBooking(9))
    var actionAnswer: Outcome<Booking> = Outcome.Success(aBooking())
    val created = mutableListOf<Pair<NewBooking, String>>()
    val quoted = mutableListOf<Int>()

    override suspend fun bookings(page: Int, statuses: Set<BookingStatus>): Outcome<Page<Booking>> =
        error("not used")

    override suspend fun booking(id: Int) = current
    override suspend fun quote(serviceId: Int, durationMinutes: Int): Outcome<Long> {
        quoted += durationMinutes
        return Outcome.Success(durationMinutes * 500L)
    }

    override suspend fun create(booking: NewBooking, idempotencyKey: String): Outcome<Booking> {
        created += booking to idempotencyKey
        return createAnswer
    }

    override suspend fun cancel(id: Int, note: String) = actionAnswer
    override suspend fun accept(id: Int) = actionAnswer
    override suspend fun decline(id: Int, note: String): Outcome<Unit> = Outcome.Success(Unit)
    override suspend fun checkIn(id: Int) = actionAnswer
    override suspend fun checkOut(id: Int) = actionAnswer
    override suspend fun review(bookingId: Int, rating: Int, comment: String): Outcome<Unit> =
        Outcome.Success(Unit)
}

class FakeDisputes : DisputeRepository {
    var answer: Outcome<List<Dispute>> = Outcome.Success(emptyList())
    val sent = mutableListOf<String>()
    override suspend fun disputes() = answer
    override suspend fun disputeBooking(bookingId: Int, reason: String) =
        report(Dispute(1, bookingId, null, reason, isResolved = false, resolution = ""))

    override suspend fun disputeShift(shiftId: Int, reason: String) =
        report(Dispute(1, null, shiftId, reason, isResolved = false, resolution = ""))

    private fun report(dispute: Dispute): Outcome<Dispute> {
        sent += dispute.reason
        answer = Outcome.Success(listOf(dispute))
        return Outcome.Success(dispute)
    }
}

object FakeCatalog : CatalogRepository {
    override suspend fun services(): Outcome<List<Service>> =
        Outcome.Success(listOf(Service(1, "Home", "Cleaning", "", 30_000, 60, true)))

    override suspend fun categories(): Outcome<List<Category>> = Outcome.Success(emptyList())
    override suspend fun zones(): Outcome<List<Zone>> = Outcome.Success(listOf(Zone(2, "Thamel")))
}

class FakeProfiles(private val customer: Outcome<CustomerProfile>) : ProfileRepository {
    override suspend fun customer() = customer
    override suspend fun saveCustomer(profile: CustomerProfile) = error("not used")
    override suspend fun student() = error("not used")
    override suspend fun saveStudent(
        dateOfBirth: LocalDate?,
        college: String,
        bio: String,
        skillIds: Set<Int>,
        zoneIds: Set<Int>,
        identityLocked: Boolean,
    ) = error("not used")

    override suspend fun availability() = error("not used")
    override suspend fun addAvailability(weekday: Int, start: LocalTime, end: LocalTime) =
        error("not used")

    override suspend fun deleteAvailability(id: Int) = error("not used")
}

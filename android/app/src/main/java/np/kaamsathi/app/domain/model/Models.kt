package np.kaamsathi.app.domain.model

import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime

enum class Role { CUSTOMER, STUDENT, BUSINESS, OTHER }

data class User(val id: Int, val phone: String, val fullName: String, val role: Role)

data class OtpRequest(val expiresInSeconds: Int, val debugCode: String?)

/** Links are null when the server gave none, or gave one that is not HTTPS. */
data class AppInfo(
    val updateRequired: Boolean,
    val storeUrl: String?,
    val privacyPolicyUrl: String?,
)

/** One page of a longer list. */
data class Page<T>(val items: List<T>, val hasMore: Boolean)

data class Category(val id: Int, val name: String)

data class Zone(val id: Int, val name: String)

data class Service(
    val id: Int,
    val categoryName: String,
    val name: String,
    val description: String,
    val hourlyRatePaisa: Long,
    val minDurationMinutes: Int,
    val isHomeVisit: Boolean,
)

enum class BookingStatus(val wire: String) {
    REQUESTED("requested"),
    ASSIGNED("assigned"),
    ACCEPTED("accepted"),
    IN_PROGRESS("in_progress"),
    COMPLETED("completed"),
    CANCELLED("cancelled"),
    UNKNOWN(""),
}

data class Person(val id: Int, val fullName: String, val phone: String?)

data class BookingEvent(val toStatus: BookingStatus, val note: String, val at: Instant)

data class Booking(
    val id: Int,
    val status: BookingStatus,
    val serviceName: String,
    val zoneName: String,
    /** Hidden from the student until they accept. */
    val address: String?,
    val notes: String,
    val startsAt: Instant,
    val endsAt: Instant,
    val durationMinutes: Int,
    val isHomeVisit: Boolean,
    val customer: Person?,
    val student: Person?,
    /** Hidden from the student. */
    val pricePaisa: Long?,
    /** The final bill, which can differ from the price. Hidden from the student. */
    val duePaisa: Long?,
    /** Shown to the student only. */
    val payoutPaisa: Long?,
    /** Received from the customer so far. Hidden from the student. */
    val paidPaisa: Long?,
    val hasReviewed: Boolean,
    val events: List<BookingEvent>,
) {
    /** Once a confirmed student should have started, only a dispute is left to the customer. */
    fun customerCanCancel(now: Instant): Boolean = when (status) {
        BookingStatus.REQUESTED, BookingStatus.ASSIGNED -> true
        BookingStatus.ACCEPTED -> now < startsAt
        else -> false
    }
}

data class NewBooking(
    val serviceId: Int,
    val durationMinutes: Int,
    val zoneId: Int,
    val address: String,
    val notes: String,
    val startsAt: Instant,
)

data class Dispute(
    val id: Int,
    val bookingId: Int?,
    val shiftId: Int?,
    val reason: String,
    val isResolved: Boolean,
    val resolution: String,
)

data class Shift(
    val id: Int,
    val jobTitle: String,
    val description: String,
    val businessName: String,
    val zoneName: String,
    /** Hidden until the application is approved. */
    val address: String?,
    val isHomeVisit: Boolean,
    val startsAt: Instant,
    val endsAt: Instant,
    val headcount: Int,
    val approvedCount: Int,
    val hourlyPayPaisa: Long,
    val isOpen: Boolean,
)

enum class ApplicationStatus(val wire: String) {
    APPLIED("applied"),
    APPROVED("approved"),
    REJECTED("rejected"),
    WITHDRAWN("withdrawn"),
    NO_SHOW("no_show"),
    COMPLETED("completed"),
    CANCELLED("cancelled"),
    UNKNOWN(""),
}

data class ShiftApplication(
    val id: Int,
    val status: ApplicationStatus,
    val shift: Shift,
    val checkedInAt: Instant?,
    val checkedOutAt: Instant?,
    val paidMinutes: Int?,
) {
    val canWithdraw: Boolean
        get() = checkedInAt == null &&
            (status == ApplicationStatus.APPLIED || status == ApplicationStatus.APPROVED)
    val canCheckIn: Boolean
        get() = status == ApplicationStatus.APPROVED && checkedInAt == null
    val canCheckOut: Boolean
        get() = status == ApplicationStatus.APPROVED && checkedInAt != null && checkedOutAt == null
    val canDispute: Boolean
        get() = status == ApplicationStatus.APPROVED ||
            status == ApplicationStatus.COMPLETED ||
            status == ApplicationStatus.NO_SHOW
}

enum class PayoutStatus { PENDING, PAID, VOID, UNKNOWN }

data class Payout(
    val id: Int,
    val title: String,
    val amountPaisa: Long,
    val status: PayoutStatus,
    /** Null until paid. */
    val method: String?,
    val reference: String,
    val paidAt: Instant?,
    val createdAt: Instant,
)

data class Notification(
    val id: Int,
    val title: String,
    val body: String,
    val isRead: Boolean,
    val createdAt: Instant,
)

enum class VerificationStatus { UNSUBMITTED, PENDING, APPROVED, REJECTED, UNKNOWN }

data class StudentProfile(
    val dateOfBirth: LocalDate?,
    val college: String,
    val bio: String,
    val skillIds: Set<Int>,
    val zoneIds: Set<Int>,
    val verification: VerificationStatus,
    val verificationNote: String,
) {
    /** The server refuses changes to the date of birth and college from submission onwards. */
    val identityLocked: Boolean
        get() = verification == VerificationStatus.PENDING ||
            verification == VerificationStatus.APPROVED
}

data class CustomerProfile(val defaultAddress: String, val defaultZoneId: Int?)

/** A weekly slot in Kathmandu time. [weekday] 0 is Monday. */
data class AvailabilitySlot(
    val id: Int,
    val weekday: Int,
    val start: LocalTime,
    val end: LocalTime,
)

enum class DocType(val wire: String) {
    CITIZENSHIP("citizenship"),
    STUDENT_ID("student_id"),
    PHOTO("photo"),
    OTHER(""),
    ;

    companion object {
        val forStudents = listOf(CITIZENSHIP, STUDENT_ID, PHOTO)
    }
}

data class KycDocument(
    val id: Int,
    val type: DocType,
    val sizeBytes: Long,
    val createdAt: Instant,
)

data class KycStatus(
    val status: VerificationStatus,
    val note: String,
    val submittedAt: Instant?,
) {
    val canEdit: Boolean
        get() = status == VerificationStatus.UNSUBMITTED || status == VerificationStatus.REJECTED
}

/** A file ready to send, already within the server's size and type limits. */
class UploadFile(val bytes: ByteArray, val mimeType: String)

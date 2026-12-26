package np.kaamsathi.app.data.remote

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

// Response types give every optional value a default, so a field the server leaves out is not an
// error. Request types have no default where an explicit null must be sent.

@Serializable
data class PageDto<T>(val next: String? = null, val results: List<T> = emptyList())

@Serializable
data class OtpRequestBody(val phone: String)

@Serializable
data class OtpRequestedDto(
    @SerialName("expires_in") val expiresIn: Int = 0,
    @SerialName("debug_code") val debugCode: String? = null,
)

@Serializable
data class OtpVerifyBody(
    val phone: String,
    val code: String,
    val role: String? = null,
    @SerialName("full_name") val fullName: String? = null,
)

@Serializable
data class RefreshBody(val refresh: String)

@Serializable
data class SessionDto(val access: String, val refresh: String, val user: UserDto? = null)

@Serializable
data class UserDto(
    val id: Int,
    val phone: String,
    @SerialName("full_name") val fullName: String = "",
    val role: String,
)

@Serializable
data class DeleteAccountBody(val confirm: Boolean)

@Serializable
data class AppVersionDto(
    @SerialName("minimum_version") val minimumVersion: String,
    @SerialName("store_url") val storeUrl: String = "",
    @SerialName("privacy_policy_url") val privacyPolicyUrl: String = "",
)

@Serializable
data class NameBody(@SerialName("full_name") val fullName: String)

@Serializable
data class NamedDto(val id: Int, val name: String)

@Serializable
data class ServiceDto(
    val id: Int,
    @SerialName("category_name") val categoryName: String,
    val name: String,
    val description: String = "",
    @SerialName("hourly_rate_paisa") val hourlyRatePaisa: Long,
    @SerialName("min_duration_minutes") val minDurationMinutes: Int,
    @SerialName("is_home_visit") val isHomeVisit: Boolean = false,
)

@Serializable
data class PersonDto(
    val id: Int,
    @SerialName("full_name") val fullName: String = "",
    val phone: String? = null,
)

@Serializable
data class BookingEventDto(
    @SerialName("to_status") val toStatus: String,
    val note: String = "",
    @SerialName("created_at") val createdAt: String,
)

@Serializable
data class BookingDto(
    val id: Int,
    val status: String,
    @SerialName("service_name") val serviceName: String,
    @SerialName("zone_name") val zoneName: String,
    val address: String? = null,
    val notes: String = "",
    @SerialName("starts_at") val startsAt: String,
    @SerialName("ends_at") val endsAt: String,
    @SerialName("duration_minutes") val durationMinutes: Int,
    @SerialName("is_home_visit") val isHomeVisit: Boolean = false,
    val customer: PersonDto? = null,
    val student: PersonDto? = null,
    @SerialName("price_paisa") val pricePaisa: Long? = null,
    @SerialName("due_paisa") val duePaisa: Long? = null,
    @SerialName("payout_paisa") val payoutPaisa: Long? = null,
    @SerialName("paid_paisa") val paidPaisa: Long? = null,
    @SerialName("has_reviewed") val hasReviewed: Boolean = false,
    val events: List<BookingEventDto> = emptyList(),
)

@Serializable
data class QuoteBody(
    val service: Int,
    @SerialName("duration_minutes") val durationMinutes: Int,
)

@Serializable
data class QuoteDto(@SerialName("price_paisa") val pricePaisa: Long)

@Serializable
data class BookingBody(
    val service: Int,
    @SerialName("duration_minutes") val durationMinutes: Int,
    val zone: Int,
    val address: String,
    val notes: String,
    @SerialName("starts_at") val startsAt: String,
)

@Serializable
data class NoteBody(val note: String)

@Serializable
data class ReviewBody(val booking: Int, val rating: Int, val comment: String)

@Serializable
data class DisputeBody(val reason: String, val booking: Int? = null, val shift: Int? = null)

@Serializable
data class DisputeDto(
    val id: Int,
    val booking: Int? = null,
    val shift: Int? = null,
    val reason: String,
    val status: String,
    val resolution: String = "",
)

@Serializable
data class ShiftDto(
    val id: Int,
    @SerialName("job_title") val jobTitle: String,
    val description: String = "",
    @SerialName("business_name") val businessName: String = "",
    @SerialName("zone_name") val zoneName: String,
    val address: String? = null,
    @SerialName("is_home_visit") val isHomeVisit: Boolean = false,
    @SerialName("starts_at") val startsAt: String,
    @SerialName("ends_at") val endsAt: String,
    val headcount: Int,
    @SerialName("approved_count") val approvedCount: Int = 0,
    @SerialName("hourly_pay_paisa") val hourlyPayPaisa: Long,
    val status: String,
)

@Serializable
data class ApplicationDto(
    val id: Int,
    val status: String,
    val shift: ShiftDto,
    @SerialName("checked_in_at") val checkedInAt: String? = null,
    @SerialName("checked_out_at") val checkedOutAt: String? = null,
    @SerialName("paid_minutes") val paidMinutes: Int? = null,
)

@Serializable
data class PayoutDto(
    val id: Int,
    val title: String,
    @SerialName("amount_paisa") val amountPaisa: Long,
    val status: String,
    val method: String? = null,
    val reference: String? = null,
    @SerialName("paid_at") val paidAt: String? = null,
    @SerialName("created_at") val createdAt: String,
)

@Serializable
data class NotificationDto(
    val id: Int,
    val title: String,
    val body: String = "",
    @SerialName("read_at") val readAt: String? = null,
    @SerialName("created_at") val createdAt: String,
)

@Serializable
data class CustomerProfileDto(
    @SerialName("default_address") val defaultAddress: String = "",
    @SerialName("default_zone") val defaultZone: Int? = null,
)

/** No defaults: a null zone is sent, which clears it. */
@Serializable
data class CustomerProfileBody(
    @SerialName("default_address") val defaultAddress: String,
    @SerialName("default_zone") val defaultZone: Int?,
)

@Serializable
data class StudentProfileDto(
    @SerialName("date_of_birth") val dateOfBirth: String? = null,
    val college: String = "",
    val bio: String = "",
    val skills: List<Int> = emptyList(),
    val zones: List<Int> = emptyList(),
    @SerialName("verification_status") val verificationStatus: String,
    @SerialName("verification_note") val verificationNote: String = "",
)

/** The two defaulted fields are left out of the request when null. */
@Serializable
data class StudentProfileBody(
    val bio: String,
    val skills: List<Int>,
    val zones: List<Int>,
    @SerialName("date_of_birth") val dateOfBirth: String? = null,
    val college: String? = null,
)

@Serializable
data class AvailabilityDto(
    val id: Int,
    val weekday: Int,
    @SerialName("start_time") val startTime: String,
    @SerialName("end_time") val endTime: String,
)

@Serializable
data class AvailabilityBody(
    val weekday: Int,
    @SerialName("start_time") val startTime: String,
    @SerialName("end_time") val endTime: String,
)

@Serializable
data class KycStatusDto(
    val status: String,
    val note: String = "",
    @SerialName("submitted_at") val submittedAt: String? = null,
)

@Serializable
data class KycDocumentDto(
    val id: Int,
    @SerialName("doc_type") val docType: String,
    val size: Long = 0,
    @SerialName("created_at") val createdAt: String,
)

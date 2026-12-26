package np.kaamsathi.app.data.remote

import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.OffsetDateTime
import np.kaamsathi.app.domain.model.ApplicationStatus
import np.kaamsathi.app.domain.model.AvailabilitySlot
import np.kaamsathi.app.domain.model.Booking
import np.kaamsathi.app.domain.model.BookingEvent
import np.kaamsathi.app.domain.model.BookingStatus
import np.kaamsathi.app.domain.model.Category
import np.kaamsathi.app.domain.model.CustomerProfile
import np.kaamsathi.app.domain.model.Dispute
import np.kaamsathi.app.domain.model.DocType
import np.kaamsathi.app.domain.model.KycDocument
import np.kaamsathi.app.domain.model.KycStatus
import np.kaamsathi.app.domain.model.Notification
import np.kaamsathi.app.domain.model.Page
import np.kaamsathi.app.domain.model.Payout
import np.kaamsathi.app.domain.model.PayoutStatus
import np.kaamsathi.app.domain.model.Person
import np.kaamsathi.app.domain.model.Role
import np.kaamsathi.app.domain.model.Service
import np.kaamsathi.app.domain.model.Shift
import np.kaamsathi.app.domain.model.ShiftApplication
import np.kaamsathi.app.domain.model.StudentProfile
import np.kaamsathi.app.domain.model.User
import np.kaamsathi.app.domain.model.VerificationStatus
import np.kaamsathi.app.domain.model.Zone

private fun instant(value: String): Instant = OffsetDateTime.parse(value).toInstant()

private fun bookingStatus(value: String) =
    BookingStatus.entries.firstOrNull { it.wire == value } ?: BookingStatus.UNKNOWN

private fun verificationStatus(value: String) =
    VerificationStatus.entries.firstOrNull { it.name.equals(value, ignoreCase = true) }
        ?: VerificationStatus.UNKNOWN

fun <T, R> PageDto<T>.toPage(transform: (T) -> R) = Page(results.map(transform), next != null)

fun UserDto.toDomain() = User(
    id = id,
    phone = phone,
    fullName = fullName,
    role = Role.entries.firstOrNull { it.name.equals(role, ignoreCase = true) } ?: Role.OTHER,
)

fun NamedDto.toCategory() = Category(id, name)

fun NamedDto.toZone() = Zone(id, name)

fun ServiceDto.toDomain() = Service(
    id = id,
    categoryName = categoryName,
    name = name,
    description = description,
    hourlyRatePaisa = hourlyRatePaisa,
    minDurationMinutes = minDurationMinutes,
    isHomeVisit = isHomeVisit,
)

fun PersonDto.toDomain() = Person(id, fullName, phone)

fun BookingDto.toDomain() = Booking(
    id = id,
    status = bookingStatus(status),
    serviceName = serviceName,
    zoneName = zoneName,
    address = address,
    notes = notes,
    startsAt = instant(startsAt),
    endsAt = instant(endsAt),
    durationMinutes = durationMinutes,
    isHomeVisit = isHomeVisit,
    customer = customer?.toDomain(),
    student = student?.toDomain(),
    pricePaisa = pricePaisa,
    duePaisa = duePaisa,
    payoutPaisa = payoutPaisa,
    paidPaisa = paidPaisa,
    hasReviewed = hasReviewed,
    events = events.map { BookingEvent(bookingStatus(it.toStatus), it.note, instant(it.createdAt)) },
)

fun DisputeDto.toDomain() = Dispute(id, booking, shift, reason, status == "resolved", resolution)

fun ShiftDto.toDomain() = Shift(
    id = id,
    jobTitle = jobTitle,
    description = description,
    businessName = businessName,
    zoneName = zoneName,
    address = address,
    isHomeVisit = isHomeVisit,
    startsAt = instant(startsAt),
    endsAt = instant(endsAt),
    headcount = headcount,
    approvedCount = approvedCount,
    hourlyPayPaisa = hourlyPayPaisa,
    isOpen = status == "open",
)

fun ApplicationDto.toDomain() = ShiftApplication(
    id = id,
    status = ApplicationStatus.entries.firstOrNull { it.wire == status }
        ?: ApplicationStatus.UNKNOWN,
    shift = shift.toDomain(),
    checkedInAt = checkedInAt?.let(::instant),
    checkedOutAt = checkedOutAt?.let(::instant),
    paidMinutes = paidMinutes,
)

fun PayoutDto.toDomain() = Payout(
    id = id,
    title = title,
    amountPaisa = amountPaisa,
    status = PayoutStatus.entries.firstOrNull { it.name.equals(status, ignoreCase = true) }
        ?: PayoutStatus.UNKNOWN,
    method = method,
    reference = reference.orEmpty(),
    paidAt = paidAt?.let(::instant),
    createdAt = instant(createdAt),
)

fun NotificationDto.toDomain() =
    Notification(id, title, body, isRead = readAt != null, createdAt = instant(createdAt))

fun CustomerProfileDto.toDomain() = CustomerProfile(defaultAddress, defaultZone)

fun StudentProfileDto.toDomain() = StudentProfile(
    dateOfBirth = dateOfBirth?.let(LocalDate::parse),
    college = college,
    bio = bio,
    skillIds = skills.toSet(),
    zoneIds = zones.toSet(),
    verification = verificationStatus(verificationStatus),
    verificationNote = verificationNote,
)

fun AvailabilityDto.toDomain() =
    AvailabilitySlot(id, weekday, LocalTime.parse(startTime), LocalTime.parse(endTime))

fun KycStatusDto.toDomain() =
    KycStatus(verificationStatus(status), note, submittedAt?.let(::instant))

fun KycDocumentDto.toDomain() = KycDocument(
    id = id,
    type = DocType.entries.firstOrNull { it.wire == docType } ?: DocType.OTHER,
    sizeBytes = size,
    createdAt = instant(createdAt),
)

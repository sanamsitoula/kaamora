package np.kaamsathi.app.ui.common

import androidx.annotation.StringRes
import androidx.compose.runtime.Composable
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import np.kaamsathi.app.R
import np.kaamsathi.app.domain.model.AppError
import np.kaamsathi.app.domain.model.ApplicationStatus
import np.kaamsathi.app.domain.model.BookingStatus
import np.kaamsathi.app.domain.model.DocType
import np.kaamsathi.app.domain.model.ErrorKind
import np.kaamsathi.app.domain.model.ShiftApplication
import np.kaamsathi.app.domain.model.VerificationStatus

/** The API's own words, or a plain sentence when it sent none. */
@Composable
fun AppError.text(): String = message ?: stringResource(
    when (kind) {
        ErrorKind.NETWORK -> R.string.error_network
        ErrorKind.TIMEOUT -> R.string.error_timeout
        ErrorKind.SIGNED_OUT -> R.string.error_signed_out
        ErrorKind.NOT_FOUND -> R.string.error_not_found
        ErrorKind.RATE_LIMITED -> R.string.error_rate_limited
        ErrorKind.BUSY -> R.string.error_busy
        ErrorKind.STORAGE -> R.string.error_storage
        ErrorKind.SERVER -> R.string.error_server
        ErrorKind.VALIDATION, ErrorKind.FORBIDDEN, ErrorKind.CONFLICT, ErrorKind.UNEXPECTED ->
            R.string.error_unexpected
    },
)

@StringRes
fun BookingStatus.label(asStudent: Boolean): Int = when (this) {
    BookingStatus.REQUESTED -> R.string.status_requested
    BookingStatus.ASSIGNED -> if (asStudent) R.string.status_offered else R.string.status_assigned
    BookingStatus.ACCEPTED -> R.string.status_accepted
    BookingStatus.IN_PROGRESS -> R.string.status_in_progress
    BookingStatus.COMPLETED -> R.string.status_completed
    BookingStatus.CANCELLED -> R.string.status_cancelled
    BookingStatus.UNKNOWN -> R.string.status_unknown
}

@StringRes
fun ShiftApplication.label(): Int = when (status) {
    ApplicationStatus.APPLIED -> R.string.application_applied
    ApplicationStatus.APPROVED -> when {
        checkedOutAt != null -> R.string.application_checked_out
        checkedInAt != null -> R.string.status_in_progress
        else -> R.string.status_accepted
    }
    ApplicationStatus.REJECTED -> R.string.application_rejected
    ApplicationStatus.WITHDRAWN -> R.string.application_withdrawn
    ApplicationStatus.NO_SHOW -> R.string.application_no_show
    ApplicationStatus.COMPLETED -> R.string.status_completed
    ApplicationStatus.CANCELLED -> R.string.status_cancelled
    ApplicationStatus.UNKNOWN -> R.string.status_unknown
}

@StringRes
fun VerificationStatus.label(): Int = when (this) {
    VerificationStatus.UNSUBMITTED -> R.string.verification_unsubmitted
    VerificationStatus.PENDING -> R.string.verification_pending
    VerificationStatus.APPROVED -> R.string.verification_approved
    VerificationStatus.REJECTED -> R.string.verification_rejected
    VerificationStatus.UNKNOWN -> R.string.status_unknown
}

@StringRes
fun DocType.label(): Int = when (this) {
    DocType.CITIZENSHIP -> R.string.doc_citizenship
    DocType.STUDENT_ID -> R.string.doc_student_id
    DocType.PHOTO -> R.string.doc_photo
    DocType.OTHER -> R.string.doc_other
}

private const val MINUTES_PER_HOUR = 60

/** `2 hours`, `1 hour 30 min` or `45 min`. */
@Composable
fun durationText(minutes: Int): String {
    val hours = minutes / MINUTES_PER_HOUR
    val rest = minutes % MINUTES_PER_HOUR
    val hourText = pluralStringResource(R.plurals.hours, hours, hours)
    val minuteText = stringResource(R.string.minutes, rest)
    return when {
        hours == 0 -> minuteText
        rest == 0 -> hourText
        else -> "$hourText $minuteText"
    }
}

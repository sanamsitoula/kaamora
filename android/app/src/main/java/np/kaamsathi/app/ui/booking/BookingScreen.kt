package np.kaamsathi.app.ui.booking

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.Instant
import np.kaamsathi.app.R
import np.kaamsathi.app.domain.format.KathmanduTime
import np.kaamsathi.app.domain.format.formatPaisa
import np.kaamsathi.app.domain.model.Booking
import np.kaamsathi.app.domain.model.BookingEvent
import np.kaamsathi.app.domain.model.BookingStatus
import np.kaamsathi.app.domain.model.Dispute
import np.kaamsathi.app.domain.model.Person
import np.kaamsathi.app.ui.common.appViewModel
import np.kaamsathi.app.ui.common.durationText
import np.kaamsathi.app.ui.common.label
import np.kaamsathi.app.ui.common.rememberDialer
import np.kaamsathi.app.ui.components.ErrorBanner
import np.kaamsathi.app.ui.components.LabelledValue
import np.kaamsathi.app.ui.components.LoadContent
import np.kaamsathi.app.ui.components.Note
import np.kaamsathi.app.ui.components.PrimaryButton
import np.kaamsathi.app.ui.components.Screen
import np.kaamsathi.app.ui.components.SecondaryButton
import np.kaamsathi.app.ui.components.SectionTitle

/** One booking, as its customer or as the student who was offered it. */
@Composable
fun BookingScreen(bookingId: Int, asStudent: Boolean, onBack: () -> Unit) {
    val viewModel = appViewModel { app, _ -> BookingViewModel(bookingId, app.bookings, app.disputes) }
    val detail by viewModel.detail.state.collectAsStateWithLifecycle()
    val actions by viewModel.actions.collectAsStateWithLifecycle()
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { viewModel.detail.refresh() }
    LaunchedEffect(actions.declined) { if (actions.declined) onBack() }

    val title = if (asStudent) R.string.gig_title else R.string.booking_title
    Screen(stringResource(title), onBack) { modifier ->
        LoadContent(detail, viewModel.detail::refresh, modifier) { (booking, disputes) ->
            BookingTicket(booking, asStudent)
            if (actions.dialog == null) actions.action.error?.let { ErrorBanner(it) }
            if (asStudent) {
                StudentActions(booking, actions, viewModel)
            } else {
                CustomerActions(booking, viewModel)
            }
            Facts(booking, asStudent)
            (if (asStudent) booking.customer else booking.student)?.let { Contact(it, asStudent) }
            Timeline(booking.events, asStudent)
            Disputes(booking, disputes, viewModel)
        }
    }
    BookingDialogs(actions, viewModel)
}

// The buttons cover what usually comes next. The server decides whether it is allowed, and its
// answer is shown when it is not, for example when checking in too early.

@Composable
private fun CustomerActions(booking: Booking, viewModel: BookingViewModel) {
    when {
        booking.customerCanCancel(Instant.now()) -> SecondaryButton(
            stringResource(R.string.cancel_booking),
            { viewModel.open(BookingDialog.CANCEL) },
            Modifier.fillMaxWidth(),
            danger = true,
        )
        booking.status == BookingStatus.ACCEPTED -> Note(stringResource(R.string.too_late_to_cancel))
        booking.status == BookingStatus.COMPLETED ->
            Rating(booking, R.string.rate_student, viewModel)
    }
}

@Composable
private fun StudentActions(booking: Booking, actions: BookingActions, viewModel: BookingViewModel) {
    val busy = actions.action.busy && actions.dialog == null
    when (booking.status) {
        BookingStatus.ASSIGNED -> {
            PrimaryButton(stringResource(R.string.accept_gig), viewModel::accept, busy = busy)
            SecondaryButton(
                stringResource(R.string.decline_gig),
                { viewModel.open(BookingDialog.DECLINE) },
                Modifier.fillMaxWidth(),
                enabled = !busy,
                danger = true,
            )
        }
        BookingStatus.ACCEPTED ->
            PrimaryButton(stringResource(R.string.check_in), viewModel::checkIn, busy = busy)
        BookingStatus.IN_PROGRESS ->
            PrimaryButton(
                stringResource(R.string.check_out),
                { viewModel.open(BookingDialog.CHECK_OUT) },
            )
        BookingStatus.COMPLETED -> Rating(booking, R.string.rate_customer, viewModel)
        BookingStatus.REQUESTED, BookingStatus.CANCELLED, BookingStatus.UNKNOWN -> Unit
    }
}

@Composable
private fun Rating(booking: Booking, label: Int, viewModel: BookingViewModel) {
    if (booking.hasReviewed) {
        Note(stringResource(R.string.already_rated))
    } else {
        PrimaryButton(stringResource(label), { viewModel.open(BookingDialog.RATE) })
    }
}

@Composable
private fun Facts(booking: Booking, asStudent: Boolean) {
    SectionTitle(stringResource(R.string.details))
    LabelledValue(
        stringResource(R.string.when_title),
        KathmanduTime.range(booking.startsAt, booking.endsAt),
    )
    LabelledValue(stringResource(R.string.length), durationText(booking.durationMinutes))
    val address = booking.address
    if (address != null) {
        LabelledValue(stringResource(R.string.address), "$address, ${booking.zoneName}")
    } else {
        LabelledValue(stringResource(R.string.area), booking.zoneName)
        if (booking.status == BookingStatus.ASSIGNED) {
            Note(stringResource(R.string.address_after_accept))
        }
    }
    if (booking.notes.isNotBlank()) {
        LabelledValue(stringResource(R.string.notes), booking.notes)
    }
    if (asStudent) {
        booking.payoutPaisa?.let {
            LabelledValue(stringResource(R.string.you_earn), formatPaisa(it))
        }
    } else {
        Payment(booking)
    }
}

/** What was agreed, what has to be paid in the end, and what has arrived. All from the server. */
@Composable
private fun Payment(booking: Booking) {
    booking.pricePaisa?.let { LabelledValue(stringResource(R.string.price), formatPaisa(it)) }
    booking.duePaisa?.let { LabelledValue(stringResource(R.string.amount_due), formatPaisa(it)) }
    booking.paidPaisa?.let {
        val received = if (it > 0) formatPaisa(it) else stringResource(R.string.payment_none)
        LabelledValue(stringResource(R.string.payment_received), received)
    }
}

@Composable
private fun Contact(person: Person, asStudent: Boolean) {
    val dial = rememberDialer()
    val label = if (asStudent) R.string.customer else R.string.student
    LabelledValue(stringResource(label), person.fullName.ifBlank { stringResource(R.string.no_name) })
    person.phone?.let { phone ->
        SecondaryButton(stringResource(R.string.call_number, phone), { dial(phone) })
    }
}

@Composable
private fun Timeline(events: List<BookingEvent>, asStudent: Boolean) {
    if (events.isEmpty()) return
    SectionTitle(stringResource(R.string.timeline))
    events.forEach { event ->
        Row(
            Modifier.semantics(mergeDescendants = true) {},
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Box(
                Modifier
                    .padding(top = 6.dp)
                    .size(10.dp)
                    .background(MaterialTheme.colorScheme.primary, CircleShape),
            )
            Column {
                Text(
                    stringResource(event.toStatus.label(asStudent)),
                    style = MaterialTheme.typography.titleMedium,
                )
                Text(
                    KathmanduTime.dateTime(event.at),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                if (event.note.isNotBlank()) Text(event.note)
            }
        }
    }
}

@Composable
private fun Disputes(booking: Booking, disputes: List<Dispute>?, viewModel: BookingViewModel) {
    if (booking.status == BookingStatus.REQUESTED) return
    SectionTitle(stringResource(R.string.problem_title))
    disputes?.forEach { DisputeSummary(it) }
    if (disputes == null || disputes.all { it.isResolved }) {
        SecondaryButton(
            stringResource(R.string.report_problem),
            { viewModel.open(BookingDialog.DISPUTE) },
        )
    }
}

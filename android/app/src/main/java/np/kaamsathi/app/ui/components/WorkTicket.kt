package np.kaamsathi.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import java.time.Instant
import np.kaamsathi.app.domain.format.KathmanduTime
import np.kaamsathi.app.domain.format.formatPaisa
import np.kaamsathi.app.domain.model.ApplicationStatus
import np.kaamsathi.app.domain.model.BookingStatus
import np.kaamsathi.app.domain.model.ShiftApplication
import np.kaamsathi.app.ui.theme.LocalTicketColors
import np.kaamsathi.app.ui.theme.TicketShape

/** What the ticket says about the work at a glance. The status words always go with it. */
enum class TicketTone { UPCOMING, ACTIVE, DONE, CANCELLED }

fun BookingStatus.tone(): TicketTone = when (this) {
    BookingStatus.REQUESTED, BookingStatus.ASSIGNED, BookingStatus.ACCEPTED -> TicketTone.UPCOMING
    BookingStatus.IN_PROGRESS -> TicketTone.ACTIVE
    BookingStatus.COMPLETED, BookingStatus.UNKNOWN -> TicketTone.DONE
    BookingStatus.CANCELLED -> TicketTone.CANCELLED
}

fun ShiftApplication.tone(): TicketTone = when (status) {
    ApplicationStatus.APPLIED -> TicketTone.UPCOMING
    ApplicationStatus.APPROVED -> when {
        checkedOutAt != null -> TicketTone.DONE
        checkedInAt != null -> TicketTone.ACTIVE
        else -> TicketTone.UPCOMING
    }
    ApplicationStatus.COMPLETED, ApplicationStatus.UNKNOWN -> TicketTone.DONE
    ApplicationStatus.REJECTED, ApplicationStatus.WITHDRAWN, ApplicationStatus.NO_SHOW,
    ApplicationStatus.CANCELLED -> TicketTone.CANCELLED
}

/**
 * The work ticket: a stub with the date and start time, a perforation, then the details. One
 * element for TalkBack, which reads the full date instead of the three pieces on the stub.
 */
@Composable
fun WorkTicket(
    startsAt: Instant,
    title: String,
    place: String,
    status: String,
    tone: TicketTone,
    modifier: Modifier = Modifier,
    amount: String? = null,
    onClick: (() -> Unit)? = null,
) {
    val border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
    val content = @Composable {
        Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min)) {
            TicketStub(startsAt, tone)
            Perforation()
            TicketBody(title, place, status, tone, amount, Modifier.weight(1f))
        }
    }
    if (onClick == null) {
        Surface(modifier.fillMaxWidth(), shape = TicketShape, border = border, content = content)
    } else {
        Surface(
            onClick = onClick,
            modifier = modifier.fillMaxWidth(),
            shape = TicketShape,
            border = border,
            content = content,
        )
    }
}

@Composable
private fun TicketStub(startsAt: Instant, tone: TicketTone) {
    val tokens = LocalTicketColors.current
    val (stub, ink) = when (tone) {
        TicketTone.UPCOMING -> tokens.upcomingStub to tokens.onUpcomingStub
        TicketTone.ACTIVE -> tokens.info to tokens.onInfo
        TicketTone.DONE, TicketTone.CANCELLED ->
            MaterialTheme.colorScheme.outlineVariant to MaterialTheme.colorScheme.onSurface
    }
    val spokenDate = KathmanduTime.dateTime(startsAt)
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
        modifier = Modifier
            .fillMaxHeight()
            .widthIn(min = 80.dp)
            .background(stub)
            .padding(horizontal = 12.dp, vertical = 12.dp)
            .clearAndSetSemantics { contentDescription = spokenDate },
    ) {
        Text(KathmanduTime.weekday(startsAt), color = ink, style = MaterialTheme.typography.labelLarge)
        Text(
            KathmanduTime.dayOfMonth(startsAt),
            color = ink,
            style = MaterialTheme.typography.headlineMedium,
        )
        Text(KathmanduTime.month(startsAt), color = ink, style = MaterialTheme.typography.labelLarge)
        Text(KathmanduTime.time(startsAt), color = ink, style = MaterialTheme.typography.titleMedium)
    }
}

@Composable
private fun Perforation() {
    val color = MaterialTheme.colorScheme.outline
    Canvas(Modifier.fillMaxHeight().width(2.dp)) {
        val dash = 4.dp.toPx()
        drawLine(
            color = color,
            start = Offset(size.width / 2, 0f),
            end = Offset(size.width / 2, size.height),
            strokeWidth = 1.dp.toPx(),
            pathEffect = PathEffect.dashPathEffect(floatArrayOf(dash, dash)),
        )
    }
}

@Composable
private fun TicketBody(
    title: String,
    place: String,
    status: String,
    tone: TicketTone,
    amount: String?,
    modifier: Modifier,
) {
    Column(modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(title, style = MaterialTheme.typography.titleMedium)
        Text(
            place,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        if (amount != null) Text(amount, style = MaterialTheme.typography.titleMedium)
        StatusText(status, tone.textColor())
    }
}

@Composable
fun StatusText(text: String, color: Color, modifier: Modifier = Modifier) {
    Text(
        text,
        modifier = modifier,
        style = MaterialTheme.typography.labelLarge,
        fontWeight = FontWeight.SemiBold,
        color = color,
    )
}

@Composable
private fun TicketTone.textColor(): Color = when (this) {
    TicketTone.UPCOMING -> MaterialTheme.colorScheme.primary
    TicketTone.ACTIVE -> LocalTicketColors.current.info
    TicketTone.DONE -> MaterialTheme.colorScheme.onSurfaceVariant
    TicketTone.CANCELLED -> MaterialTheme.colorScheme.error
}

/** Null amounts are hidden from this viewer by the server. */
fun Long?.asMoney(): String? = this?.let(::formatPaisa)

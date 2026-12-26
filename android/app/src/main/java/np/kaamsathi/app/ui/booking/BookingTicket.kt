package np.kaamsathi.app.ui.booking

import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import np.kaamsathi.app.domain.model.Booking
import np.kaamsathi.app.ui.common.label
import np.kaamsathi.app.ui.components.WorkTicket
import np.kaamsathi.app.ui.components.asMoney
import np.kaamsathi.app.ui.components.tone

/** A booking as a ticket. Students see what they earn, customers what they pay. */
@Composable
fun BookingTicket(booking: Booking, asStudent: Boolean, onClick: (() -> Unit)? = null) {
    WorkTicket(
        startsAt = booking.startsAt,
        title = booking.serviceName,
        place = booking.zoneName,
        status = stringResource(booking.status.label(asStudent)),
        tone = booking.status.tone(),
        amount = (if (asStudent) booking.payoutPaisa else booking.pricePaisa).asMoney(),
        onClick = onClick,
    )
}

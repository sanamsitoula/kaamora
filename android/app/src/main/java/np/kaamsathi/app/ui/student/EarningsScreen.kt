package np.kaamsathi.app.ui.student

import androidx.annotation.StringRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import np.kaamsathi.app.R
import np.kaamsathi.app.domain.format.KathmanduTime
import np.kaamsathi.app.domain.format.formatPaisa
import np.kaamsathi.app.domain.model.Payout
import np.kaamsathi.app.domain.model.PayoutStatus
import np.kaamsathi.app.domain.repository.ShiftRepository
import np.kaamsathi.app.ui.common.PagedLoader
import np.kaamsathi.app.ui.common.appViewModel
import np.kaamsathi.app.ui.components.NotificationsAction
import np.kaamsathi.app.ui.components.PagedList
import np.kaamsathi.app.ui.components.Screen
import np.kaamsathi.app.ui.components.StatusText
import np.kaamsathi.app.ui.theme.TicketShape

class EarningsViewModel(shifts: ShiftRepository) : ViewModel() {
    val list = PagedLoader(viewModelScope, Payout::id, shifts::payouts)
}

/** One row per finished job. No total: the API gives none, and the app does not work out money. */
@Composable
fun EarningsScreen(onNotifications: () -> Unit) {
    val viewModel = appViewModel { app, _ -> EarningsViewModel(app.shifts) }
    val state by viewModel.list.state.collectAsStateWithLifecycle()
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { viewModel.list.refresh() }

    Screen(
        stringResource(R.string.earnings_title),
        actions = { NotificationsAction(onNotifications) },
    ) { modifier ->
        PagedList(
            state = state,
            key = Payout::id,
            emptyTitle = stringResource(R.string.earnings_empty),
            emptyBody = stringResource(R.string.earnings_empty_body),
            onRefresh = { viewModel.list.refresh(byUser = true) },
            onLoadMore = viewModel.list::loadMore,
            modifier = modifier,
        ) { PayoutRow(it) }
    }
}

@Composable
private fun PayoutRow(payout: Payout) {
    val colors = MaterialTheme.colorScheme
    Surface(
        Modifier.fillMaxWidth().semantics(mergeDescendants = true) {},
        shape = TicketShape,
        border = BorderStroke(1.dp, colors.outlineVariant),
    ) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(payout.title, style = MaterialTheme.typography.titleMedium)
            Text(formatPaisa(payout.amountPaisa), style = MaterialTheme.typography.headlineSmall)
            when (payout.status) {
                PayoutStatus.PAID -> PaidDetails(payout)
                PayoutStatus.PENDING ->
                    StatusText(stringResource(R.string.payout_pending), colors.onSurfaceVariant)
                PayoutStatus.VOID -> StatusText(stringResource(R.string.payout_void), colors.error)
                PayoutStatus.UNKNOWN ->
                    StatusText(stringResource(R.string.status_unknown), colors.onSurfaceVariant)
            }
        }
    }
}

@Composable
private fun PaidDetails(payout: Payout) {
    val paid = payout.paidAt?.let { stringResource(R.string.payout_paid_on, KathmanduTime.dateTime(it)) }
    StatusText(paid ?: stringResource(R.string.payout_paid), MaterialTheme.colorScheme.primary)
    val method = payout.method?.let(::methodLabel) ?: return
    Text(
        listOf(stringResource(method), payout.reference).filter(String::isNotBlank)
            .joinToString(", "),
        color = MaterialTheme.colorScheme.onSurfaceVariant,
    )
}

@StringRes
private fun methodLabel(method: String): Int? = when (method) {
    "cash" -> R.string.method_cash
    "bank" -> R.string.method_bank
    "esewa" -> R.string.method_esewa
    "khalti" -> R.string.method_khalti
    else -> null
}

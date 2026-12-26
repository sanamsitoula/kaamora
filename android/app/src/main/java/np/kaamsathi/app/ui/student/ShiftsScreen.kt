package np.kaamsathi.app.ui.student

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.rememberScrollState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import np.kaamsathi.app.R
import np.kaamsathi.app.domain.format.formatPaisa
import np.kaamsathi.app.domain.model.Dispute
import np.kaamsathi.app.domain.model.Shift
import np.kaamsathi.app.domain.model.ShiftApplication
import np.kaamsathi.app.domain.model.Zone
import np.kaamsathi.app.ui.booking.DisputeDialog
import np.kaamsathi.app.ui.booking.DisputeSummary
import np.kaamsathi.app.ui.common.appViewModel
import np.kaamsathi.app.ui.common.label
import np.kaamsathi.app.ui.components.Choice
import np.kaamsathi.app.ui.components.ConfirmDialog
import np.kaamsathi.app.ui.components.ErrorBanner
import np.kaamsathi.app.ui.components.NotificationsAction
import np.kaamsathi.app.ui.components.PagedList
import np.kaamsathi.app.ui.components.Screen
import np.kaamsathi.app.ui.components.SecondaryButton
import np.kaamsathi.app.ui.components.SectionTabs
import np.kaamsathi.app.ui.components.TicketTone
import np.kaamsathi.app.ui.components.WorkTicket
import np.kaamsathi.app.ui.components.tone

@Composable
fun ShiftsScreen(onOpen: (shiftId: Int) -> Unit, onNotifications: () -> Unit) {
    val viewModel = appViewModel { app, saved ->
        ShiftsViewModel(app.shifts, app.catalog, app.disputes, saved)
     }
    val tab by viewModel.tab.collectAsStateWithLifecycle()
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { viewModel.refresh() }

    Screen(
        stringResource(R.string.shifts_title),
        actions = { NotificationsAction(onNotifications) },
    ) { modifier ->
        Column(modifier) {
            SectionTabs(ShiftTab.entries, tab, { tabLabel(it) }, viewModel::select)
            when (tab) {
                ShiftTab.FIND -> OpenShifts(viewModel, onOpen)
                ShiftTab.MINE -> Applications(viewModel)
            }
        }
    }
}

@Composable
private fun tabLabel(tab: ShiftTab): String =
    stringResource(if (tab == ShiftTab.FIND) R.string.shifts_find else R.string.shifts_mine)

@Composable
private fun OpenShifts(viewModel: ShiftsViewModel, onOpen: (Int) -> Unit) {
    val state by viewModel.open.state.collectAsStateWithLifecycle()
    val zones by viewModel.zones.collectAsStateWithLifecycle()
    val zoneId by viewModel.zoneId.collectAsStateWithLifecycle()
    PagedList(
        state = state,
        key = Shift::id,
        emptyTitle = stringResource(R.string.shifts_empty),
        emptyBody = stringResource(R.string.shifts_empty_body),
        onRefresh = { viewModel.open.refresh(byUser = true) },
        onLoadMore = viewModel.open::loadMore,
        header = {
            if (zones.isNotEmpty()) {
                item(key = "zones") { ZoneFilter(zones, zoneId, viewModel::filter) }
            }
        },
    ) { shift ->
        WorkTicket(
            startsAt = shift.startsAt,
            title = shift.jobTitle,
            place = listOf(shift.businessName, shift.zoneName).filter(String::isNotBlank)
                .joinToString(", "),
            status = stringResource(R.string.places_filled, shift.approvedCount, shift.headcount),
            tone = TicketTone.UPCOMING,
            amount = stringResource(R.string.per_hour, formatPaisa(shift.hourlyPayPaisa)),
            onClick = { onOpen(shift.id) },
        )
    }
}

@Composable
private fun ZoneFilter(zones: List<Zone>, selected: Int?, onSelect: (Int?) -> Unit) {
    Row(
        Modifier.horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Choice(stringResource(R.string.all_areas), selected == null) { onSelect(null) }
        zones.forEach { zone -> Choice(zone.name, selected == zone.id) { onSelect(zone.id) } }
    }
}

@Composable
private fun Applications(viewModel: ShiftsViewModel) {
    val state by viewModel.mine.state.collectAsStateWithLifecycle()
    val work by viewModel.work.collectAsStateWithLifecycle()
    val reported by viewModel.reported.collectAsStateWithLifecycle()
    PagedList(
        state = state,
        key = ShiftApplication::id,
        emptyTitle = stringResource(R.string.applications_empty),
        emptyBody = stringResource(R.string.applications_empty_body),
        onRefresh = { viewModel.mine.refresh(byUser = true) },
        onLoadMore = viewModel.mine::loadMore,
    ) { application ->
        ApplicationRow(
            application,
            work?.takeIf { it.applicationId == application.id },
            reported[application.shift.id].orEmpty(),
        ) { viewModel.start(application, it) }
    }
    work?.takeIf { it.confirming }?.let { ApplicationDialog(it, viewModel) }
}

@Composable
private fun ApplicationRow(
    application: ShiftApplication,
    work: ApplicationWork?,
    disputes: List<Dispute>,
    onAction: (ApplicationAction) -> Unit,
) {
    val shift = application.shift
    val busy = work?.progress?.busy == true
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        WorkTicket(
            startsAt = shift.startsAt,
            title = shift.jobTitle,
            place = listOfNotNull(shift.address, shift.zoneName).joinToString(", "),
            status = stringResource(application.label()),
            tone = application.tone(),
            amount = stringResource(R.string.per_hour, formatPaisa(shift.hourlyPayPaisa)),
        )
        disputes.forEach { DisputeSummary(it) }
        if (work != null && !work.confirming) work.progress.error?.let { ErrorBanner(it) }
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            if (application.canCheckIn) {
                SecondaryButton(
                    stringResource(R.string.check_in),
                    { onAction(ApplicationAction.CHECK_IN) },
                    busy = busy,
                )
            }
            if (application.canCheckOut) {
                SecondaryButton(
                    stringResource(R.string.check_out),
                    { onAction(ApplicationAction.CHECK_OUT) },
                    enabled = !busy,
                )
            }
            if (application.canWithdraw) {
                SecondaryButton(
                    stringResource(R.string.withdraw),
                    { onAction(ApplicationAction.WITHDRAW) },
                    enabled = !busy,
                    danger = true,
                )
            }
            if (application.canDispute && disputes.all { it.isResolved }) {
                SecondaryButton(
                    stringResource(R.string.report_problem),
                    { onAction(ApplicationAction.DISPUTE) },
                    enabled = !busy,
                )
            }
        }
    }
}

@Composable
private fun ApplicationDialog(work: ApplicationWork, viewModel: ShiftsViewModel) {
    if (work.action == ApplicationAction.DISPUTE) {
        return DisputeDialog(work.progress, viewModel::confirm, viewModel::dismiss)
    }
    val withdrawing = work.action == ApplicationAction.WITHDRAW
    ConfirmDialog(
        title = stringResource(if (withdrawing) R.string.withdraw_title else R.string.check_out_title),
        body = stringResource(if (withdrawing) R.string.withdraw_body else R.string.check_out_body),
        confirm = stringResource(if (withdrawing) R.string.withdraw else R.string.check_out),
        action = work.progress,
        onConfirm = { viewModel.confirm() },
        onDismiss = viewModel::dismiss,
        danger = withdrawing,
    )
}

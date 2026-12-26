package np.kaamsathi.app.ui.student

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import np.kaamsathi.app.R
import np.kaamsathi.app.domain.format.KathmanduTime
import np.kaamsathi.app.domain.format.formatPaisa
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.domain.model.Shift
import np.kaamsathi.app.domain.repository.ShiftRepository
import np.kaamsathi.app.ui.common.ActionState
import np.kaamsathi.app.ui.common.Loader
import np.kaamsathi.app.ui.common.appViewModel
import np.kaamsathi.app.ui.components.ErrorBanner
import np.kaamsathi.app.ui.components.LabelledValue
import np.kaamsathi.app.ui.components.LoadContent
import np.kaamsathi.app.ui.components.Note
import np.kaamsathi.app.ui.components.PrimaryButton
import np.kaamsathi.app.ui.components.Screen
import np.kaamsathi.app.ui.components.SectionTitle
import np.kaamsathi.app.ui.components.TicketTone
import np.kaamsathi.app.ui.components.WorkTicket

data class ApplyState(val action: ActionState = ActionState(), val applied: Boolean = false)

class ShiftViewModel(private val id: Int, private val shifts: ShiftRepository) : ViewModel() {
    val shift = Loader(viewModelScope) { shifts.shift(id) }
    private val _application = MutableStateFlow(ApplyState())
    val application: StateFlow<ApplyState> = _application.asStateFlow()

    fun apply() {
        if (_application.value.action.busy) return
        _application.value = ApplyState(ActionState(busy = true))
        viewModelScope.launch {
            when (val result = shifts.apply(id)) {
                is Outcome.Success -> _application.value = ApplyState(applied = true)
                is Outcome.Failure -> {
                    _application.value = ApplyState(ActionState(error = result.error))
                    if (result.error.meansStaleData) shift.reload()
                }
            }
        }
    }
}

@Composable
fun ShiftScreen(shiftId: Int, onBack: () -> Unit) {
    val viewModel = appViewModel { app, _ -> ShiftViewModel(shiftId, app.shifts) }
    val state by viewModel.shift.state.collectAsStateWithLifecycle()
    val application by viewModel.application.collectAsStateWithLifecycle()
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { viewModel.shift.refresh() }

    Screen(stringResource(R.string.shift_title), onBack) { modifier ->
        LoadContent(state, viewModel.shift::refresh, modifier) { shift ->
            ShiftDetails(shift)
            application.action.error?.let { ErrorBanner(it) }
            if (application.applied) {
                Note(stringResource(R.string.applied_note))
            } else {
                PrimaryButton(
                    stringResource(R.string.apply_for_shift),
                    viewModel::apply,
                    busy = application.action.busy,
                    enabled = shift.isOpen,
                )
            }
        }
    }
}

@Composable
private fun ShiftDetails(shift: Shift) {
    WorkTicket(
        startsAt = shift.startsAt,
        title = shift.jobTitle,
        place = shift.zoneName,
        status = stringResource(R.string.places_filled, shift.approvedCount, shift.headcount),
        tone = TicketTone.UPCOMING,
        amount = stringResource(R.string.per_hour, formatPaisa(shift.hourlyPayPaisa)),
    )
    SectionTitle(stringResource(R.string.details))
    if (shift.description.isNotBlank()) Text(shift.description)
    if (shift.businessName.isNotBlank()) {
        LabelledValue(stringResource(R.string.business), shift.businessName)
    }
    LabelledValue(
        stringResource(R.string.when_title),
        KathmanduTime.range(shift.startsAt, shift.endsAt),
    )
    val address = shift.address
    if (address != null) {
        LabelledValue(stringResource(R.string.address), "$address, ${shift.zoneName}")
    } else {
        LabelledValue(stringResource(R.string.area), shift.zoneName)
        Note(stringResource(R.string.address_after_approval))
    }
    if (shift.isHomeVisit) Note(stringResource(R.string.home_visit_note))
}

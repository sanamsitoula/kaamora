package np.kaamsathi.app.ui.student

import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import java.time.LocalTime
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import np.kaamsathi.app.R
import np.kaamsathi.app.domain.format.KathmanduTime
import np.kaamsathi.app.domain.model.AvailabilitySlot
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.domain.repository.ProfileRepository
import np.kaamsathi.app.ui.common.ActionState
import np.kaamsathi.app.ui.common.Loader
import np.kaamsathi.app.ui.common.appViewModel
import np.kaamsathi.app.ui.components.DropdownField
import np.kaamsathi.app.ui.components.EmptyState
import np.kaamsathi.app.ui.components.FormErrorBanner
import np.kaamsathi.app.ui.components.LoadContent
import np.kaamsathi.app.ui.components.PickerField
import np.kaamsathi.app.ui.components.PrimaryButton
import np.kaamsathi.app.ui.components.Screen
import np.kaamsathi.app.ui.components.SectionTitle
import np.kaamsathi.app.ui.components.TimeDialog

private const val DAYS_IN_WEEK = 7
private val DefaultStart = LocalTime.of(10, 0)
private val DefaultEnd = LocalTime.of(17, 0)

class AvailabilityViewModel(private val profiles: ProfileRepository) : ViewModel() {
    val slots = Loader(viewModelScope, profiles::availability)
    private val _action = MutableStateFlow(ActionState())
    val action: StateFlow<ActionState> = _action.asStateFlow()

    init {
        slots.refresh()
    }

    fun add(weekday: Int, start: LocalTime, end: LocalTime) =
        act { profiles.addAvailability(weekday, start, end) }

    fun delete(slot: AvailabilitySlot) = act { profiles.deleteAvailability(slot.id) }

    /** Fetches the list after each change, because the server keeps the order. */
    private fun act(call: suspend () -> Outcome<*>) {
        if (_action.value.busy) return
        _action.value = ActionState(busy = true)
        viewModelScope.launch {
            val error = (call() as? Outcome.Failure)?.error
            if (error == null || error.meansStaleData) slots.reload()
            _action.value = ActionState(error = error)
        }
    }
}

@Composable
fun AvailabilityScreen(onBack: () -> Unit) {
    val viewModel = appViewModel { app, _ -> AvailabilityViewModel(app.profiles) }
    val state by viewModel.slots.state.collectAsStateWithLifecycle()
    val action by viewModel.action.collectAsStateWithLifecycle()

    Screen(stringResource(R.string.availability_title), onBack) { modifier ->
        LoadContent(state, viewModel.slots::refresh, modifier) { slots ->
            Text(
                stringResource(R.string.availability_body),
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            if (slots.isEmpty()) {
                EmptyState(
                    stringResource(R.string.availability_empty),
                    stringResource(R.string.availability_empty_body),
                )
            }
            slots.groupBy(AvailabilitySlot::weekday).forEach { (weekday, daySlots) ->
                SectionTitle(KathmanduTime.weekdayName(weekday))
                daySlots.forEach { SlotRow(it, action.busy) { viewModel.delete(it) } }
            }
            NewSlot(action, viewModel::add)
        }
    }
}

@Composable
private fun SlotRow(slot: AvailabilitySlot, busy: Boolean, onDelete: () -> Unit) {
    val times = stringResource(
        R.string.time_range,
        KathmanduTime.time(slot.start),
        KathmanduTime.time(slot.end),
    )
    val day = KathmanduTime.weekdayName(slot.weekday)
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Text(times, Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge)
        IconButton(onDelete, enabled = !busy) {
            Icon(Icons.Filled.Delete, stringResource(R.string.delete_slot, day, times))
        }
    }
}

@Composable
private fun NewSlot(action: ActionState, onAdd: (Int, LocalTime, LocalTime) -> Unit) {
    var weekday by rememberSaveable { mutableIntStateOf(0) }
    var start by rememberSaveable { mutableStateOf(DefaultStart) }
    var end by rememberSaveable { mutableStateOf(DefaultEnd) }
    SectionTitle(stringResource(R.string.add_time))
    DropdownField(
        label = stringResource(R.string.day),
        options = (0 until DAYS_IN_WEEK).toList(),
        selected = weekday,
        text = { KathmanduTime.weekdayName(it) },
        onSelect = { weekday = it },
        error = action.error?.field("weekday"),
    )
    TimeField(stringResource(R.string.from), start, action.error?.field("start_time")) { start = it }
    TimeField(stringResource(R.string.until), end, action.error?.field("end_time")) { end = it }
    FormErrorBanner(action.error, "weekday", "start_time", "end_time")
    PrimaryButton(
        stringResource(R.string.add_this_time),
        { onAdd(weekday, start, end) },
        busy = action.busy,
    )
}

@Composable
private fun TimeField(label: String, value: LocalTime, error: String?, onPick: (LocalTime) -> Unit) {
    var open by rememberSaveable { mutableStateOf(false) }
    PickerField(label, KathmanduTime.time(value), "", { open = true }, error = error)
    if (open) {
        TimeDialog(
            title = label,
            initial = value,
            onPick = {
                onPick(it)
                open = false
            },
            onDismiss = { open = false },
        )
    }
}

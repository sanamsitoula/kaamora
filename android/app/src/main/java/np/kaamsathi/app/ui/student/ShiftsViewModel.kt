package np.kaamsathi.app.ui.student

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import np.kaamsathi.app.domain.model.Dispute
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.domain.model.Shift
import np.kaamsathi.app.domain.model.ShiftApplication
import np.kaamsathi.app.domain.model.Zone
import np.kaamsathi.app.domain.repository.CatalogRepository
import np.kaamsathi.app.domain.repository.DisputeRepository
import np.kaamsathi.app.domain.repository.ShiftRepository
import np.kaamsathi.app.ui.common.ActionState
import np.kaamsathi.app.ui.common.PagedLoader

enum class ShiftTab { FIND, MINE }

enum class ApplicationAction { WITHDRAW, CHECK_IN, CHECK_OUT, DISPUTE }

/** What is being done to one application. [confirming] is true while a dialog asks first. */
data class ApplicationWork(
    val applicationId: Int,
    val shiftId: Int,
    val action: ApplicationAction,
    val confirming: Boolean,
    val progress: ActionState = ActionState(),
)

class ShiftsViewModel(
    private val shifts: ShiftRepository,
    private val catalog: CatalogRepository,
    private val disputes: DisputeRepository,
    private val saved: SavedStateHandle,
) : ViewModel() {
    val tab: StateFlow<ShiftTab> = saved.getStateFlow(TAB, ShiftTab.FIND)
    val zoneId: StateFlow<Int?> = saved.getStateFlow<Int?>(ZONE, null)

    /** The area filter only. While it is empty the list still works, unfiltered. */
    private val _zones = MutableStateFlow<List<Zone>>(emptyList())
    val zones: StateFlow<List<Zone>> = _zones.asStateFlow()

    val open = PagedLoader(viewModelScope, Shift::id) { shifts.shifts(it, zoneId.value) }
    val mine = PagedLoader(viewModelScope, ShiftApplication::id, shifts::applications)

    /** Reported problems by shift. The server still refuses a second open one if this is missing. */
    private val _reported = MutableStateFlow<Map<Int?, List<Dispute>>>(emptyMap())
    val reported: StateFlow<Map<Int?, List<Dispute>>> = _reported.asStateFlow()

    private var disputesJob: Job? = null

    private val _work = MutableStateFlow<ApplicationWork?>(null)
    val work: StateFlow<ApplicationWork?> = _work.asStateFlow()

    fun refresh() {
        if (tab.value == ShiftTab.FIND) {
            open.refresh()
        } else {
            mine.refresh()
            loadDisputes()
        }
        if (_zones.value.isEmpty()) loadZones()
    }

    /** Only the newest request counts: an older one may have missed a new report. */
    private fun loadDisputes(): Job {
        disputesJob?.cancel()
        return viewModelScope.launch {
            val result = disputes.disputes()
            if (result is Outcome.Success) _reported.value = result.value.groupBy(Dispute::shiftId)
        }.also { disputesJob = it }
    }

    private fun loadZones() {
        viewModelScope.launch {
            val result = catalog.zones()
            if (result is Outcome.Success) _zones.value = result.value
        }
    }

    fun select(tab: ShiftTab) {
        saved[TAB] = tab
        refresh()
    }

    fun filter(zoneId: Int?) {
        saved[ZONE] = zoneId
        open.reset()
    }

    /** Checking in starts at once. The others ask for a confirmation or a reason first. */
    fun start(application: ShiftApplication, action: ApplicationAction) {
        if (_work.value?.progress?.busy == true) return
        val asksFirst = action != ApplicationAction.CHECK_IN
        _work.value = ApplicationWork(application.id, application.shift.id, action, asksFirst)
        if (!asksFirst) confirm()
    }

    fun dismiss() {
        _work.value = null
    }

    /** [reason] is only used, and then required, to report a problem. */
    fun confirm(reason: String = "") {
        val work = _work.value ?: return
        if (work.progress.busy) return
        _work.value = work.copy(progress = ActionState(busy = true))
        viewModelScope.launch {
            val result: Outcome<Any> = when (work.action) {
                ApplicationAction.WITHDRAW -> shifts.withdraw(work.applicationId)
                ApplicationAction.CHECK_IN -> shifts.checkIn(work.applicationId)
                ApplicationAction.CHECK_OUT -> shifts.checkOut(work.applicationId)
                ApplicationAction.DISPUTE -> disputes.disputeShift(work.shiftId, reason)
            }
            when (result) {
                is Outcome.Failure -> {
                    _work.update { it?.copy(progress = ActionState(error = result.error)) }
                    if (result.error.meansStaleData) refresh()
                }
                is Outcome.Success -> {
                    (result.value as? ShiftApplication)?.let(mine::replace)
                    if (work.action == ApplicationAction.DISPUTE) loadDisputes().join()
                    _work.value = null
                }
            }
        }
    }

    private companion object {
        const val TAB = "tab"
        const val ZONE = "zone"
    }
}

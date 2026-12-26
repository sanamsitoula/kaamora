package np.kaamsathi.app.ui.booking

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import np.kaamsathi.app.domain.model.Booking
import np.kaamsathi.app.domain.model.Dispute
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.domain.model.map
import np.kaamsathi.app.domain.repository.BookingRepository
import np.kaamsathi.app.domain.repository.DisputeRepository
import np.kaamsathi.app.ui.common.ActionState
import np.kaamsathi.app.ui.common.Loader

enum class BookingDialog { CANCEL, DECLINE, CHECK_OUT, RATE, DISPUTE }

/** [disputes] are the viewer's own about this booking, or null if they could not be fetched. */
data class BookingDetail(val booking: Booking, val disputes: List<Dispute>?)

data class BookingActions(
    val dialog: BookingDialog? = null,
    val action: ActionState = ActionState(),
    /** The student declined, so the booking is no longer theirs to see. */
    val declined: Boolean = false,
)

class BookingViewModel(
    private val id: Int,
    private val bookings: BookingRepository,
    private val disputes: DisputeRepository,
) : ViewModel() {
    val detail = Loader(viewModelScope, ::load)
    private val _actions = MutableStateFlow(BookingActions())
    val actions: StateFlow<BookingActions> = _actions.asStateFlow()

    private suspend fun load(): Outcome<BookingDetail> = coroutineScope {
        val reported = async { disputes.disputes() }
        bookings.booking(id).map { booking ->
            val all = (reported.await() as? Outcome.Success)?.value
            BookingDetail(booking, all?.filter { it.bookingId == id })
        }
    }

    fun open(dialog: BookingDialog) {
        if (!_actions.value.action.busy) _actions.value = BookingActions(dialog)
    }

    fun closeDialog() {
        _actions.value = BookingActions()
    }

    fun accept() = act { bookings.accept(id) }
    fun checkIn() = act { bookings.checkIn(id) }
    fun checkOut() = act { bookings.checkOut(id) }
    fun cancel(note: String) = act { bookings.cancel(id, note) }
    fun rate(rating: Int, comment: String) = act { bookings.review(id, rating, comment) }
    fun dispute(reason: String) = act { disputes.disputeBooking(id, reason) }

    fun decline(note: String) = act(onSuccess = { _actions.update { it.copy(declined = true) } }) {
        bookings.decline(id, note)
    }

    private fun act(
        // Not every action returns the booking, so it is fetched again before the dialog closes.
        onSuccess: suspend () -> Unit = {
            detail.reload()
            closeDialog()
        },
        call: suspend () -> Outcome<*>,
    ) {
        if (_actions.value.action.busy) return
        _actions.update { it.copy(action = ActionState(busy = true)) }
        viewModelScope.launch {
            when (val result = call()) {
                is Outcome.Failure -> {
                    _actions.update { it.copy(action = ActionState(error = result.error)) }
                    if (result.error.meansStaleData) detail.reload()
                }
                is Outcome.Success -> onSuccess()
            }
        }
    }
}

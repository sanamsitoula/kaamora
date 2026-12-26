package np.kaamsathi.app.ui.customer

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import java.time.LocalDate
import java.time.LocalTime
import java.util.UUID
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import np.kaamsathi.app.domain.format.KathmanduTime
import np.kaamsathi.app.domain.model.AppError
import np.kaamsathi.app.domain.model.CustomerProfile
import np.kaamsathi.app.domain.model.ErrorKind
import np.kaamsathi.app.domain.model.NewBooking
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.domain.model.Service
import np.kaamsathi.app.domain.model.Zone
import np.kaamsathi.app.domain.repository.BookingRepository
import np.kaamsathi.app.domain.repository.CatalogRepository
import np.kaamsathi.app.domain.repository.ProfileRepository
import np.kaamsathi.app.ui.common.ActionState
import np.kaamsathi.app.ui.common.LoadState
import np.kaamsathi.app.ui.common.Loader
import np.kaamsathi.app.ui.common.valueOrNull

/** What the customer has filled in. Dates and times are ISO text in Kathmandu time. */
@Serializable
data class BookingForm(
    val durationMinutes: Int,
    val zoneId: Int?,
    val address: String,
    val notes: String = "",
    val date: String? = null,
    val time: String? = null,
) {
    val localDate: LocalDate? get() = date?.let(LocalDate::parse)
    val localTime: LocalTime? get() = time?.let(LocalTime::parse)
    val isComplete get() = zoneId != null && address.isNotBlank() && date != null && time != null
}

data class BookingOptions(val service: Service, val zones: List<Zone>)

data class NewBookingState(
    /** Null until the service has loaded. */
    val form: BookingForm? = null,
    val quote: LoadState<Long> = LoadState.Loading,
    val action: ActionState = ActionState(),
    /** Set once the customer has tried to send an unfinished form. */
    val showMissing: Boolean = false,
    val createdId: Int? = null,
)

class NewBookingViewModel(
    private val serviceId: Int,
    private val catalog: CatalogRepository,
    private val profiles: ProfileRepository,
    private val bookings: BookingRepository,
    private val saved: SavedStateHandle,
) : ViewModel() {
    private val _state = MutableStateFlow(NewBookingState())
    val state: StateFlow<NewBookingState> = _state.asStateFlow()
    val options = Loader(viewModelScope, ::loadOptions)
    private var quoteJob: Job? = null

    init {
        options.refresh()
    }

    private suspend fun loadOptions(): Outcome<BookingOptions> = coroutineScope {
        val services = async { catalog.services() }
        val zones = async { catalog.zones() }
        val profile = async { profiles.customer() }
        val service = when (val answer = services.await()) {
            is Outcome.Failure -> return@coroutineScope answer
            is Outcome.Success -> answer.value.firstOrNull { it.id == serviceId }
        } ?: return@coroutineScope Outcome.Failure(AppError(ErrorKind.NOT_FOUND))
        val zoneList = when (val answer = zones.await()) {
            is Outcome.Failure -> return@coroutineScope answer
            is Outcome.Success -> answer.value
        }
        // The profile only fills in defaults, so the form opens without it if it fails.
        startForm(service, zoneList, (profile.await() as? Outcome.Success)?.value)
        Outcome.Success(BookingOptions(service, zoneList))
    }

    private fun startForm(service: Service, zones: List<Zone>, profile: CustomerProfile?) {
        val restored = saved.get<String>(FORM)?.let { Json.decodeFromString<BookingForm>(it) }
        val form = restored ?: BookingForm(
            durationMinutes = service.minDurationMinutes,
            zoneId = profile?.defaultZoneId?.takeIf { id -> zones.any { it.id == id } },
            address = profile?.defaultAddress.orEmpty(),
        )
        _state.update { it.copy(form = form) }
        requestQuote()
    }

    fun onDuration(minutes: Int) {
        edit { it.copy(durationMinutes = minutes) }
        requestQuote()
    }

    fun onZone(zone: Zone) = edit { it.copy(zoneId = zone.id) }
    fun onAddress(address: String) = edit { it.copy(address = address) }
    fun onNotes(notes: String) = edit { it.copy(notes = notes) }
    fun onDate(date: LocalDate) = edit { it.copy(date = date.toString()) }
    fun onTime(time: LocalTime) = edit { it.copy(time = time.toString()) }

    private fun edit(change: (BookingForm) -> BookingForm) {
        val form = _state.value.form ?: return
        if (_state.value.action.busy) return
        val changed = change(form)
        if (changed == form) return
        saved[FORM] = Json.encodeToString(changed)
        _state.update { it.copy(form = changed, action = ActionState()) }
    }

    /** Waits a moment, so that tapping through durations asks for one price, not many. */
    fun requestQuote() {
        val minutes = _state.value.form?.durationMinutes ?: return
        quoteJob?.cancel()
        _state.update { it.copy(quote = LoadState.Loading) }
        quoteJob = viewModelScope.launch {
            delay(QUOTE_DELAY_MS)
            val quote = when (val result = bookings.quote(serviceId, minutes)) {
                is Outcome.Success -> LoadState.Loaded(result.value)
                is Outcome.Failure -> LoadState.Failed(result.error)
            }
            _state.update { it.copy(quote = quote) }
        }
    }

    fun submit() {
        val current = _state.value
        val form = current.form ?: return
        if (current.action.busy || current.quote.valueOrNull == null) return
        val booking = form.toBooking()
        if (booking == null) {
            _state.update { it.copy(showMissing = true) }
            return
        }
        _state.update { it.copy(action = ActionState(busy = true)) }
        viewModelScope.launch {
            when (val result = bookings.create(booking, idempotencyKey())) {
                is Outcome.Failure ->
                    _state.update { it.copy(action = ActionState(error = result.error)) }
                is Outcome.Success -> {
                    saved.remove<String>(KEY)
                    saved.remove<String>(FORM)
                    // Still busy: the form must not be sent again while the next screen opens.
                    _state.update { it.copy(createdId = result.value.id) }
                }
            }
        }
    }

    /**
     * One key for this form until a booking is made, even when the form changes in between: an
     * attempt that timed out may have worked, and the server then refuses the changed form
     * instead of making a second booking.
     */
    private fun idempotencyKey(): String =
        saved[KEY] ?: UUID.randomUUID().toString().also { saved[KEY] = it }

    private fun BookingForm.toBooking(): NewBooking? {
        if (!isComplete) return null
        return NewBooking(
            serviceId = serviceId,
            durationMinutes = durationMinutes,
            zoneId = zoneId ?: return null,
            address = address.trim(),
            notes = notes.trim(),
            startsAt = KathmanduTime.toInstant(localDate ?: return null, localTime ?: return null),
        )
    }

    private companion object {
        const val FORM = "form"
        const val KEY = "idempotency_key"
        const val QUOTE_DELAY_MS = 300L
    }
}

package np.kaamsathi.app.ui.customer

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.LocalTime
import np.kaamsathi.app.R
import np.kaamsathi.app.domain.format.KathmanduTime
import np.kaamsathi.app.domain.format.formatPaisa
import np.kaamsathi.app.domain.model.Service
import np.kaamsathi.app.ui.common.LoadState
import np.kaamsathi.app.ui.common.appViewModel
import np.kaamsathi.app.ui.common.durationText
import np.kaamsathi.app.ui.common.valueOrNull
import np.kaamsathi.app.ui.components.DateDialog
import np.kaamsathi.app.ui.components.DropdownField
import np.kaamsathi.app.ui.components.EmptyState
import np.kaamsathi.app.ui.components.ErrorBanner
import np.kaamsathi.app.ui.components.FormErrorBanner
import np.kaamsathi.app.ui.components.FormField
import np.kaamsathi.app.ui.components.LoadContent
import np.kaamsathi.app.ui.components.PickerField
import np.kaamsathi.app.ui.components.PrimaryButton
import np.kaamsathi.app.ui.components.Screen
import np.kaamsathi.app.ui.components.SecondaryButton
import np.kaamsathi.app.ui.components.SectionTitle
import np.kaamsathi.app.ui.components.TimeDialog

// The server's limits. It checks them again.
private const val DURATION_STEP = 30
private const val MAX_DURATION = 12 * 60
private const val MAX_DAYS_AHEAD = 90L
private const val MAX_ADDRESS = 255
private const val MAX_NOTES = 1000
private val SuggestedTime = LocalTime.of(10, 0)

private enum class Picker { DATE, TIME }

@Composable
fun NewBookingScreen(
    serviceId: Int,
    onBack: () -> Unit,
    onCreated: (bookingId: Int) -> Unit,
    onSeeBookings: () -> Unit,
) {
    val viewModel = appViewModel { app, saved ->
        NewBookingViewModel(serviceId, app.catalog, app.profiles, app.bookings, saved)
    }
    val options by viewModel.options.state.collectAsStateWithLifecycle()
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(state.createdId) { state.createdId?.let(onCreated) }

    val title = options.valueOrNull?.service?.name ?: stringResource(R.string.new_booking)
    Screen(title, onBack) { modifier ->
        LoadContent(options, viewModel.options::refresh, modifier) { loaded ->
            val form = state.form
            if (loaded.zones.isEmpty()) {
                EmptyState(
                    stringResource(R.string.zones_empty),
                    stringResource(R.string.zones_empty_body),
                )
            } else if (form != null) {
                ServiceIntro(loaded.service)
                Duration(form.durationMinutes, loaded.service, state, viewModel)
                WhenFields(form, state, viewModel)
                WhereFields(form, loaded, state, viewModel)
                FormErrorBanner(
                    state.action.error,
                    "duration_minutes",
                    "starts_at",
                    "zone",
                    "address",
                    "notes",
                )
                if (state.action.error?.isAlreadyBooked == true) {
                    SecondaryButton(stringResource(R.string.see_bookings), onSeeBookings)
                }
                PrimaryButton(
                    stringResource(R.string.request_booking),
                    viewModel::submit,
                    busy = state.action.busy,
                    enabled = state.quote is LoadState.Loaded,
                )
            }
        }
    }
}

@Composable
private fun ServiceIntro(service: Service) {
    if (service.description.isNotBlank()) Text(service.description)
    if (service.isHomeVisit) {
        Text(
            stringResource(R.string.home_visit_note),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

@Composable
private fun Duration(
    minutes: Int,
    service: Service,
    state: NewBookingState,
    viewModel: NewBookingViewModel,
) {
    SectionTitle(stringResource(R.string.how_long))
    Row(
        horizontalArrangement = Arrangement.spacedBy(16.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        val less = stringResource(R.string.less_time)
        val more = stringResource(R.string.more_time)
        SecondaryButton(
            "−",
            { viewModel.onDuration(minutes - DURATION_STEP) },
            Modifier.semantics { contentDescription = less },
            enabled = minutes - DURATION_STEP >= service.minDurationMinutes,
        )
        Text(
            durationText(minutes),
            Modifier.semantics { liveRegion = LiveRegionMode.Polite },
            style = MaterialTheme.typography.titleLarge,
        )
        SecondaryButton(
            "+",
            { viewModel.onDuration(minutes + DURATION_STEP) },
            Modifier.semantics { contentDescription = more },
            enabled = minutes + DURATION_STEP <= MAX_DURATION,
        )
    }
    state.action.error?.field("duration_minutes")?.let { ErrorBanner(it) }
    Quote(state.quote, viewModel::requestQuote)
}

@Composable
private fun Quote(quote: LoadState<Long>, onRetry: () -> Unit) {
    val loading = stringResource(R.string.loading_price)
    when (quote) {
        LoadState.Loading ->
            CircularProgressIndicator(Modifier.semantics { contentDescription = loading })
        is LoadState.Failed -> ErrorBanner(quote.error, onRetry = onRetry)
        is LoadState.Loaded -> Text(
            stringResource(R.string.price_total, formatPaisa(quote.value)),
            Modifier.semantics { liveRegion = LiveRegionMode.Polite },
            style = MaterialTheme.typography.headlineSmall,
        )
    }
}

@Composable
private fun WhenFields(form: BookingForm, state: NewBookingState, viewModel: NewBookingViewModel) {
    var open by rememberSaveable { mutableStateOf<Picker?>(null) }
    val required = stringResource(R.string.required_field).takeIf { state.showMissing }
    SectionTitle(stringResource(R.string.when_title))
    PickerField(
        label = stringResource(R.string.date),
        value = form.localDate?.let(KathmanduTime::date),
        placeholder = stringResource(R.string.choose_date),
        onClick = { open = Picker.DATE },
        error = state.action.error?.field("starts_at") ?: required.takeIf { form.date == null },
    )
    PickerField(
        label = stringResource(R.string.start_time_nepal),
        value = form.localTime?.let(KathmanduTime::time),
        placeholder = stringResource(R.string.choose_time),
        onClick = { open = Picker.TIME },
        error = required.takeIf { form.time == null },
    )
    when (open) {
        Picker.DATE -> {
            val today = KathmanduTime.today()
            DateDialog(
                initial = form.localDate,
                range = today..today.plusDays(MAX_DAYS_AHEAD),
                onPick = {
                    viewModel.onDate(it)
                    open = null
                },
                onDismiss = { open = null },
            )
        }
        Picker.TIME -> TimeDialog(
            title = stringResource(R.string.start_time_nepal),
            initial = form.localTime ?: SuggestedTime,
            onPick = {
                viewModel.onTime(it)
                open = null
            },
            onDismiss = { open = null },
        )
        null -> Unit
    }
}

@Composable
private fun WhereFields(
    form: BookingForm,
    options: BookingOptions,
    state: NewBookingState,
    viewModel: NewBookingViewModel,
) {
    val required = stringResource(R.string.required_field).takeIf { state.showMissing }
    val error = state.action.error
    SectionTitle(stringResource(R.string.where_title))
    DropdownField(
        label = stringResource(R.string.area),
        options = options.zones,
        selected = options.zones.firstOrNull { it.id == form.zoneId },
        text = { it.name },
        onSelect = viewModel::onZone,
        error = error?.field("zone") ?: required.takeIf { form.zoneId == null },
    )
    FormField(
        value = form.address,
        onValueChange = viewModel::onAddress,
        label = stringResource(R.string.address),
        maxLength = MAX_ADDRESS,
        error = error?.field("address") ?: required.takeIf { form.address.isBlank() },
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
    )
    FormField(
        value = form.notes,
        onValueChange = viewModel::onNotes,
        label = stringResource(R.string.notes_optional),
        maxLength = MAX_NOTES,
        minLines = 3,
        error = error?.field("notes"),
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
    )
}

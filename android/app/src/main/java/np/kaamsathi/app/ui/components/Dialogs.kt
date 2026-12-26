package np.kaamsathi.app.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SelectableDates
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TimePicker
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.material3.rememberTimePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import java.time.LocalDate
import java.time.LocalTime
import np.kaamsathi.app.R
import np.kaamsathi.app.ui.common.ActionState

private const val MAX_STARS = 5
private const val MILLIS_PER_DAY = 86_400_000L

/** Asks before doing something that is hard to undo. Stays open until the server agrees. */
@Composable
fun ConfirmDialog(
    title: String,
    body: String,
    confirm: String,
    action: ActionState,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
    danger: Boolean = false,
    canConfirm: Boolean = true,
    content: @Composable () -> Unit = {},
) {
    AlertDialog(
        onDismissRequest = { if (!action.busy) onDismiss() },
        title = { Text(title) },
        text = {
            Column(
                Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Text(body)
                content()
                action.error?.let { ErrorBanner(it) }
            }
        },
        confirmButton = {
            TextButton(onConfirm, enabled = canConfirm && !action.busy) {
                val color = when {
                    !canConfirm || action.busy -> MaterialTheme.colorScheme.onSurfaceVariant
                    danger -> MaterialTheme.colorScheme.error
                    else -> MaterialTheme.colorScheme.primary
                }
                Text(if (action.busy) stringResource(R.string.working) else confirm, color = color)
            }
        },
        dismissButton = {
            TextButton(onDismiss, enabled = !action.busy) { Text(stringResource(R.string.go_back)) }
        },
    )
}

/** A confirmation with a text box. The text survives rotation. */
@Composable
fun NoteDialog(
    title: String,
    body: String,
    label: String,
    confirm: String,
    maxLength: Int,
    action: ActionState,
    onConfirm: (String) -> Unit,
    onDismiss: () -> Unit,
    required: Boolean = false,
    danger: Boolean = false,
) {
    var note by rememberSaveable { mutableStateOf("") }
    ConfirmDialog(
        title = title,
        body = body,
        confirm = confirm,
        action = action,
        onConfirm = { onConfirm(note.trim()) },
        onDismiss = onDismiss,
        danger = danger,
        canConfirm = !required || note.isNotBlank(),
    ) {
        FormField(note, { note = it }, label, maxLength = maxLength, minLines = 3)
    }
}

@Composable
fun RatingDialog(
    action: ActionState,
    maxLength: Int,
    onConfirm: (rating: Int, comment: String) -> Unit,
    onDismiss: () -> Unit,
) {
    var rating by rememberSaveable { mutableIntStateOf(0) }
    var comment by rememberSaveable { mutableStateOf("") }
    ConfirmDialog(
        title = stringResource(R.string.rate_title),
        body = stringResource(R.string.rate_body),
        confirm = stringResource(R.string.send_rating),
        action = action,
        onConfirm = { onConfirm(rating, comment.trim()) },
        onDismiss = onDismiss,
        canConfirm = rating > 0,
    ) {
        StarPicker(rating) { rating = it }
        // Says the choice in words too, since the stars differ only by colour.
        if (rating > 0) Text(stringResource(R.string.rating_of_five, rating))
        FormField(
            comment,
            { comment = it },
            stringResource(R.string.comment_optional),
            maxLength = maxLength,
            minLines = 3,
        )
    }
}

@Composable
private fun StarPicker(rating: Int, onPick: (Int) -> Unit) {
    Row(Modifier.selectableGroup()) {
        for (star in 1..MAX_STARS) {
            val label = pluralStringResource(R.plurals.stars, star, star)
            Icon(
                Icons.Filled.Star,
                contentDescription = null,
                tint = if (star <= rating) {
                    MaterialTheme.colorScheme.primary
                } else {
                    MaterialTheme.colorScheme.outlineVariant
                },
                modifier = Modifier
                    .selectable(star == rating, role = Role.RadioButton) { onPick(star) }
                    .semantics { contentDescription = label }
                    .minimumInteractiveComponentSize()
                    .size(32.dp),
            )
        }
    }
}

/** Material's date picker works in UTC days, so dates convert without any time zone. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DateDialog(
    initial: LocalDate?,
    range: ClosedRange<LocalDate>,
    onPick: (LocalDate) -> Unit,
    onDismiss: () -> Unit,
) {
    val state = rememberDatePickerState(
        initialSelectedDateMillis = initial?.let { it.toEpochDay() * MILLIS_PER_DAY },
        yearRange = range.start.year..range.endInclusive.year,
        selectableDates = object : SelectableDates {
            override fun isSelectableDate(utcTimeMillis: Long) = dateOf(utcTimeMillis) in range

            override fun isSelectableYear(year: Int) =
                year in range.start.year..range.endInclusive.year
        },
    )
    DatePickerDialog(
        onDismissRequest = onDismiss,
        confirmButton = {
            TextButton(
                enabled = state.selectedDateMillis != null,
                onClick = { state.selectedDateMillis?.let { onPick(dateOf(it)) } },
            ) { Text(stringResource(R.string.set_date)) }
        },
        dismissButton = { TextButton(onDismiss) { Text(stringResource(R.string.go_back)) } },
    ) { DatePicker(state, Modifier.verticalScroll(rememberScrollState())) }
}

private fun dateOf(utcMillis: Long): LocalDate =
    LocalDate.ofEpochDay(Math.floorDiv(utcMillis, MILLIS_PER_DAY))

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TimeDialog(
    title: String,
    initial: LocalTime,
    onPick: (LocalTime) -> Unit,
    onDismiss: () -> Unit,
) {
    val state = rememberTimePickerState(initial.hour, initial.minute, is24Hour = true)
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = { Column(Modifier.verticalScroll(rememberScrollState())) { TimePicker(state) } },
        confirmButton = {
            TextButton({ onPick(LocalTime.of(state.hour, state.minute)) }) {
                Text(stringResource(R.string.set_time))
            }
        },
        dismissButton = { TextButton(onDismiss) { Text(stringResource(R.string.go_back)) } },
    )
}

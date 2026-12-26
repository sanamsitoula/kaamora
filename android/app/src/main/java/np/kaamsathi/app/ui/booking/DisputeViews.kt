package np.kaamsathi.app.ui.booking

import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import np.kaamsathi.app.R
import np.kaamsathi.app.domain.model.Dispute
import np.kaamsathi.app.ui.common.ActionState
import np.kaamsathi.app.ui.components.LabelledValue
import np.kaamsathi.app.ui.components.NoteDialog

private const val MAX_REASON = 2000

/** What the user reported about a booking or shift, and the answer if there is one. */
@Composable
fun DisputeSummary(dispute: Dispute) {
    val state = if (dispute.isResolved) R.string.dispute_resolved else R.string.dispute_open
    LabelledValue(stringResource(state), dispute.reason)
    if (dispute.resolution.isNotBlank()) {
        LabelledValue(stringResource(R.string.dispute_answer), dispute.resolution)
    }
}

@Composable
fun DisputeDialog(action: ActionState, onSend: (reason: String) -> Unit, onDismiss: () -> Unit) =
    NoteDialog(
        title = stringResource(R.string.report_problem),
        body = stringResource(R.string.dispute_body),
        label = stringResource(R.string.dispute_label),
        confirm = stringResource(R.string.send_report),
        maxLength = MAX_REASON,
        action = action,
        onConfirm = onSend,
        onDismiss = onDismiss,
        required = true,
    )

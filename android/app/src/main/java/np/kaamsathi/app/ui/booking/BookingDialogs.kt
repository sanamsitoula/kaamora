package np.kaamsathi.app.ui.booking

import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import np.kaamsathi.app.R
import np.kaamsathi.app.ui.components.ConfirmDialog
import np.kaamsathi.app.ui.components.NoteDialog
import np.kaamsathi.app.ui.components.RatingDialog

private const val MAX_NOTE = 300
private const val MAX_COMMENT = 1000

@Composable
fun BookingDialogs(state: BookingActions, viewModel: BookingViewModel) {
    when (state.dialog) {
        BookingDialog.CANCEL -> NoteDialog(
            title = stringResource(R.string.cancel_title),
            body = stringResource(R.string.cancel_body),
            label = stringResource(R.string.reason_optional),
            confirm = stringResource(R.string.cancel_booking),
            maxLength = MAX_NOTE,
            action = state.action,
            onConfirm = viewModel::cancel,
            onDismiss = viewModel::closeDialog,
            danger = true,
        )
        BookingDialog.DECLINE -> NoteDialog(
            title = stringResource(R.string.decline_title),
            body = stringResource(R.string.decline_body),
            label = stringResource(R.string.reason_optional),
            confirm = stringResource(R.string.decline_gig),
            maxLength = MAX_NOTE,
            action = state.action,
            onConfirm = viewModel::decline,
            onDismiss = viewModel::closeDialog,
            danger = true,
        )
        BookingDialog.CHECK_OUT -> ConfirmDialog(
            title = stringResource(R.string.check_out_title),
            body = stringResource(R.string.check_out_body),
            confirm = stringResource(R.string.check_out),
            action = state.action,
            onConfirm = viewModel::checkOut,
            onDismiss = viewModel::closeDialog,
        )
        BookingDialog.RATE ->
            RatingDialog(state.action, MAX_COMMENT, viewModel::rate, viewModel::closeDialog)
        BookingDialog.DISPUTE ->
            DisputeDialog(state.action, viewModel::dispute, viewModel::closeDialog)
        null -> Unit
    }
}

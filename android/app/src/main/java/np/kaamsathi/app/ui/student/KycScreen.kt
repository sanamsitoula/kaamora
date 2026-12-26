package np.kaamsathi.app.ui.student

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts.OpenDocument
import androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import np.kaamsathi.app.R
import np.kaamsathi.app.data.files.ReadResult
import np.kaamsathi.app.domain.format.KathmanduTime
import np.kaamsathi.app.domain.model.DocType
import np.kaamsathi.app.domain.model.KycDocument
import np.kaamsathi.app.domain.model.KycStatus
import np.kaamsathi.app.domain.model.VerificationStatus
import np.kaamsathi.app.ui.common.SecureScreen
import np.kaamsathi.app.ui.common.appViewModel
import np.kaamsathi.app.ui.common.label
import np.kaamsathi.app.ui.components.DropdownField
import np.kaamsathi.app.ui.components.ErrorBanner
import np.kaamsathi.app.ui.components.LabelledValue
import np.kaamsathi.app.ui.components.LoadContent
import np.kaamsathi.app.ui.components.Note
import np.kaamsathi.app.ui.components.PrimaryButton
import np.kaamsathi.app.ui.components.Screen
import np.kaamsathi.app.ui.components.SecondaryButton
import np.kaamsathi.app.ui.components.SectionTitle

@Composable
fun KycScreen(onBack: () -> Unit) {
    SecureScreen()
    val viewModel = appViewModel { app, saved -> KycViewModel(app.kyc, app.uploads, saved) }
    val state by viewModel.state.state.collectAsStateWithLifecycle()
    val actions by viewModel.actions.collectAsStateWithLifecycle()
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { viewModel.state.refresh() }

    // Out here, not in the loaded content: a picker's result must find its launcher even when
    // Android has restarted the app and the content is still loading.
    val photoPicker = rememberLauncherForActivityResult(PickVisualMedia()) {
        viewModel.upload(it?.toString())
    }
    val filePicker = rememberLauncherForActivityResult(OpenDocument()) {
        viewModel.upload(it?.toString())
    }
    Screen(stringResource(R.string.verification_title), onBack) { modifier ->
        LoadContent(state, viewModel.state::refresh, modifier) { kyc ->
            StatusSection(kyc.status)
            actions.action.error?.let { ErrorBanner(it) }
            actions.rejected?.let { ErrorBanner(stringResource(it.message())) }
            Documents(kyc.documents, kyc.status.canEdit && !actions.action.busy, viewModel::delete)
            if (kyc.status.canEdit) {
                UploadSection(
                    actions,
                    viewModel,
                    onPhoto = {
                        photoPicker.launch(PickVisualMediaRequest(PickVisualMedia.ImageOnly))
                    },
                    onFile = { filePicker.launch(arrayOf("image/*")) },
                )
                PrimaryButton(
                    stringResource(R.string.send_for_review),
                    viewModel::submit,
                    busy = actions.work == KycWork.SUBMITTING,
                    enabled = !actions.action.busy && kyc.documents.isNotEmpty(),
                )
            }
        }
    }
}

private fun ReadResult.Rejected.message(): Int = when (this) {
    ReadResult.Rejected.TOO_LARGE -> R.string.file_too_large
    ReadResult.Rejected.WRONG_TYPE -> R.string.file_wrong_type
    ReadResult.Rejected.UNREADABLE -> R.string.file_unreadable
}

@Composable
private fun StatusSection(status: KycStatus) {
    LabelledValue(stringResource(R.string.status), stringResource(status.status.label()))
    val explanation = when (status.status) {
        VerificationStatus.UNSUBMITTED -> R.string.kyc_unsubmitted_body
        VerificationStatus.PENDING -> R.string.kyc_pending_body
        VerificationStatus.APPROVED -> R.string.kyc_approved_body
        VerificationStatus.REJECTED -> R.string.kyc_rejected_body
        VerificationStatus.UNKNOWN -> null
    }
    explanation?.let { Text(stringResource(it)) }
    if (status.note.isNotBlank()) {
        Note(stringResource(R.string.reviewer_note, status.note))
    }
    status.submittedAt?.takeIf { !status.canEdit }?.let {
        LabelledValue(stringResource(R.string.sent), KathmanduTime.dateTime(it))
    }
}

@Composable
private fun Documents(
    documents: List<KycDocument>,
    canDelete: Boolean,
    onDelete: (KycDocument) -> Unit,
) {
    SectionTitle(stringResource(R.string.documents))
    if (documents.isEmpty()) Text(stringResource(R.string.documents_empty))
    documents.forEach { document ->
        val name = stringResource(document.type.label())
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            LabelledValue(name, KathmanduTime.dateTime(document.createdAt), Modifier.weight(1f))
            if (canDelete) {
                IconButton({ onDelete(document) }) {
                    Icon(Icons.Filled.Delete, stringResource(R.string.delete_document, name))
                }
            }
        }
    }
}

/** Both pickers hand over one chosen file, so the app needs no storage permission. */
@Composable
private fun UploadSection(
    actions: KycActions,
    viewModel: KycViewModel,
    onPhoto: () -> Unit,
    onFile: () -> Unit,
) {
    val docType by viewModel.docType.collectAsStateWithLifecycle()
    SectionTitle(stringResource(R.string.add_document))
    DropdownField(
        label = stringResource(R.string.document_type),
        options = DocType.forStudents,
        selected = docType,
        text = { stringResource(it.label()) },
        onSelect = viewModel::chooseType,
    )
    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        SecondaryButton(
            stringResource(R.string.choose_photo),
            onPhoto,
            busy = actions.work == KycWork.UPLOADING,
            enabled = !actions.action.busy,
        )
        SecondaryButton(
            stringResource(R.string.choose_file),
            onFile,
            enabled = !actions.action.busy,
        )
    }
    Text(
        stringResource(R.string.upload_limits),
        style = MaterialTheme.typography.bodyMedium,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
    )
}

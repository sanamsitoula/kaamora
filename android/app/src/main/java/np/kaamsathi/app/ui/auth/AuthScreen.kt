package np.kaamsathi.app.ui.auth

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role as SemanticsRole
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import np.kaamsathi.app.R
import np.kaamsathi.app.domain.model.Role
import np.kaamsathi.app.domain.repository.SignOutReason
import np.kaamsathi.app.ui.common.SecureScreen
import np.kaamsathi.app.ui.common.appViewModel
import np.kaamsathi.app.ui.common.rememberLinkOpener
import np.kaamsathi.app.ui.components.FormErrorBanner
import np.kaamsathi.app.ui.components.FormField
import np.kaamsathi.app.ui.components.Note
import np.kaamsathi.app.ui.components.PrimaryButton
import np.kaamsathi.app.ui.components.ScrollingColumn
import np.kaamsathi.app.ui.components.SecondaryButton

private const val MAX_PHONE = 20
private const val MAX_NAME = 120

@Composable
fun AuthScreen(privacyPolicyUrl: String?) {
    SecureScreen()
    val viewModel = appViewModel { app, saved -> AuthViewModel(app.session, saved) }
    val state by viewModel.state.collectAsStateWithLifecycle()
    BackHandler(enabled = state.step != AuthStep.PHONE, onBack = viewModel::changePhone)

    ScrollingColumn(Modifier.safeDrawingPadding()) {
        Text(
            stringResource(R.string.app_name),
            style = MaterialTheme.typography.titleLarge,
            color = MaterialTheme.colorScheme.primary,
        )
        when (state.notice) {
            SignOutReason.EXPIRED -> Note(stringResource(R.string.session_expired))
            SignOutReason.ACCOUNT_DELETED -> Note(stringResource(R.string.account_deleted))
            SignOutReason.NONE -> Unit
        }
        when (state.step) {
            AuthStep.PHONE -> PhoneStep(state, viewModel)
            AuthStep.CODE -> CodeStep(state, viewModel)
            AuthStep.SIGN_UP -> SignUpStep(state, viewModel)
        }
        PrivacyPolicyLink(privacyPolicyUrl)
    }
}

/** Shown only when the server gives an address. */
@Composable
fun PrivacyPolicyLink(url: String?) {
    val openLink = rememberLinkOpener()
    if (url != null) {
        TextButton({ openLink(url) }) { Text(stringResource(R.string.privacy_policy)) }
    }
}

@Composable
private fun StepTitle(title: String, body: String) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(
            title,
            Modifier.semantics { heading() },
            style = MaterialTheme.typography.headlineMedium,
        )
        Text(body, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun PhoneStep(state: AuthState, viewModel: AuthViewModel) {
    StepTitle(stringResource(R.string.sign_in_title), stringResource(R.string.sign_in_body))
    FormField(
        value = state.phone,
        onValueChange = viewModel::onPhone,
        label = stringResource(R.string.phone_label),
        hint = stringResource(R.string.phone_hint),
        maxLength = MAX_PHONE,
        error = state.action.error?.field("phone"),
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
    )
    FormErrorBanner(state.action.error, "phone")
    PrimaryButton(
        stringResource(R.string.send_code),
        viewModel::sendCode,
        busy = state.action.busy,
        enabled = state.canSend,
    )
}

@Composable
private fun CodeStep(state: AuthState, viewModel: AuthViewModel) {
    StepTitle(
        stringResource(R.string.code_title),
        stringResource(R.string.code_body, state.phone.trim()),
    )
    state.debugCode?.let { Note(stringResource(R.string.debug_code, it)) }
    FormField(
        value = state.code,
        onValueChange = viewModel::onCode,
        label = stringResource(R.string.code_label),
        error = state.action.error?.field("code"),
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
    )
    FormErrorBanner(state.action.error, "code")
    PrimaryButton(
        stringResource(R.string.sign_in),
        viewModel::verify,
        busy = state.action.busy,
        enabled = state.canVerify,
    )
    CodeAlternatives(state, viewModel)
}

@Composable
private fun CodeAlternatives(state: AuthState, viewModel: AuthViewModel) {
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        SecondaryButton(
            stringResource(R.string.send_new_code),
            viewModel::sendCode,
            enabled = !state.action.busy,
        )
        SecondaryButton(
            stringResource(R.string.change_phone),
            viewModel::changePhone,
            enabled = !state.action.busy,
        )
    }
}

@Composable
private fun SignUpStep(state: AuthState, viewModel: AuthViewModel) {
    StepTitle(stringResource(R.string.sign_up_title), stringResource(R.string.sign_up_body))
    Column(Modifier.selectableGroup()) {
        RoleOption(R.string.role_customer, R.string.role_customer_body, Role.CUSTOMER, state, viewModel)
        RoleOption(R.string.role_student, R.string.role_student_body, Role.STUDENT, state, viewModel)
    }
    FormField(
        value = state.fullName,
        onValueChange = viewModel::onFullName,
        label = stringResource(R.string.full_name),
        maxLength = MAX_NAME,
        error = state.action.error?.field("full_name"),
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
    )
    FormErrorBanner(state.action.error, "full_name")
    PrimaryButton(
        stringResource(R.string.create_account),
        viewModel::verify,
        busy = state.action.busy,
        enabled = state.canSignUp,
    )
    Text(
        stringResource(R.string.business_hint),
        style = MaterialTheme.typography.bodyMedium,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
    )
    CodeAlternatives(state, viewModel)
}

@Composable
private fun RoleOption(
    title: Int,
    body: Int,
    role: Role,
    state: AuthState,
    viewModel: AuthViewModel,
) {
    Row(
        Modifier
            .fillMaxWidth()
            .heightIn(min = 56.dp)
            .selectable(state.role == role, role = SemanticsRole.RadioButton) {
                viewModel.onRole(role)
            }
            .padding(vertical = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        RadioButton(state.role == role, onClick = null)
        Column {
            Text(stringResource(title), style = MaterialTheme.typography.titleMedium)
            Text(
                stringResource(body),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

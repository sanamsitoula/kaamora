package np.kaamsathi.app.ui.common

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import np.kaamsathi.app.R
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.domain.model.User
import np.kaamsathi.app.domain.repository.SessionRepository
import np.kaamsathi.app.domain.repository.SessionState
import np.kaamsathi.app.ui.auth.PrivacyPolicyLink
import np.kaamsathi.app.ui.components.ConfirmDialog
import np.kaamsathi.app.ui.components.FormField
import np.kaamsathi.app.ui.components.LabelledValue
import np.kaamsathi.app.ui.components.SecondaryButton
import np.kaamsathi.app.ui.components.SectionTitle

private const val MAX_NAME = 120

enum class AccountDialog { EDIT_NAME, SIGN_OUT, DELETE_ACCOUNT }

data class AccountState(
    val dialog: AccountDialog? = null,
    val newName: String = "",
    val action: ActionState = ActionState(),
)

/** The parts of an account that customers and students share. */
class AccountSectionViewModel(private val session: SessionRepository) : ViewModel() {
    private val _state = MutableStateFlow(AccountState())
    val state: StateFlow<AccountState> = _state.asStateFlow()
    val user: StateFlow<User?> = session.state.map(::userOf)
        .stateIn(viewModelScope, SharingStarted.Eagerly, userOf(session.state.value))

    private fun userOf(state: SessionState): User? = (state as? SessionState.SignedIn)?.user

    fun open(dialog: AccountDialog) {
        _state.value = AccountState(dialog, newName = user.value?.fullName.orEmpty())
    }

    fun onNewName(name: String) {
        _state.value = _state.value.copy(newName = name)
    }

    fun close() {
        _state.value = AccountState()
    }

    fun saveName() = act { session.updateName(_state.value.newName.trim()) }

    /** Works offline too: the phone forgets the session whether or not the server hears of it. */
    fun signOut() = act {
        session.signOut()
        Outcome.Success(Unit)
    }

    fun deleteAccount() = act { session.deleteAccount() }

    private fun act(block: suspend () -> Outcome<*>) {
        if (_state.value.action.busy) return
        _state.value = _state.value.copy(action = ActionState(busy = true))
        viewModelScope.launch {
            when (val result = block()) {
                is Outcome.Success -> close()
                is Outcome.Failure ->
                    _state.value = _state.value.copy(action = ActionState(error = result.error))
            }
        }
    }
}

/**
 * Name and phone, the privacy policy, signing out, and deleting the account. The
 * server refuses a new name once the old one has been sent for verification.
 */
@Composable
fun AccountSection(privacyPolicyUrl: String?, canChangeName: Boolean = true) {
    val viewModel = appViewModel { app, _ -> AccountSectionViewModel(app.session) }
    val state by viewModel.state.collectAsStateWithLifecycle()
    val user by viewModel.user.collectAsStateWithLifecycle()

    SectionTitle(stringResource(R.string.your_details))
    user?.let {
        val name = it.fullName.ifBlank { stringResource(R.string.no_name) }
        LabelledValue(stringResource(R.string.full_name), name)
        LabelledValue(stringResource(R.string.phone_label), it.phone)
    }
    if (canChangeName) {
        SecondaryButton(
            stringResource(R.string.change_name),
            { viewModel.open(AccountDialog.EDIT_NAME) },
        )
    }
    PrivacyPolicyLink(privacyPolicyUrl)
    SecondaryButton(
        stringResource(R.string.sign_out),
        { viewModel.open(AccountDialog.SIGN_OUT) },
        Modifier.fillMaxWidth(),
    )
    SecondaryButton(
        stringResource(R.string.delete_account),
        { viewModel.open(AccountDialog.DELETE_ACCOUNT) },
        Modifier.fillMaxWidth(),
        danger = true,
    )
    AccountDialogs(state, viewModel)
}

@Composable
private fun AccountDialogs(state: AccountState, viewModel: AccountSectionViewModel) {
    when (state.dialog) {
        AccountDialog.EDIT_NAME -> ConfirmDialog(
            title = stringResource(R.string.change_name),
            body = stringResource(R.string.change_name_body),
            confirm = stringResource(R.string.save_name),
            action = state.action,
            onConfirm = viewModel::saveName,
            onDismiss = viewModel::close,
            canConfirm = state.newName.isNotBlank(),
        ) {
            FormField(
                state.newName,
                viewModel::onNewName,
                stringResource(R.string.full_name),
                maxLength = MAX_NAME,
            )
        }
        AccountDialog.SIGN_OUT -> ConfirmDialog(
            title = stringResource(R.string.sign_out_title),
            body = stringResource(R.string.sign_out_body),
            confirm = stringResource(R.string.sign_out),
            action = state.action,
            onConfirm = viewModel::signOut,
            onDismiss = viewModel::close,
        )
        AccountDialog.DELETE_ACCOUNT -> ConfirmDialog(
            title = stringResource(R.string.delete_account_title),
            body = stringResource(R.string.delete_account_body),
            confirm = stringResource(R.string.delete_account_confirm),
            action = state.action,
            onConfirm = viewModel::deleteAccount,
            onDismiss = viewModel::close,
            danger = true,
        )
        null -> Unit
    }
}

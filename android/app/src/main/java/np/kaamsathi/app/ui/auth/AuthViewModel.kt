package np.kaamsathi.app.ui.auth

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.domain.model.Role
import np.kaamsathi.app.domain.repository.SessionRepository
import np.kaamsathi.app.domain.repository.SessionState
import np.kaamsathi.app.domain.repository.SignOutReason
import np.kaamsathi.app.ui.common.ActionState

enum class AuthStep { PHONE, CODE, SIGN_UP }

data class AuthState(
    val step: AuthStep = AuthStep.PHONE,
    val phone: String = "",
    val code: String = "",
    /** Sent only by a development server. */
    val debugCode: String? = null,
    val role: Role? = null,
    val fullName: String = "",
    val action: ActionState = ActionState(),
    val notice: SignOutReason = SignOutReason.NONE,
) {
    val canSend get() = phone.isNotBlank() && !action.busy
    val canVerify get() = code.length == CODE_LENGTH && !action.busy
    val canSignUp get() = role != null && fullName.isNotBlank() && !action.busy
}

const val CODE_LENGTH = 6

/** Phone, then code, then account type and name when the phone is new. */
class AuthViewModel(
    private val session: SessionRepository,
    private val saved: SavedStateHandle,
) : ViewModel() {
    private val _state = MutableStateFlow(restored())
    val state: StateFlow<AuthState> = _state.asStateFlow()

    /** The code itself is never saved. After process death the user types it again. */
    private fun restored(): AuthState {
        val waitingForCode = saved.get<Boolean>(CODE_SENT) == true
        return AuthState(
            step = if (waitingForCode) AuthStep.CODE else AuthStep.PHONE,
            phone = saved[PHONE] ?: "",
            notice = (session.state.value as? SessionState.SignedOut)?.reason ?: SignOutReason.NONE,
        )
    }

    fun onPhone(phone: String) {
        saved[PHONE] = phone
        edit { it.copy(phone = phone) }
    }

    fun onCode(code: String) {
        val digits = code.filter { it in '0'..'9' }.take(CODE_LENGTH)
        edit { it.copy(code = digits) }
    }

    fun onRole(role: Role) = edit { it.copy(role = role) }
    fun onFullName(name: String) = edit { it.copy(fullName = name) }

    fun changePhone() {
        saved[CODE_SENT] = false
        edit { it.copy(step = AuthStep.PHONE, code = "", debugCode = null) }
    }

    /** Also used to send another code, which makes the earlier one useless. */
    fun sendCode() = act {
        when (val result = session.requestOtp(_state.value.phone.trim())) {
            is Outcome.Failure -> fail(result)
            is Outcome.Success -> {
                saved[CODE_SENT] = true
                edit {
                    it.copy(step = AuthStep.CODE, code = "", debugCode = result.value.debugCode)
                }
            }
        }
    }

    /** A new phone gets an error on `role`; the same code is then sent again with the answers. */
    fun verify() = act {
        val form = _state.value
        val signingUp = form.step == AuthStep.SIGN_UP
        val result = session.verifyOtp(
            phone = form.phone.trim(),
            code = form.code,
            role = form.role.takeIf { signingUp },
            fullName = form.fullName.trim().takeIf { signingUp },
        )
        when {
            result !is Outcome.Failure -> saved[CODE_SENT] = false
            !signingUp && result.error.field("role") != null ->
                edit { it.copy(step = AuthStep.SIGN_UP) }
            else -> fail(result)
        }
    }

    private fun act(block: suspend () -> Unit) {
        if (_state.value.action.busy) return
        _state.update { it.copy(action = ActionState(busy = true), notice = SignOutReason.NONE) }
        viewModelScope.launch { block() }
            .invokeOnCompletion { _state.update { it.copy(action = it.action.copy(busy = false)) } }
    }

    private fun fail(result: Outcome.Failure) =
        _state.update { it.copy(action = ActionState(busy = true, error = result.error)) }

    /** Typing clears the last error, which was about the old input. */
    private fun edit(change: (AuthState) -> AuthState) =
        _state.update { change(it).copy(action = it.action.copy(error = null)) }

    private companion object {
        const val PHONE = "phone"
        const val CODE_SENT = "code_sent"
    }
}

package np.kaamsathi.app.data.repository

import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import np.kaamsathi.app.data.remote.DeleteAccountBody
import np.kaamsathi.app.data.remote.KaamSathiApi
import np.kaamsathi.app.data.remote.NameBody
import np.kaamsathi.app.data.remote.OtpRequestBody
import np.kaamsathi.app.data.remote.OtpVerifyBody
import np.kaamsathi.app.data.remote.PublicApi
import np.kaamsathi.app.data.remote.RefreshBody
import np.kaamsathi.app.data.remote.apiCall
import np.kaamsathi.app.data.remote.toDomain
import np.kaamsathi.app.data.session.TokenManager
import np.kaamsathi.app.domain.model.AppError
import np.kaamsathi.app.domain.model.ErrorKind
import np.kaamsathi.app.domain.model.OtpRequest
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.domain.model.Role
import np.kaamsathi.app.domain.model.User
import np.kaamsathi.app.domain.model.then
import np.kaamsathi.app.domain.repository.SessionRepository
import np.kaamsathi.app.domain.repository.SessionState
import np.kaamsathi.app.domain.repository.SignOutReason

/** [appScope] outlives any screen, so revoking a token finishes after the user has left. */
class SessionRepositoryImpl(
    private val publicApi: PublicApi,
    private val api: KaamSathiApi,
    private val tokens: TokenManager,
    private val appScope: CoroutineScope,
) : SessionRepository {
    private val _state = MutableStateFlow<SessionState>(SessionState.Restoring)
    override val state: StateFlow<SessionState> = _state.asStateFlow()

    init {
        appScope.launch {
            tokens.expired.collect { _state.value = SessionState.SignedOut(SignOutReason.EXPIRED) }
        }
    }

    override suspend fun restore() {
        if (_state.value is SessionState.SignedIn) return
        _state.value = SessionState.Restoring
        if (!tokens.hasSession()) {
            _state.value = SessionState.SignedOut(SignOutReason.NONE)
            return
        }
        // There is no access token yet, so this answers 401 and goes through the refresh.
        when (val result = apiCall { api.me().toDomain() }) {
            is Outcome.Success -> _state.value = SessionState.SignedIn(result.value)
            is Outcome.Failure -> onRestoreFailed(result)
        }
    }

    private suspend fun onRestoreFailed(failure: Outcome.Failure) {
        if (failure.error.kind == ErrorKind.SIGNED_OUT) {
            tokens.end()
            _state.value = SessionState.SignedOut(SignOutReason.EXPIRED)
        } else {
            _state.value = SessionState.RestoreFailed(failure.error)
        }
    }

    override suspend fun requestOtp(phone: String): Outcome<OtpRequest> = apiCall {
        val answer = publicApi.requestOtp(OtpRequestBody(phone))
        OtpRequest(answer.expiresIn, answer.debugCode)
    }

    override suspend fun verifyOtp(
        phone: String,
        code: String,
        role: Role?,
        fullName: String?,
    ): Outcome<User> {
        val body = OtpVerifyBody(phone, code, role?.name?.lowercase(), fullName)
        return apiCall { publicApi.verifyOtp(body) }.then { session ->
            if (!tokens.start(session)) {
                return@then Outcome.Failure(AppError(ErrorKind.STORAGE))
            }
            val user = session.user?.toDomain()
            val result = if (user != null) Outcome.Success(user) else apiCall { api.me().toDomain() }
            if (result is Outcome.Success) _state.value = SessionState.SignedIn(result.value)
            result
        }
    }

    override suspend fun updateName(fullName: String): Outcome<User> {
        val result = apiCall { api.updateMe(NameBody(fullName)).toDomain() }
        if (result is Outcome.Success) _state.value = SessionState.SignedIn(result.value)
        return result
    }

    override suspend fun deleteAccount(): Outcome<Unit> {
        val result = apiCall { api.deleteAccount(DeleteAccountBody(confirm = true)) }
        if (result is Outcome.Success) {
            tokens.end()
            _state.value = SessionState.SignedOut(SignOutReason.ACCOUNT_DELETED)
        }
        return result
    }

    override suspend fun signOut() {
        val refreshToken = tokens.end()
        _state.value = SessionState.SignedOut(SignOutReason.NONE)
        if (refreshToken != null) {
            // Best effort: the token is already gone from this phone, and it expires by itself.
            appScope.launch { apiCall { publicApi.logout(RefreshBody(refreshToken)) } }
        }
    }
}

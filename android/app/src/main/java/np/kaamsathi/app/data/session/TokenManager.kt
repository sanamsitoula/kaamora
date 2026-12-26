package np.kaamsathi.app.data.session

import java.io.IOException
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.SerializationException
import np.kaamsathi.app.data.remote.PublicApi
import np.kaamsathi.app.data.remote.RefreshBody
import np.kaamsathi.app.data.remote.RefreshFailedException
import np.kaamsathi.app.data.remote.SessionDto
import np.kaamsathi.app.data.remote.toAppError
import np.kaamsathi.app.domain.model.AppError
import np.kaamsathi.app.domain.model.ErrorKind
import retrofit2.HttpException

/**
 * Owns both tokens. The access token lives only in memory, the refresh token in [store].
 *
 * Refresh tokens rotate and the old one dies at once, so two refreshes must never run side by
 * side. Every change goes through [mutex], and callers that waited reuse the winner's token.
 */
class TokenManager(
    private val publicApi: PublicApi,
    private val store: RefreshTokenStore,
    private val io: CoroutineDispatcher = Dispatchers.IO,
) {
    private val mutex = Mutex()

    /** The session in use. Every sign-in and sign-out starts a new [generation]. */
    data class Access(val generation: Int, val token: String?)

    @Volatile
    var access = Access(generation = 0, token = null)
        private set

    private val _expired = MutableSharedFlow<Unit>(extraBufferCapacity = 1)

    /** Emits when the server refuses the refresh token, which ends the session. */
    val expired: SharedFlow<Unit> = _expired.asSharedFlow()

    suspend fun hasSession(): Boolean = locked { store.read() != null }

    /** Returns false when this phone could not store the session, which then never starts. */
    suspend fun start(session: SessionDto): Boolean = locked {
        forget()
        save(session)
    }

    /** Forgets the session and returns the refresh token, so that it can be revoked. */
    suspend fun end(): String? = locked {
        store.read().also { forget() }
    }

    /**
     * Returns an access token to use in place of [rejected], or null when the session that sent
     * the request, [generation], is over. Never returns a token of a later session. Throws
     * [IOException] when the token could not be renewed for now; the session is kept.
     */
    suspend fun refresh(generation: Int, rejected: String?): String? = locked {
        if (generation != access.generation) return@locked null
        access.token?.takeIf { it != rejected }?.let { return@locked it }
        val refreshToken = store.read() ?: return@locked null
        try {
            // The old token is dead now, so a new one that cannot be stored ends the session too.
            if (save(publicApi.refresh(RefreshBody(refreshToken)))) access.token else expire()
        } catch (e: HttpException) {
            if (e.code() != HTTP_UNAUTHORIZED) throw RefreshFailedException(e.toAppError(), e)
            expire()
        } catch (e: SerializationException) {
            throw RefreshFailedException(AppError(ErrorKind.UNEXPECTED), e)
        }
    }

    private fun expire(): String? {
        forget()
        _expired.tryEmit(Unit)
        return null
    }

    private fun forget() {
        access = Access(access.generation + 1, token = null)
        store.clear()
    }

    /** Stores the rotated refresh token before the new access token can be used. */
    private fun save(session: SessionDto): Boolean {
        if (!store.write(session.refresh)) return false
        access = access.copy(token = session.access)
        return true
    }

    private suspend fun <T> locked(block: suspend () -> T): T =
        withContext(io) { mutex.withLock { block() } }

    private companion object {
        const val HTTP_UNAUTHORIZED = 401
    }
}

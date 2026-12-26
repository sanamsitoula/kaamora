package np.kaamsathi.app.data

import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import np.kaamsathi.app.domain.model.ErrorKind
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.domain.model.Role
import np.kaamsathi.app.domain.repository.SessionState
import np.kaamsathi.app.domain.repository.SignOutReason
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SessionRepositoryTest {
    private val scope = CoroutineScope(Dispatchers.Default + Job())
    private var app = TestApi(savedRefreshToken = null)

    @After
    fun close() {
        scope.cancel()
        app.close()
    }

    private fun savedSession() {
        app.close()
        app = TestApi(savedRefreshToken = "refresh-1")
    }

    private fun signedInAnswers() {
        app.answer = {
            when {
                it.isFor("auth/refresh/") -> json("""{"access":"a","refresh":"refresh-2"}""")
                it.isFor("me/delete/") || it.isFor("auth/logout/") -> json("", 204)
                it.headers["Authorization"] == "Bearer a" -> json(USER_JSON)
                else -> json("{}", 401)
            }
        }
    }

    @Test
    fun `without a saved session it goes straight to sign-in and asks the server nothing`() =
        runBlocking {
            val session = app.session(scope)

            session.restore()

            assertEquals(SessionState.SignedOut(SignOutReason.NONE), session.state.value)
            assertTrue(app.requests.isEmpty())
        }

    @Test
    fun `a saved session is restored through a refresh`() = runBlocking {
        savedSession()
        signedInAnswers()
        val session = app.session(scope)

        session.restore()

        val state = session.state.value as SessionState.SignedIn
        assertEquals(Role.CUSTOMER, state.user.role)
        assertEquals("refresh-2", app.store.read())
    }

    @Test
    fun `being offline at the start keeps the saved session`() = runBlocking {
        savedSession()
        val session = app.session(scope)
        app.server.close()

        session.restore()

        val state = session.state.value as SessionState.RestoreFailed
        assertEquals(ErrorKind.NETWORK, state.error.kind)
        assertEquals("refresh-1", app.store.read())
    }

    @Test
    fun `an ended session shows sign-in with the reason`() = runBlocking {
        savedSession()
        app.answer = { json("{}", 401) }
        val session = app.session(scope)

        session.restore()

        val state = withTimeout(5_000) { session.state.first { it is SessionState.SignedOut } }
        assertEquals(SessionState.SignedOut(SignOutReason.EXPIRED), state)
        assertNull(app.store.read())
    }

    @Test
    fun `signing in stores the refresh token and sends role and name only at sign-up`() = runBlocking {
        app.answer = {
            json("""{"access":"a","refresh":"r","user":$USER_JSON,"is_new_user":false}""")
        }
        val session = app.session(scope)

        session.verifyOtp("9800000002", "123456")
        session.verifyOtp("9800000002", "123456", Role.STUDENT, "Asha")

        assertEquals("r", app.store.read())
        assertTrue(session.state.value is SessionState.SignedIn)
        assertEquals(
            listOf(
                """{"phone":"9800000002","code":"123456"}""",
                """{"phone":"9800000002","code":"123456","role":"student","full_name":"Asha"}""",
            ),
            app.requests.map { it.body?.utf8() },
        )
    }

    @Test
    fun `a session that cannot be stored does not start`() = runBlocking {
        app.answer = { json("""{"access":"a","refresh":"r","user":$USER_JSON}""") }
        app.store.broken = true
        val session = app.session(scope)

        val result = session.verifyOtp("9800000002", "123456") as Outcome.Failure

        assertEquals(ErrorKind.STORAGE, result.error.kind)
        assertNull(app.tokens.access.token)
        assertTrue(session.state.value !is SessionState.SignedIn)
    }

    @Test
    fun `deleting the account clears the session`() = runBlocking {
        savedSession()
        signedInAnswers()
        val session = app.session(scope)
        session.restore()

        val result = session.deleteAccount()

        assertTrue(result is Outcome.Success)
        val sent = app.requests.last { it.isFor("me/delete/") }
        assertEquals("""{"confirm":true}""", sent.body?.utf8())
        assertEquals(SessionState.SignedOut(SignOutReason.ACCOUNT_DELETED), session.state.value)
        assertNull(app.store.read())
        assertNull(app.tokens.access.token)
    }

    @Test
    fun `a refused deletion keeps the user signed in and passes on the reason`() = runBlocking {
        savedSession()
        signedInAnswers()
        val session = app.session(scope)
        session.restore()
        app.answer = {
            json("""{"error":{"code":"conflict","message":"Finish your work first.","fields":{}}}""", 409)
        }

        val result = session.deleteAccount() as Outcome.Failure

        assertEquals("Finish your work first.", result.error.message)
        assertTrue(session.state.value is SessionState.SignedIn)
        assertEquals("refresh-2", app.store.read())
    }
}

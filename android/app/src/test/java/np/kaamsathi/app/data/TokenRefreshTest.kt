package np.kaamsathi.app.data

import java.io.IOException
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import mockwebserver3.SocketEffect
import np.kaamsathi.app.data.remote.SessionDto
import np.kaamsathi.app.data.remote.apiCall
import np.kaamsathi.app.data.remote.boundToSession
import np.kaamsathi.app.domain.model.ErrorKind
import np.kaamsathi.app.domain.model.Outcome
import okhttp3.Request
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

private const val UNAUTHORIZED = """{"error":{"code":"token_not_valid","message":"Expired.","fields":{}}}"""

class TokenRefreshTest {
    private val app = TestApi(savedRefreshToken = "refresh-1")

    @After
    fun close() = app.close()

    /** Accepts only the newest access token, and each refresh token once, like the real API. */
    private fun rotatingServer(refreshDelayMs: Long = 0) {
        var generation = 1
        app.answer = { request ->
            synchronized(this) {
                when {
                    request.isFor("auth/refresh/") -> {
                        val valid = request.body?.utf8() == """{"refresh":"refresh-$generation"}"""
                        if (valid) {
                            generation++
                            json("""{"access":"access-$generation","refresh":"refresh-$generation"}""")
                                .newBuilder().headersDelay(refreshDelayMs, TimeUnit.MILLISECONDS)
                                .build()
                        } else {
                            json(UNAUTHORIZED, 401)
                        }
                    }
                    generation > 1 &&
                        request.headers["Authorization"] == "Bearer access-$generation" -> json(USER_JSON)
                    else -> json(UNAUTHORIZED, 401)
                }
            }
        }
    }

    @Test
    fun `many calls that fail together share one refresh`() = runBlocking {
        rotatingServer(refreshDelayMs = 200)

        // More than OkHttp's five calls per host: with a shared dispatcher this would hang.
        val users = withTimeout(20_000) {
            List(12) { async(Dispatchers.IO) { app.api.me() } }.awaitAll()
        }

        assertEquals(12, users.size)
        assertEquals(1, app.count("auth/refresh/"))
        assertEquals("refresh-2", app.store.read())
        assertEquals("access-2", app.tokens.access.token)
    }

    @Test
    fun `the rotated token is stored before the new access token is used`() = runBlocking {
        rotatingServer()
        val rotating = app.answer
        var storedWhenUsed: String? = null
        app.answer = { request ->
            if (request.headers["Authorization"] == "Bearer access-2") storedWhenUsed = app.store.read()
            rotating(request)
        }

        app.api.me()

        assertEquals("refresh-2", storedWhenUsed)
    }

    @Test
    fun `a refused refresh ends the session without trying again`() = runBlocking {
        app.answer = { json(UNAUTHORIZED, 401) }

        val result = apiCall { app.api.me() }

        assertEquals(ErrorKind.SIGNED_OUT, (result as Outcome.Failure).error.kind)
        assertEquals(1, app.count("auth/refresh/"))
        assertEquals(1, app.count("me/"))
        assertNull(app.store.read())
    }

    @Test
    fun `a call refused again after a refresh is not repeated for ever`() = runBlocking {
        app.answer = {
            if (it.isFor("auth/refresh/")) {
                json("""{"access":"access-2","refresh":"refresh-2"}""")
            } else {
                json(UNAUTHORIZED, 401)
            }
        }

        val result = apiCall { app.api.me() }

        assertTrue(result is Outcome.Failure)
        assertEquals(1, app.count("auth/refresh/"))
        assertEquals(2, app.count("me/"))
    }

    @Test
    fun `a failed refresh says what went wrong and keeps the session`() = runBlocking {
        val failures = mapOf(
            ErrorKind.BUSY to json("""{"error":{"code":"busy","message":"Busy.","fields":{}}}""", 503),
            ErrorKind.RATE_LIMITED to json("""{"error":{"message":"Slow down."}}""", 429),
            ErrorKind.SERVER to json("<html>", 502),
            ErrorKind.UNEXPECTED to json("<html>"),
            ErrorKind.NETWORK to
                MockResponse.Builder().onResponseStart(SocketEffect.ShutdownConnection).build(),
        )
        for ((kind, failure) in failures) {
            app.answer = {
                if (it.isFor("auth/refresh/")) failure else json(UNAUTHORIZED, 401)
            }

            val result = apiCall { app.api.me() }

            assertEquals(kind, (result as Outcome.Failure).error.kind)
            assertEquals("refresh-1", app.store.read())
        }
    }

    @Test
    fun `a rotated token that cannot be stored ends the session`() = runBlocking {
        rotatingServer()
        app.store.broken = true

        val result = apiCall { app.api.me() }

        assertEquals(ErrorKind.SIGNED_OUT, (result as Outcome.Failure).error.kind)
        assertNull(app.store.read())
        assertNull(app.tokens.access.token)
    }

    @Test
    fun `a late 401 is not repeated with the next user's token`() = runBlocking {
        app.tokens.start(SessionDto(access = "first", refresh = "first-refresh"))
        val arrived = CountDownLatch(1)
        val mayAnswer = CountDownLatch(1)
        app.answer = {
            arrived.countDown()
            mayAnswer.await(10, TimeUnit.SECONDS)
            json(UNAUTHORIZED, 401)
        }
        val late = async(Dispatchers.IO) { apiCall { app.api.me() } }
        assertTrue(arrived.await(10, TimeUnit.SECONDS))

        app.tokens.end()
        app.tokens.start(SessionDto(access = "second", refresh = "second-refresh"))
        mayAnswer.countDown()

        assertEquals(ErrorKind.SIGNED_OUT, (late.await() as Outcome.Failure).error.kind)
        assertEquals("Bearer first", app.requests.single().headers["Authorization"])
        assertEquals("second-refresh", app.store.read())
        assertEquals("second", app.tokens.access.token)
    }

    @Test
    fun `a call made before a new sign-in is not sent as the next user`() = runBlocking {
        app.tokens.start(SessionDto(access = "first", refresh = "first-refresh"))
        val request = Request.Builder().url(app.server.url("/api/v1/me/")).build()
        val call = app.http.boundToSession(app.tokens).newCall(request)
        app.tokens.start(SessionDto(access = "second", refresh = "second-refresh"))

        assertThrows(IOException::class.java) { call.execute() }

        assertTrue(app.requests.isEmpty())
    }

    @Test
    fun `the access token is never sent to another host`() = runBlocking {
        app.tokens.start(SessionDto(access = "secret", refresh = "refresh-9"))
        MockWebServer().use { other ->
            other.enqueue(MockResponse(code = 401))
            other.start()

            app.http.newCall(Request.Builder().url(other.url("/me/")).build()).execute().close()

            assertNull(other.takeRequest().headers["Authorization"])
            assertEquals(1, other.requestCount)
        }
        assertEquals(0, app.count("auth/refresh/"))
    }
}

package np.kaamsathi.app.data

import np.kaamsathi.app.data.remote.parseError
import np.kaamsathi.app.domain.model.ErrorKind
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ErrorParsingTest {
    @Test
    fun `reads the message and the field errors`() {
        val body = """{"error":{"code":"validation_error","message":"Enter a valid number.",
            "fields":{"phone":["Enter a valid number.","Second."]}}}"""

        val error = parseError(400, body)

        assertEquals(ErrorKind.VALIDATION, error.kind)
        assertEquals("Enter a valid number.", error.message)
        assertEquals("Enter a valid number.", error.field("phone"))
        assertNull(error.field("code"))
    }

    @Test
    fun `only a reused idempotency key means already booked`() {
        val reused = parseError(409, """{"error":{"code":"idempotency_key_reused","message":"x"}}""")
        val other = parseError(409, """{"error":{"code":"conflict","message":"x"}}""")

        assertTrue(reused.isAlreadyBooked)
        assertFalse(other.isAlreadyBooked)
        assertEquals(reused.kind, other.kind)
    }

    @Test
    fun `flattens nested field errors`() {
        val body = """{"error":{"message":"Bad","fields":{"skills":{"0":["Unknown."]},"note":"Plain"}}}"""

        val error = parseError(400, body)

        assertEquals("Unknown.", error.field("skills"))
        assertEquals("Plain", error.field("note"))
    }

    @Test
    fun `a page that is not the API's gives no message`() {
        for (body in listOf("<html>Bad gateway</html>", "", null, "[]", """{"error":"text"}""")) {
            val error = parseError(502, body)

            assertEquals(ErrorKind.SERVER, error.kind)
            assertNull(error.message)
            assertTrue(error.fields.isEmpty())
        }
    }

    @Test
    fun `status codes map to kinds`() {
        assertEquals(ErrorKind.SIGNED_OUT, parseError(401, null).kind)
        assertEquals(ErrorKind.CONFLICT, parseError(409, null).kind)
        assertEquals(ErrorKind.RATE_LIMITED, parseError(429, null).kind)
        assertEquals(ErrorKind.BUSY, parseError(503, null).kind)
    }
}

package np.kaamsathi.app.data

import java.time.Instant
import kotlinx.coroutines.runBlocking
import np.kaamsathi.app.data.repository.AppInfoRepositoryImpl
import np.kaamsathi.app.data.repository.BookingRepositoryImpl
import np.kaamsathi.app.data.repository.DisputeRepositoryImpl
import np.kaamsathi.app.data.repository.KycRepositoryImpl
import np.kaamsathi.app.data.repository.ProfileRepositoryImpl
import np.kaamsathi.app.data.repository.ShiftRepositoryImpl
import np.kaamsathi.app.domain.model.ApplicationStatus
import np.kaamsathi.app.domain.model.BookingStatus
import np.kaamsathi.app.domain.model.CustomerProfile
import np.kaamsathi.app.domain.model.DocType
import np.kaamsathi.app.domain.model.NewBooking
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.domain.model.PayoutStatus
import np.kaamsathi.app.domain.model.UploadFile
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

private fun <T> Outcome<T>.value(): T = (this as Outcome.Success).value

private fun booking(id: Int, status: String, extra: String = "") =
    """{"id":$id,"status":"$status","service":1,"service_name":"Cleaning","zone":2,
    "zone_name":"Thamel","notes":"","starts_at":"2026-01-03T10:00:00+05:45",
    "ends_at":"2026-01-03T12:00:00+05:45","duration_minutes":120,"is_home_visit":true,
    "customer":{"id":1,"full_name":"Asha","phone":null},"student":null,"has_reviewed":false,
    "events":[{"from_status":"","to_status":"$status","note":"",
    "created_at":"2026-01-01T10:00:00+05:45"}],"created_at":"2026-01-01T10:00:00+05:45"$extra}"""

private const val SHIFT =
    """{"id":3,"job":1,"job_title":"Desk","description":"","business_name":"Himal",
    "zone_name":"Thamel","address":null,"is_home_visit":false,
    "starts_at":"2026-01-05T04:15:00Z","ends_at":"2026-01-05T10:15:00Z","headcount":3,
    "approved_count":1,"hourly_pay_paisa":20000,"status":"open"}"""

/** What the app sends, and what it makes of the answers. */
class ContractTest {
    private val app = TestApi(savedRefreshToken = null)
    private val bookings = BookingRepositoryImpl(app.api)
    private val shifts = ShiftRepositoryImpl(app.api)

    @After
    fun close() = app.close()

    @Test
    fun `reads a booking with hidden fields and a changed bill`() = runBlocking {
        app.answer = {
            json(booking(7, "assigned", ""","address":null,"price_paisa":null,"payout_paisa":54000"""))
        }
        val offered = bookings.booking(7).value()
        assertNull(offered.address)
        assertNull(offered.pricePaisa)
        assertEquals(54_000L, offered.payoutPaisa)
        assertEquals(Instant.parse("2026-01-03T04:15:00Z"), offered.startsAt)

        app.answer = {
            json(booking(7, "completed", ""","address":"Road 1","price_paisa":60000,"due_paisa":45000"""))
        }
        assertEquals(45_000L, bookings.booking(7).value().duePaisa)
    }

    @Test
    fun `values this version does not know never break a list`() = runBlocking {
        app.answer = {
            json("""{"count":2,"next":null,"results":[${booking(1, "paused")},${booking(2, "accepted")}]}""")
        }
        assertEquals(
            listOf(BookingStatus.UNKNOWN, BookingStatus.ACCEPTED),
            bookings.bookings(1).value().items.map { it.status },
        )

        app.answer = {
            json("""{"next":null,"results":[{"id":1,"status":"frozen","shift":$SHIFT}]}""")
        }
        val application = shifts.applications(1).value().items.single()
        assertEquals(ApplicationStatus.UNKNOWN, application.status)
        assertNull(application.shift.address)
    }

    @Test
    fun `reads every payout status, with no method until it is paid`() = runBlocking {
        val rows = listOf("pending", "paid", "void", "held").mapIndexed { index, status ->
            """{"id":$index,"title":"Cleaning","amount_paisa":100,"status":"$status","method":null,
            "reference":"","paid_at":null,"created_at":"2026-01-01T10:00:00+05:45"}"""
        }
        app.answer = { json("""{"next":null,"results":[${rows.joinToString()}]}""") }

        val payouts = shifts.payouts(1).value().items

        assertEquals(PayoutStatus.entries, payouts.map { it.status })
        assertTrue(payouts.all { it.method == null })
    }

    @Test
    fun `several statuses are merged, even when one runs out of pages first`() = runBlocking {
        app.answer = { request ->
            when (request.url.queryParameter("status")) {
                "completed" -> json("""{"next":"more","results":[${booking(4, "completed")}]}""")
                else -> json("""{"error":{"message":"Invalid page.","fields":{}}}""", 404)
            }
        }

        val page = bookings
            .bookings(2, setOf(BookingStatus.COMPLETED, BookingStatus.CANCELLED)).value()

        assertEquals(listOf(4), page.items.map { it.id })
        assertTrue(page.hasMore)
    }

    @Test
    fun `a new booking carries its idempotency key and a UTC start`() = runBlocking {
        app.answer = { json(booking(9, "requested"), 201) }

        bookings.create(
            NewBooking(1, 120, 2, "Road 1", "", Instant.parse("2026-01-03T04:15:00Z")),
            idempotencyKey = "key-1",
        )

        val sent = app.requests.single()
        assertEquals("key-1", sent.headers["Idempotency-Key"])
        assertEquals(
            """{"service":1,"duration_minutes":120,"zone":2,"address":"Road 1","notes":"",""" +
                """"starts_at":"2026-01-03T04:15:00Z"}""",
            sent.body?.utf8(),
        )
    }

    @Test
    fun `a dispute names either the booking or the shift`() = runBlocking {
        app.answer = {
            json(
                """{"id":1,"booking":null,"shift":3,"reason":"Unpaid","status":"open",
                "resolution":"","resolved_at":null,"created_at":"2026-01-01T10:00:00+05:45"}""",
                201,
            )
        }
        val disputes = DisputeRepositoryImpl(app.api)

        disputes.disputeBooking(7, "Late")
        val aboutShift = disputes.disputeShift(3, "Unpaid").value()

        assertEquals(3, aboutShift.shiftId)
        assertEquals(
            listOf("""{"reason":"Late","booking":7}""", """{"reason":"Unpaid","shift":3}"""),
            app.requests.map { it.body?.utf8() },
        )
    }

    @Test
    fun `clearing the usual area sends a null`() = runBlocking {
        app.answer = { json("""{"default_address":"","default_zone":null}""") }

        ProfileRepositoryImpl(app.api).saveCustomer(CustomerProfile("", null))

        assertEquals("""{"default_address":"","default_zone":null}""", app.requests.single().body?.utf8())
    }

    @Test
    fun `locked identity fields are left out of a profile change`() = runBlocking {
        app.answer = { json("""{"verification_status":"approved"}""") }

        ProfileRepositoryImpl(app.api)
            .saveStudent(null, "College", "Hello", setOf(1), emptySet(), identityLocked = true)

        assertEquals("""{"bio":"Hello","skills":[1],"zones":[]}""", app.requests.single().body?.utf8())
    }

    @Test
    fun `an upload has the two parts the server expects`() = runBlocking {
        app.answer = {
            json(
                """{"id":1,"doc_type":"photo","content_type":"image/png","size":3,
                "created_at":"2026-01-01T10:00:00+05:45"}""",
                201,
            )
        }

        KycRepositoryImpl(app.api, app.uploadApi)
            .upload(DocType.PHOTO, UploadFile(byteArrayOf(1, 2, 3), "image/png"))

        val body = app.requests.single().body!!.utf8()
        assertTrue(body.contains("""name="doc_type""""))
        assertTrue(body.contains("photo"))
        assertTrue(body.contains("""name="file"; filename="upload""""))
        assertTrue(body.contains("Content-Type: image/png"))
    }

    @Test
    fun `an old app must update, and only HTTPS links are kept`() = runBlocking {
        app.answer = {
            json(
                """{"minimum_version":"1.10.0","latest_version":"2.0.0",
                "store_url":"https://play.google.com/store/apps/details?id=x",
                "privacy_policy_url":"http://kaamsathi.test/privacy"}""",
            )
        }
        val repository = AppInfoRepositoryImpl(app.publicApi, "1.9.0")

        repository.refresh()

        val info = repository.info.value!!
        assertTrue(info.updateRequired)
        assertEquals("https://play.google.com/store/apps/details?id=x", info.storeUrl)
        assertNull(info.privacyPolicyUrl)
        assertEquals("android", app.requests.single().url.queryParameter("platform"))
    }

    @Test
    fun `a failed version check blocks nobody`() = runBlocking {
        val repository = AppInfoRepositoryImpl(app.publicApi, "1.0.0")

        repository.refresh() // 404, as before the endpoint exists
        assertNull(repository.info.value)

        app.answer = { json("""{"minimum_version":"","store_url":"","privacy_policy_url":""}""") }
        repository.refresh()
        val info = repository.info.value!!
        assertFalse(info.updateRequired)
        assertNull(info.storeUrl)
    }
}

package np.kaamsathi.app.format

import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.util.Locale
import java.util.TimeZone
import np.kaamsathi.app.domain.format.KathmanduTime
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test

class KathmanduTimeTest {
    private val zone = TimeZone.getDefault()
    private val locale = Locale.getDefault()

    @Before
    fun useAFarAwayPhone() {
        TimeZone.setDefault(TimeZone.getTimeZone("America/Los_Angeles"))
        Locale.setDefault(Locale.forLanguageTag("ar-EG"))
    }

    @After
    fun restore() {
        TimeZone.setDefault(zone)
        Locale.setDefault(locale)
    }

    @Test
    fun `shows Nepal time whatever the phone is set to`() {
        assertEquals("Sat 3 Jan, 10:00", KathmanduTime.dateTime(Instant.parse("2026-01-03T04:15:00Z")))
    }

    @Test
    fun `an evening in UTC is already the next day in Nepal`() {
        val late = Instant.parse("2026-01-02T18:15:00Z")

        assertEquals("Sat", KathmanduTime.weekday(late))
        assertEquals("3", KathmanduTime.dayOfMonth(late))
        assertEquals("00:00", KathmanduTime.time(late))
        assertEquals(LocalDate.of(2026, 1, 3), KathmanduTime.today(late))
    }

    @Test
    fun `a range names the second day only when it differs`() {
        val start = Instant.parse("2026-01-03T04:15:00Z")

        assertEquals("Sat 3 Jan, 10:00 to 12:00", KathmanduTime.range(start, start.plusSeconds(7_200)))
        assertEquals(
            "Sat 3 Jan, 10:00 to Sun 4 Jan, 01:00",
            KathmanduTime.range(start, start.plusSeconds(54_000)),
        )
    }

    @Test
    fun `picked date and time are read as Nepal time`() {
        val picked = KathmanduTime.toInstant(LocalDate.of(2026, 1, 3), LocalTime.of(10, 0))

        assertEquals(Instant.parse("2026-01-03T04:15:00Z"), picked)
    }

    @Test
    fun `weekday 0 is Monday`() {
        assertEquals("Monday", KathmanduTime.weekdayName(0))
        assertEquals("Sunday", KathmanduTime.weekdayName(6))
    }
}

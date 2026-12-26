package np.kaamsathi.app.domain.format

import java.time.DayOfWeek
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.time.format.TextStyle
import java.util.Locale

/**
 * Every time in the app is shown and entered in Nepal time, whatever zone the phone is set to.
 * The locale is fixed too, so digits and month names match the English copy around them.
 */
object KathmanduTime {
    val zone: ZoneId = ZoneId.of("Asia/Kathmandu")

    private val dateTime = DateTimeFormatter.ofPattern("EEE d MMM, HH:mm", Locale.ENGLISH)
    private val time = DateTimeFormatter.ofPattern("HH:mm", Locale.ENGLISH)
    private val date = DateTimeFormatter.ofPattern("EEE d MMM yyyy", Locale.ENGLISH)
    private val birthDate = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH)
    private val weekday = DateTimeFormatter.ofPattern("EEE", Locale.ENGLISH)
    private val month = DateTimeFormatter.ofPattern("MMM", Locale.ENGLISH)

    /** `Sat 3 Jan, 10:00` */
    fun dateTime(instant: Instant): String = dateTime.format(local(instant))

    /** `Sat 3 Jan, 10:00 to 12:00`, naming the second day too when the work runs past midnight. */
    fun range(start: Instant, end: Instant): String {
        val sameDay = local(start).toLocalDate() == local(end).toLocalDate()
        val finish = if (sameDay) time.format(local(end)) else dateTime.format(local(end))
        return "${dateTime(start)} to $finish"
    }

    fun time(instant: Instant): String = time.format(local(instant))
    fun time(value: LocalTime): String = time.format(value)
    fun date(value: LocalDate): String = date.format(value)
    fun birthDate(value: LocalDate): String = birthDate.format(value)
    fun weekday(instant: Instant): String = weekday.format(local(instant))
    fun dayOfMonth(instant: Instant): String = local(instant).dayOfMonth.toString()
    fun month(instant: Instant): String = month.format(local(instant))

    /** The API counts weekdays from Monday, which is 0. */
    fun weekdayName(index: Int): String =
        DayOfWeek.of(index + 1).getDisplayName(TextStyle.FULL, Locale.ENGLISH)

    fun today(now: Instant = Instant.now()): LocalDate = local(now).toLocalDate()

    fun toInstant(date: LocalDate, time: LocalTime): Instant =
        ZonedDateTime.of(date, time, zone).toInstant()

    private fun local(instant: Instant): ZonedDateTime = instant.atZone(zone)
}

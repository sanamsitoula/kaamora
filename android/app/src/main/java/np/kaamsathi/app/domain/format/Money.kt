package np.kaamsathi.app.domain.format

import java.util.Locale
import kotlin.math.abs

private const val PAISA_PER_RUPEE = 100

/** `NPR 1,250`, with two decimals only when there is a part of a rupee. */
fun formatPaisa(paisa: Long): String {
    val rupees = abs(paisa / PAISA_PER_RUPEE)
    val rest = abs(paisa % PAISA_PER_RUPEE)
    val sign = if (paisa < 0) "-" else ""
    val whole = String.format(Locale.US, "%,d", rupees)
    val decimals = if (rest == 0L) "" else String.format(Locale.US, ".%02d", rest)
    return "${sign}NPR $whole$decimals"
}

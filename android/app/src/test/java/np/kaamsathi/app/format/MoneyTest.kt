package np.kaamsathi.app.format

import np.kaamsathi.app.domain.format.formatPaisa
import org.junit.Assert.assertEquals
import org.junit.Test

class MoneyTest {
    @Test
    fun `whole rupees have no decimals and are grouped`() {
        assertEquals("NPR 1,250", formatPaisa(125_000))
        assertEquals("NPR 0", formatPaisa(0))
        assertEquals("NPR 1,234,567", formatPaisa(123_456_700))
    }

    @Test
    fun `part of a rupee shows two decimals`() {
        assertEquals("NPR 1,250.50", formatPaisa(125_050))
        assertEquals("NPR 0.05", formatPaisa(5))
    }

    @Test
    fun `negative amounts keep their sign below one rupee`() {
        assertEquals("-NPR 0.50", formatPaisa(-50))
        assertEquals("-NPR 12", formatPaisa(-1_200))
    }
}

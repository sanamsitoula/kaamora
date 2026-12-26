package np.kaamsathi.app.format

import np.kaamsathi.app.domain.format.isOlderVersion
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class VersionTest {
    @Test
    fun `parts are compared as numbers, not text`() {
        assertTrue(isOlderVersion("1.9.0", "1.10.0"))
        assertFalse(isOlderVersion("1.10.0", "1.9.9"))
        assertTrue(isOlderVersion("1.2.3", "2.0.0"))
    }

    @Test
    fun `the minimum version itself is allowed`() {
        assertFalse(isOlderVersion("1.0.0", "1.0.0"))
    }

    @Test
    fun `an unreadable version never locks anyone out`() {
        assertFalse(isOlderVersion("1.0.0", ""))
        assertFalse(isOlderVersion("1.0.0", "2"))
        assertFalse(isOlderVersion("1.0.0", "9.x.0"))
        assertFalse(isOlderVersion("1.0.0", "9.9.9.9"))
    }
}

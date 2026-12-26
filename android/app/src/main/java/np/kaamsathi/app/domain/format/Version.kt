package np.kaamsathi.app.domain.format

/**
 * True when [current] is older than [minimum], comparing `MAJOR.MINOR.PATCH` as numbers.
 * A version that cannot be read never counts as older, so a typo on the server locks nobody out.
 */
fun isOlderVersion(current: String, minimum: String): Boolean {
    val have = versionParts(current) ?: return false
    val need = versionParts(minimum) ?: return false
    val firstDifference = have.zip(need).firstOrNull { (a, b) -> a != b } ?: return false
    return firstDifference.first < firstDifference.second
}

private const val PARTS = 3

private fun versionParts(version: String): List<Int>? =
    version.trim().split(".").mapNotNull(String::toIntOrNull)
        .takeIf { it.size == PARTS && version.count { char -> char == '.' } == PARTS - 1 }

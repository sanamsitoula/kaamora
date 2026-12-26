package np.kaamsathi.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

// The tokens from docs/DESIGN.md. There is no dynamic colour: status colours must stay fixed.
private val LightInk = Color(0xFF17211D)
private val Marigold = Color(0xFFF2B22E)

/** Design tokens that Material has no slot for. */
@Immutable
data class TicketColors(
    val upcomingStub: Color,
    val onUpcomingStub: Color,
    val info: Color,
    val onInfo: Color,
)

val LocalTicketColors = staticCompositionLocalOf<TicketColors> { error("No KaamSathiTheme") }

private val LightTicketColors =
    TicketColors(Marigold, LightInk, info = Color(0xFF2B5C9E), onInfo = Color.White)
private val DarkTicketColors =
    TicketColors(Marigold, LightInk, info = Color(0xFF8DB7EE), onInfo = LightInk)

private val LightColors = scheme(
    base = lightColorScheme(),
    background = Color(0xFFF5F7F6),
    surface = Color.White,
    ink = LightInk,
    inkMuted = Color(0xFF56635D),
    line = Color(0xFFD5DDD9),
    primary = Color(0xFF0F6B4F),
    onPrimary = Color.White,
    danger = Color(0xFFB3322B),
    dangerSurface = Color(0xFFFBEEED),
    onDanger = Color.White,
)

private val DarkColors = scheme(
    base = darkColorScheme(),
    background = Color(0xFF101513),
    surface = Color(0xFF1A211E),
    ink = Color(0xFFEAF0ED),
    inkMuted = Color(0xFFA3B0AA),
    line = Color(0xFF33403A),
    primary = Color(0xFF5CC9A2),
    onPrimary = Color(0xFF08261C),
    danger = Color(0xFFF0938C),
    dangerSurface = Color(0xFF2E1C1B),
    onDanger = LightInk,
)

private fun scheme(
    base: ColorScheme,
    background: Color,
    surface: Color,
    ink: Color,
    inkMuted: Color,
    line: Color,
    primary: Color,
    onPrimary: Color,
    danger: Color,
    dangerSurface: Color,
    onDanger: Color,
) = base.copy(
    primary = primary,
    onPrimary = onPrimary,
    primaryContainer = primary,
    onPrimaryContainer = onPrimary,
    secondary = primary,
    onSecondary = onPrimary,
    // Selected chips, the navigation bar indicator and the time picker's period.
    secondaryContainer = line,
    onSecondaryContainer = ink,
    tertiary = Marigold,
    onTertiary = LightInk,
    tertiaryContainer = Marigold,
    onTertiaryContainer = LightInk,
    background = background,
    onBackground = ink,
    surface = surface,
    onSurface = ink,
    surfaceVariant = background,
    onSurfaceVariant = inkMuted,
    surfaceTint = surface,
    surfaceBright = surface,
    surfaceDim = background,
    surfaceContainerLowest = surface,
    surfaceContainerLow = surface,
    surfaceContainer = surface,
    surfaceContainerHigh = surface,
    surfaceContainerHighest = background,
    // Input borders need 3:1 contrast, which `line` does not reach.
    outline = inkMuted,
    outlineVariant = line,
    error = danger,
    onError = onDanger,
    // Must differ from `surface`: Material picks text colour by matching the background,
    // so an equal value turns all text on tickets and sheets into error text.
    errorContainer = dangerSurface,
    onErrorContainer = danger,
    inverseSurface = ink,
    inverseOnSurface = background,
    inversePrimary = onPrimary,
)

private const val TABULAR = "tnum"

private val AppTypography = Typography().run {
    copy(
        headlineMedium = headlineMedium.copy(fontWeight = FontWeight.Bold, fontFeatureSettings = TABULAR),
        headlineSmall = headlineSmall.copy(fontWeight = FontWeight.Bold, fontFeatureSettings = TABULAR),
        titleLarge = titleLarge.copy(fontWeight = FontWeight.SemiBold, fontFeatureSettings = TABULAR),
        titleMedium = titleMedium.copy(fontWeight = FontWeight.SemiBold, fontFeatureSettings = TABULAR),
        bodyLarge = bodyLarge.copy(fontFeatureSettings = TABULAR),
        bodyMedium = bodyMedium.copy(fontFeatureSettings = TABULAR),
        labelLarge = labelLarge.copy(fontFeatureSettings = TABULAR),
    )
}

val TicketShape = RoundedCornerShape(10.dp)
val ButtonShape = RoundedCornerShape(8.dp)

private val AppShapes = Shapes(
    extraSmall = TicketShape,
    small = ButtonShape,
    medium = TicketShape,
    large = TicketShape,
    extraLarge = TicketShape,
)

@Composable
fun KaamSathiTheme(darkTheme: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    val ticketColors = if (darkTheme) DarkTicketColors else LightTicketColors
    CompositionLocalProvider(LocalTicketColors provides ticketColors) {
        MaterialTheme(
            colorScheme = if (darkTheme) DarkColors else LightColors,
            typography = AppTypography,
            shapes = AppShapes,
            content = content,
        )
    }
}

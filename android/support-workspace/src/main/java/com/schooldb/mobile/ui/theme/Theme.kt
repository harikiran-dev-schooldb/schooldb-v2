package com.schooldb.mobile.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

// Match the Sapphire Ink & Porcelain tokens in src/app/globals.css.
private val Cobalt = Color(0xFF2345C8)
private val DeepCobalt = Color(0xFF172B7A)
private val Ink = Color(0xFF0B1220)
private val Porcelain = Color(0xFFE5EAF2)
private val IceCobalt = Color(0xFFDCE6FF)
private val DeepTeal = Color(0xFF0F766E)
private val TealSoft = Color(0xFFCCFBF1)

private val LightColors = lightColorScheme(
    primary = Cobalt,
    onPrimary = Color.White,
    primaryContainer = IceCobalt,
    onPrimaryContainer = DeepCobalt,
    secondary = DeepCobalt,
    onSecondary = Color.White,
    secondaryContainer = IceCobalt,
    onSecondaryContainer = DeepCobalt,
    tertiary = DeepTeal,
    onTertiary = Color.White,
    tertiaryContainer = TealSoft,
    onTertiaryContainer = DeepTeal,
    background = Porcelain,
    onBackground = Ink,
    surface = Color.White,
    onSurface = Ink,
    surfaceContainerLowest = Color.White,
    surfaceContainerLow = Color(0xFFF6F8FC),
    surfaceContainer = Color(0xFFEBF0F6),
    surfaceContainerHigh = Color(0xFFDFE6F2),
    surfaceContainerHighest = Color(0xFFD5DFEE),
    surfaceVariant = Color(0xFFEBF0F6),
    onSurfaceVariant = Color(0xFF475569),
    outline = Color(0xFFB2BFCF),
    outlineVariant = Color(0xFFC9D3E2),
    error = Color(0xFFB91C1C),
    onError = Color.White,
)

private val DarkColors = darkColorScheme(
    primary = Color(0xFF7FA2FF),
    onPrimary = Color(0xFF0B1542),
    primaryContainer = Color(0xFF1D2D66),
    onPrimaryContainer = Color(0xFFDCE6FF),
    secondary = Color(0xFFC4B5FD),
    onSecondary = Color(0xFF2B1C54),
    secondaryContainer = Color(0xFF3A2870),
    onSecondaryContainer = Color(0xFFEDE9FE),
    tertiary = Color(0xFF5EEAD4),
    onTertiary = Color(0xFF09282A),
    tertiaryContainer = Color(0xFF13383B),
    onTertiaryContainer = Color(0xFF5EEAD4),
    background = Color(0xFF070B14),
    onBackground = Color(0xFFEBF0F9),
    surface = Color(0xFF0F1726),
    onSurface = Color(0xFFEBF0F9),
    surfaceContainerLowest = Color(0xFF080D16),
    surfaceContainerLow = Color(0xFF0D1422),
    surfaceContainer = Color(0xFF162033),
    surfaceContainerHigh = Color(0xFF1C2940),
    surfaceContainerHighest = Color(0xFF23324D),
    surfaceVariant = Color(0xFF162033),
    onSurfaceVariant = Color(0xFFA6B3C9),
    outline = Color(0xFF4A5A75),
    outlineVariant = Color(0xFF2B3952),
    error = Color(0xFFFCA5A5),
)

private val PremiumTypography = Typography(
    displaySmall = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.Bold,
        fontSize = 36.sp, lineHeight = 42.sp, letterSpacing = (-0.6).sp),
    headlineLarge = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.Bold,
        fontSize = 31.sp, lineHeight = 38.sp, letterSpacing = (-0.4).sp),
    headlineMedium = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.Bold,
        fontSize = 27.sp, lineHeight = 34.sp, letterSpacing = (-0.25).sp),
    headlineSmall = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.Bold,
        fontSize = 23.sp, lineHeight = 30.sp),
    titleLarge = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.Bold,
        fontSize = 20.sp, lineHeight = 26.sp, letterSpacing = (-0.25).sp),
    titleMedium = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.SemiBold,
        fontSize = 16.sp, lineHeight = 23.sp, letterSpacing = 0.sp),
    titleSmall = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.SemiBold,
        fontSize = 14.sp, lineHeight = 20.sp),
    bodyLarge = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.Normal,
        fontSize = 16.sp, lineHeight = 24.sp),
    bodyMedium = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.Normal,
        fontSize = 14.sp, lineHeight = 22.sp),
    bodySmall = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.Normal,
        fontSize = 12.sp, lineHeight = 18.sp),
    labelLarge = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.SemiBold,
        fontSize = 14.sp, lineHeight = 20.sp),
    labelMedium = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.SemiBold,
        fontSize = 12.sp, lineHeight = 17.sp, letterSpacing = 0.15.sp),
    labelSmall = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.SemiBold,
        fontSize = 11.sp, lineHeight = 15.sp, letterSpacing = 0.1.sp),
)

private val PremiumShapes = Shapes(
    extraSmall = RoundedCornerShape(6.dp),
    small = RoundedCornerShape(9.dp),
    medium = RoundedCornerShape(12.dp),
    large = RoundedCornerShape(16.dp),
    extraLarge = RoundedCornerShape(24.dp),
)

@Composable
fun SchoolDbTheme(
    darkTheme: Boolean = false,
    primaryColor: Color? = null,
    accentColor: Color? = null,
    content: @Composable () -> Unit,
) {
    val base = if (darkTheme) DarkColors else LightColors
    val primary = primaryColor ?: base.primary
    val accent = accentColor ?: if (primaryColor != null) primary else base.tertiary
    val foreground = if (darkTheme) Color(0xFF0B1220) else Color.White
    val colors = if (primaryColor == null && accentColor == null) base else base.copy(
        primary = primary, onPrimary = foreground,
        primaryContainer = lerp(primary, base.surface, if (darkTheme) .82f else .88f), onPrimaryContainer = primary,
        secondary = accent, onSecondary = foreground,
        secondaryContainer = lerp(accent, base.surface, if (darkTheme) .82f else .88f), onSecondaryContainer = accent,
        tertiary = accent, onTertiary = foreground,
        tertiaryContainer = lerp(accent, base.surface, if (darkTheme) .82f else .88f), onTertiaryContainer = accent,
    )
    MaterialTheme(
        colorScheme = colors,
        typography = PremiumTypography,
        shapes = PremiumShapes,
        content = { WorkspaceTheme(content = content) },
    )
}

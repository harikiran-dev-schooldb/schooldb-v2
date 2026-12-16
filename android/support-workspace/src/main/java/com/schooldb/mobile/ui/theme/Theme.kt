package com.schooldb.mobile.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

// Match the application tokens in src/app/globals.css and web rounded-xl/2xl cards.
private val RoyalBlue = Color(0xFF4338CA)
private val Ink = Color(0xFF0F172A)
private val Mist = Color(0xFFF3F5F8)
private val Ice = Color(0xFFEEF2FF)

private val LightColors = lightColorScheme(
    primary = RoyalBlue,
    onPrimary = Color.White,
    primaryContainer = Ice,
    onPrimaryContainer = Color(0xFF172D84),
    secondary = Color(0xFF172D84),
    onSecondary = Color.White,
    secondaryContainer = Ice,
    onSecondaryContainer = Color(0xFF172D84),
    tertiary = Color(0xFF075E59),
    tertiaryContainer = Color(0xFFE0F3F1),
    onTertiaryContainer = Color(0xFF075E59),
    background = Mist,
    onBackground = Ink,
    surface = Color.White,
    onSurface = Ink,
    surfaceContainerLowest = Color.White,
    surfaceContainerLow = Color(0xFFF9FAFF),
    surfaceContainer = Color(0xFFF1F3FA),
    surfaceContainerHigh = Color(0xFFEAEDF7),
    surfaceContainerHighest = Color(0xFFE4E8F4),
    surfaceVariant = Color(0xFFF0F3FA),
    onSurfaceVariant = Color(0xFF475569),
    outline = Color(0xFFCBD2E1),
    outlineVariant = Color(0xFFE2E8F0),
    error = Color(0xFFCF2D3A),
)

private val DarkColors = darkColorScheme(
    primary = Color(0xFFA9B4FF),
    onPrimary = Color(0xFF17205F),
    primaryContainer = Color(0xFF27336F),
    onPrimaryContainer = Color(0xFFE0E5FF),
    secondary = Color(0xFFD4BBFF),
    onSecondary = Color(0xFF38205F),
    secondaryContainer = Color(0xFF4A2D78),
    onSecondaryContainer = Color(0xFFF0E5FF),
    tertiary = Color(0xFF6EDBD1),
    tertiaryContainer = Color(0xFF163B40),
    onTertiaryContainer = Color(0xFF6EDBD1),
    background = Color(0xFF070B14),
    onBackground = Color(0xFFE7EBF5),
    surface = Color(0xFF0D1420),
    onSurface = Color(0xFFE7EBF5),
    surfaceContainerLowest = Color(0xFF080D16),
    surfaceContainerLow = Color(0xFF0D1420),
    surfaceContainer = Color(0xFF121B29),
    surfaceContainerHigh = Color(0xFF172231),
    surfaceContainerHighest = Color(0xFF1D2939),
    surfaceVariant = Color(0xFF172231),
    onSurfaceVariant = Color(0xFFA8B4C7),
    outline = Color(0xFF536078),
    outlineVariant = Color(0xFF273349),
    error = Color(0xFFFFB4AB),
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
    content: @Composable () -> Unit,
) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        typography = PremiumTypography,
        shapes = PremiumShapes,
        content = { WorkspaceTheme(content = content) },
    )
}

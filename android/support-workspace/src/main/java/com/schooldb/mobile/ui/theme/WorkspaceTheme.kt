package com.schooldb.mobile.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** Apple iOS Clean workspace palette — fixed signature iOS Blue & Graphite system across all roles. */
@Composable
fun WorkspaceTheme(content: @Composable () -> Unit) {
    val base = MaterialTheme.colorScheme
    val isDark = base.background.luminance() < .5f
    val colors = if (isDark) base.copy(
        primary = Color(0xFF0A84FF),
        onPrimary = Color.White,
        primaryContainer = Color(0xFF0A84FF).copy(alpha = 0.20f),
        onPrimaryContainer = Color(0xFF64B5FF),
        secondary = Color(0xFF5E5CE6),
        onSecondary = Color.White,
        secondaryContainer = Color(0xFF5E5CE6).copy(alpha = 0.22f),
        onSecondaryContainer = Color(0xFFB4B3FF),
        tertiary = Color(0xFF5E5CE6),
        onTertiary = Color.White,
        tertiaryContainer = Color(0xFF5E5CE6).copy(alpha = 0.22f),
        onTertiaryContainer = Color(0xFFB4B3FF),
        background = Color(0xFF000000),
        onBackground = Color.White,
        surface = Color(0xFF1C1C1E),
        onSurface = Color.White,
        surfaceContainerLowest = Color(0xFF000000),
        surfaceContainerLow = Color(0xFF242426),
        surfaceContainer = Color(0xFF2C2C2E),
        surfaceContainerHigh = Color(0xFF3A3A3C),
        surfaceVariant = Color(0xFF2C2C2E),
        onSurfaceVariant = Color(0xFF8E8E93),
        outline = Color(0xFF48484A),
        outlineVariant = Color(0xFF38383A),
        error = Color(0xFFFF453A),
        onError = Color.White,
    ) else base.copy(
        primary = Color(0xFF007AFF),
        onPrimary = Color.White,
        primaryContainer = Color(0xFFE8F2FF),
        onPrimaryContainer = Color(0xFF0055B3),
        secondary = Color(0xFF5856D6),
        onSecondary = Color.White,
        secondaryContainer = Color(0xFFEEEEFC),
        onSecondaryContainer = Color(0xFF3634A3),
        tertiary = Color(0xFF5856D6),
        onTertiary = Color.White,
        tertiaryContainer = Color(0xFFEEEEFC),
        onTertiaryContainer = Color(0xFF3634A3),
        background = Color(0xFFF2F2F7),
        onBackground = Color(0xFF000000),
        surface = Color.White,
        onSurface = Color(0xFF000000),
        surfaceContainerLowest = Color.White,
        surfaceContainerLow = Color(0xFFF2F2F7),
        surfaceContainer = Color(0xFFE5E5EA),
        surfaceContainerHigh = Color(0xFFD1D1D6),
        surfaceVariant = Color(0xFFE5E5EA),
        onSurfaceVariant = Color(0xFF6C6C70),
        outline = Color(0xFFC6C6C8),
        outlineVariant = Color(0xFFE5E5EA),
        error = Color(0xFFFF3B30),
        onError = Color.White,
    )
    val semantics = if (isDark) DarkSemanticColors else LightSemanticColors
    val type = MaterialTheme.typography
    CompositionLocalProvider(LocalSemanticColors provides semantics) {
        MaterialTheme(
            colorScheme = colors,
            shapes = Shapes(
                extraSmall = RoundedCornerShape(6.dp), small = RoundedCornerShape(10.dp),
                medium = RoundedCornerShape(12.dp), large = RoundedCornerShape(16.dp),
                extraLarge = RoundedCornerShape(22.dp),
            ),
            typography = type.copy(
                headlineSmall = type.headlineSmall.copy(fontSize = 24.sp, lineHeight = 30.sp, letterSpacing = (-0.5).sp),
                titleLarge = type.titleLarge.copy(fontSize = 20.sp, lineHeight = 25.sp, letterSpacing = (-0.3).sp),
                titleMedium = type.titleMedium.copy(fontSize = 16.sp, lineHeight = 22.sp, letterSpacing = (-0.2).sp),
                bodyMedium = type.bodyMedium.copy(lineHeight = 20.sp),
                labelSmall = type.labelSmall.copy(fontSize = 11.sp, lineHeight = 14.sp, letterSpacing = 0.1.sp),
            ),
            content = content,
        )
    }
}

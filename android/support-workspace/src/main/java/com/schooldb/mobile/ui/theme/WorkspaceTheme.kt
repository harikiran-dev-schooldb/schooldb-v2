package com.schooldb.mobile.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * Shared modern Material 3 workspace surface, shape, typography, and semantic layer.
 * Preserves school-specific primary and accent (secondary/tertiary) brand colors
 * provided by [SchoolDbTheme] and [SchoolBrandingTheme].
 */
@Composable
fun WorkspaceTheme(content: @Composable () -> Unit) {
    val base = MaterialTheme.colorScheme
    val isDark = base.background.luminance() < .5f
    val primary = base.primary
    val accent = base.tertiary
    val onPrimary = if (primary.luminance() > 0.45f) Color(0xFF0B1220) else Color.White
    val onAccent = if (accent.luminance() > 0.45f) Color(0xFF0B1220) else Color.White

    val surface = if (isDark) Color(0xFF141B29) else Color.White
    val background = if (isDark) Color(0xFF0A0F1A) else Color(0xFFF3F5F9)

    val colors = if (isDark) base.copy(
        primary = primary,
        onPrimary = onPrimary,
        primaryContainer = lerp(surface, primary, 0.24f),
        onPrimaryContainer = lerp(primary, Color.White, 0.45f),
        secondary = accent,
        onSecondary = onAccent,
        secondaryContainer = lerp(surface, accent, 0.22f),
        onSecondaryContainer = lerp(accent, Color.White, 0.42f),
        tertiary = accent,
        onTertiary = onAccent,
        tertiaryContainer = lerp(surface, accent, 0.22f),
        onTertiaryContainer = lerp(accent, Color.White, 0.42f),
        background = background,
        onBackground = Color(0xFFEBF0F9),
        surface = surface,
        onSurface = Color(0xFFEBF0F9),
        surfaceContainerLowest = Color(0xFF0B101C),
        surfaceContainerLow = Color(0xFF192233),
        surfaceContainer = Color(0xFF1E293D),
        surfaceContainerHigh = Color(0xFF26334A),
        surfaceContainerHighest = Color(0xFF2F3E59),
        surfaceVariant = Color(0xFF1E293D),
        onSurfaceVariant = Color(0xFFA3B1C8),
        outline = Color(0xFF475874),
        outlineVariant = Color(0xFF27344A),
        error = Color(0xFFF87171),
        onError = Color(0xFF2A0707),
    ) else base.copy(
        primary = primary,
        onPrimary = onPrimary,
        primaryContainer = lerp(surface, primary, 0.12f),
        onPrimaryContainer = lerp(primary, Color(0xFF0B1220), 0.28f),
        secondary = accent,
        onSecondary = onAccent,
        secondaryContainer = lerp(surface, accent, 0.12f),
        onSecondaryContainer = lerp(accent, Color(0xFF0B1220), 0.28f),
        tertiary = accent,
        onTertiary = onAccent,
        tertiaryContainer = lerp(surface, accent, 0.12f),
        onTertiaryContainer = lerp(accent, Color(0xFF0B1220), 0.28f),
        background = background,
        onBackground = Color(0xFF0F172A),
        surface = surface,
        onSurface = Color(0xFF0F172A),
        surfaceContainerLowest = Color.White,
        surfaceContainerLow = Color(0xFFF6F8FC),
        surfaceContainer = Color(0xFFEDF1F7),
        surfaceContainerHigh = Color(0xFFE2E8F0),
        surfaceContainerHighest = Color(0xFFD5DDE8),
        surfaceVariant = Color(0xFFEDF1F7),
        onSurfaceVariant = Color(0xFF526075),
        outline = Color(0xFF94A3B8),
        outlineVariant = Color(0xFFDCE3ED),
        error = Color(0xFFDC2626),
        onError = Color.White,
    )
    val baseSemantics = if (isDark) DarkSemanticColors else LightSemanticColors
    val semantics = baseSemantics.copy(
        info = baseSemantics.info.copy(
            accent = primary,
            container = lerp(surface, primary, if (isDark) 0.22f else 0.11f),
            onContainer = if (isDark) lerp(primary, Color.White, 0.45f) else lerp(primary, Color(0xFF0B1220), 0.28f),
            border = lerp(surface, primary, if (isDark) 0.40f else 0.26f),
        ),
    )
    val type = MaterialTheme.typography
    CompositionLocalProvider(LocalSemanticColors provides semantics) {
        MaterialTheme(
            colorScheme = colors,
            shapes = Shapes(
                extraSmall = RoundedCornerShape(6.dp),
                small = RoundedCornerShape(10.dp),
                medium = RoundedCornerShape(14.dp),
                large = RoundedCornerShape(20.dp),
                extraLarge = RoundedCornerShape(26.dp),
            ),
            typography = type.copy(
                headlineSmall = type.headlineSmall.copy(fontSize = 24.sp, lineHeight = 31.sp, letterSpacing = (-0.4).sp),
                titleLarge = type.titleLarge.copy(fontSize = 20.sp, lineHeight = 26.sp, letterSpacing = (-0.25).sp),
                titleMedium = type.titleMedium.copy(fontSize = 16.sp, lineHeight = 22.sp, letterSpacing = (-0.15).sp),
                bodyMedium = type.bodyMedium.copy(lineHeight = 21.sp),
                labelSmall = type.labelSmall.copy(fontSize = 11.sp, lineHeight = 15.sp, letterSpacing = 0.15.sp),
            ),
            content = content,
        )
    }
}

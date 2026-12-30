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

/** Unified Sapphire Ink & Porcelain workspace treatment shared by every role and both app entry points. */
@Composable
fun WorkspaceTheme(content: @Composable () -> Unit) {
    val base = MaterialTheme.colorScheme
    val isDark = base.background.luminance() < .5f
    // Preserve custom school branding colors (primary/tertiary/containers) from SchoolBrandingTheme!
    val colors = if (isDark) base.copy(
        background = Color(0xFF060A13),
        surface = Color(0xFF0E1626),
        surfaceContainerLowest = Color(0xFF090E1A),
        surfaceContainerLow = Color(0xFF131D30),
        surfaceContainer = Color(0xFF18243B),
        surfaceContainerHigh = Color(0xFF1F2D48),
        outline = Color(0xFF334155),
        outlineVariant = Color(0xFF1E293B),
    ) else base.copy(
        background = Color(0xFFF3F6FA),
        surface = Color.White,
        surfaceContainerLowest = Color.White,
        surfaceContainerLow = Color(0xFFF8FAFC),
        surfaceContainer = Color(0xFFEEF2F7),
        surfaceContainerHigh = Color(0xFFE5EBF3),
        outline = Color(0xFFCBD5E1),
        outlineVariant = Color(0xFFE2E8F0),
        onSurface = Color(0xFF0F172A),
        onSurfaceVariant = Color(0xFF475569),
        error = Color(0xFFDC2626),
    )
    val semantics = if (isDark) DarkSemanticColors else LightSemanticColors
    val type = MaterialTheme.typography
    CompositionLocalProvider(LocalSemanticColors provides semantics) {
        MaterialTheme(
            colorScheme = colors,
            shapes = Shapes(
                extraSmall = RoundedCornerShape(6.dp), small = RoundedCornerShape(10.dp),
                medium = RoundedCornerShape(14.dp), large = RoundedCornerShape(20.dp),
                extraLarge = RoundedCornerShape(26.dp),
            ),
            typography = type.copy(
                headlineSmall = type.headlineSmall.copy(fontSize = 24.sp, lineHeight = 30.sp, letterSpacing = (-0.6).sp),
                titleLarge = type.titleLarge.copy(fontSize = 20.sp, lineHeight = 26.sp, letterSpacing = (-0.3).sp),
                titleMedium = type.titleMedium.copy(fontSize = 16.sp, lineHeight = 22.sp, letterSpacing = (-0.15).sp),
                bodyMedium = type.bodyMedium.copy(lineHeight = 21.sp),
                labelSmall = type.labelSmall.copy(fontSize = 11.sp, lineHeight = 14.sp, letterSpacing = 0.2.sp),
            ),
            content = content,
        )
    }
}

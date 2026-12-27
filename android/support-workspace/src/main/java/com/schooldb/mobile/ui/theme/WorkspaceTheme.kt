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
    val colors = if (isDark) base else base.copy(
        primary = Color(0xFF2345C8), onPrimary = Color.White,
        background = Color(0xFFE5EAF2),
        surface = Color.White, surfaceContainerLow = Color(0xFFF6F8FC),
        surfaceContainer = Color(0xFFEBF0F6), surfaceContainerHigh = Color(0xFFDFE6F2),
        outline = Color(0xFFB2BFCF), outlineVariant = Color(0xFFC9D3E2),
        onSurface = Color(0xFF0B1220), onSurfaceVariant = Color(0xFF475569),
        primaryContainer = Color(0xFFDCE6FF), onPrimaryContainer = Color(0xFF172B7A),
        tertiary = Color(0xFF0F766E), tertiaryContainer = Color(0xFFCCFBF1),
        onTertiaryContainer = Color(0xFF0F766E), error = Color(0xFFB91C1C),
    )
    val semantics = if (isDark) DarkSemanticColors else LightSemanticColors
    val type = MaterialTheme.typography
    CompositionLocalProvider(LocalSemanticColors provides semantics) {
        MaterialTheme(
            colorScheme = colors,
            shapes = Shapes(
                extraSmall = RoundedCornerShape(6.dp), small = RoundedCornerShape(9.dp),
                medium = RoundedCornerShape(12.dp), large = RoundedCornerShape(16.dp),
                extraLarge = RoundedCornerShape(24.dp),
            ),
            typography = type.copy(
                headlineSmall = type.headlineSmall.copy(fontSize = 24.sp, lineHeight = 30.sp, letterSpacing = (-.5).sp),
                titleLarge = type.titleLarge.copy(fontSize = 20.sp, lineHeight = 27.sp),
                titleMedium = type.titleMedium.copy(fontSize = 16.sp, lineHeight = 23.sp),
                bodyMedium = type.bodyMedium.copy(lineHeight = 21.sp),
            ),
            content = content,
        )
    }
}

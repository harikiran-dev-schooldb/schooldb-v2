package com.schooldb.mobile.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** The current admin workspace treatment, shared by every role and both app entry points. */
@Composable
fun WorkspaceTheme(content: @Composable () -> Unit) {
    val base = MaterialTheme.colorScheme
    val colors = if (base.background.luminance() < .5f) base else base.copy(
        primary = Color(0xFF4F46E5), background = Color(0xFFF5F6FA),
        surface = Color.White, surfaceContainerLow = Color(0xFFF8F9FC),
        surfaceContainer = Color(0xFFF0F2F8), outlineVariant = Color(0xFFE8EBF2),
        onSurfaceVariant = Color(0xFF606C80), primaryContainer = Color(0xFFEEEDFF),
        onPrimaryContainer = Color(0xFF4338CA),
    )
    val type = MaterialTheme.typography
    MaterialTheme(
        colorScheme = colors,
        shapes = Shapes(
            extraSmall = RoundedCornerShape(8.dp), small = RoundedCornerShape(10.dp),
            medium = RoundedCornerShape(14.dp), large = RoundedCornerShape(20.dp),
            extraLarge = RoundedCornerShape(28.dp),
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

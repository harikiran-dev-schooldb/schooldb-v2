package com.schooldb.mobile.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Card
import androidx.compose.material3.CardColors
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CardElevation
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.unit.dp

/** Shared panel defaults for ERP and Support. Content and interaction stay with the caller. */
@Composable
fun WorkspacePanel(
    modifier: Modifier = Modifier,
    shape: Shape = RoundedCornerShape(20.dp),
    colors: CardColors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
    elevation: CardElevation = workspacePanelElevation(),
    border: BorderStroke? = BorderStroke(
        0.75.dp,
        if (MaterialTheme.colorScheme.surface.luminance() > 0.5f) {
            MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.85f)
        } else {
            MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.9f)
        },
    ),
    content: @Composable ColumnScope.() -> Unit,
) {
    Card(modifier = modifier, shape = shape, colors = colors, elevation = elevation,
        border = border, content = content)
}

/** Keep Material's enabled state, click semantics and interaction source. */
@Composable
fun WorkspacePanel(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    shape: Shape = RoundedCornerShape(20.dp),
    colors: CardColors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
    elevation: CardElevation = workspacePanelElevation(),
    border: BorderStroke? = BorderStroke(
        0.75.dp,
        if (MaterialTheme.colorScheme.surface.luminance() > 0.5f) {
            MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.85f)
        } else {
            MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.9f)
        },
    ),
    interactionSource: MutableInteractionSource? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    Card(onClick = onClick, modifier = modifier, enabled = enabled, shape = shape,
        colors = colors, elevation = elevation, border = border,
        interactionSource = interactionSource, content = content)
}

@Composable
private fun workspacePanelElevation(): CardElevation = CardDefaults.cardElevation(
    defaultElevation = if (MaterialTheme.colorScheme.surface.luminance() > 0.5f) 1.dp else 0.dp,
)

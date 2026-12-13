package com.schooldb.mobile.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp

internal data class WorkspaceDestination<T>(
    val key: T,
    val label: String,
    val icon: ImageVector,
    val badge: Int = 0,
)

/** One permission-aware navigation presentation for every role. Destinations are owned by the caller. */
@Composable
internal fun <T> WorkspaceNavigation(
    destinations: List<WorkspaceDestination<T>>,
    selected: T,
    onSelect: (T) -> Unit,
) {
    val haptic = LocalHapticFeedback.current
    val colors = MaterialTheme.colorScheme
    Surface(
        modifier = Modifier.fillMaxWidth(),
        color = colors.surface,
        border = BorderStroke(1.dp, colors.outlineVariant),
    ) {
        Row(
            Modifier.fillMaxWidth().selectableGroup().navigationBarsPadding()
                .padding(horizontal = 8.dp, vertical = 4.dp),
            horizontalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            destinations.forEach { item ->
                val active = selected == item.key
                Column(
                    Modifier.weight(1f).clip(RoundedCornerShape(14.dp))
                        .selectable(selected = active, role = Role.Tab) {
                            if (!active) {
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                onSelect(item.key)
                            }
                        }.heightIn(min = 56.dp).padding(vertical = 4.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center,
                ) {
                    Box(
                        Modifier.size(width = 48.dp, height = 30.dp)
                            .background(if (active) colors.primaryContainer else colors.surface, MaterialTheme.shapes.medium),
                        contentAlignment = Alignment.Center,
                    ) {
                        BadgedBox(badge = {
                            if (item.badge > 0) Badge { Text(if (item.badge > 99) "99+" else item.badge.toString()) }
                        }) {
                            Icon(item.icon, contentDescription = null, tint = if (active) colors.onPrimaryContainer else colors.onSurfaceVariant, modifier = Modifier.size(21.dp))
                        }
                    }
                    Spacer(Modifier.height(3.dp))
                    Text(item.label, modifier = Modifier.fillMaxWidth(), color = if (active) colors.primary else colors.onSurfaceVariant,
                        style = MaterialTheme.typography.labelSmall, textAlign = TextAlign.Center,
                        fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                        maxLines = 2, overflow = TextOverflow.Ellipsis)
                }
            }
        }
    }
}

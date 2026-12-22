package com.schooldb.mobile.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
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

data class WorkspaceDestination<T>(
    val key: T,
    val label: String,
    val icon: ImageVector,
    val badge: Int = 0,
    val activeIcon: ImageVector? = null,
)

/** One permission-aware navigation presentation for every role. Destinations are owned by the caller. */
@Composable
fun <T> WorkspaceNavigation(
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
                .padding(horizontal = 10.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            destinations.forEach { item ->
                val active = selected == item.key
                val tabShape = MaterialTheme.shapes.medium
                val textColor = if (active) colors.onPrimary else colors.onSurfaceVariant
                val border = if (active) Modifier else Modifier.border(0.dp, colors.surface, tabShape)
                Column(
                    Modifier.weight(1f).clip(tabShape)
                        .background(if (active) colors.primary else colors.surface)
                        .then(border)
                        .selectable(selected = active, role = Role.Tab) {
                            if (!active) {
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                onSelect(item.key)
                            }
                        }.heightIn(min = 56.dp).padding(horizontal = 2.dp, vertical = 6.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center,
                ) {
                    Box(
                        Modifier.heightIn(min = 24.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        BadgedBox(badge = {
                            if (item.badge > 0) Badge { Text(if (item.badge > 99) "99+" else item.badge.toString()) }
                        }) {
                            Icon(
                                if (active) item.activeIcon ?: item.icon else item.icon,
                                contentDescription = null,
                                tint = textColor,
                                modifier = Modifier.size(if (active) 22.dp else 21.dp),
                            )
                        }
                    }
                    Spacer(Modifier.height(4.dp))
                    Text(item.label, modifier = Modifier.fillMaxWidth(), color = textColor,
                        style = MaterialTheme.typography.labelSmall, textAlign = TextAlign.Center,
                        fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                        maxLines = 2, overflow = TextOverflow.Ellipsis)
                }
            }
        }
    }
}

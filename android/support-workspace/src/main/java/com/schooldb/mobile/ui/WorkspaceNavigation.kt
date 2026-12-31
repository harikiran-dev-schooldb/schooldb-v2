package com.schooldb.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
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
        shadowElevation = 0.dp,
        tonalElevation = 0.dp,
    ) {
        Column(Modifier.fillMaxWidth().navigationBarsPadding()) {
            HorizontalDivider(thickness = 0.5.dp, color = colors.outlineVariant)
            Row(
                Modifier.fillMaxWidth().heightIn(min = 64.dp).selectableGroup().padding(horizontal = 4.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                destinations.forEach { item ->
                    val active = selected == item.key
                    val iconTint = if (active) colors.primary else colors.onSurfaceVariant
                    val labelColor = if (active) colors.primary else colors.onSurfaceVariant
                    Column(
                        Modifier.weight(1f).heightIn(min = 52.dp)
                            .selectable(selected = active, role = Role.Tab) {
                                if (!active) {
                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    onSelect(item.key)
                                }
                            },
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center,
                    ) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(3.dp),
                        ) {
                            Box(
                                modifier = Modifier
                                    .background(
                                        if (active) colors.primaryContainer else Color.Transparent,
                                        androidx.compose.foundation.shape.CircleShape,
                                    )
                                    .padding(horizontal = 14.dp, vertical = 4.dp),
                                contentAlignment = Alignment.Center,
                            ) {
                                BadgedBox(badge = {
                                    if (item.badge > 0) {
                                        Badge(modifier = Modifier.offset(x = 8.dp, y = (-4).dp)) {
                                            Text(if (item.badge > 99) "99+" else item.badge.toString())
                                        }
                                    }
                                }) {
                                    Icon(
                                        if (active) item.activeIcon ?: item.icon else item.icon,
                                        contentDescription = null,
                                        tint = iconTint,
                                        modifier = Modifier.size(20.dp),
                                    )
                                }
                            }
                            Text(
                                item.label,
                                color = labelColor,
                                style = MaterialTheme.typography.labelSmall,
                                textAlign = TextAlign.Center,
                                fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }
            }
        }
    }
}

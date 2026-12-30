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
    val isLight = colors.surface.luminance() > 0.5f
    Surface(
        modifier = Modifier.fillMaxWidth(),
        color = colors.surface,
        shadowElevation = if (isLight) 4.dp else 0.dp,
        tonalElevation = 0.dp,
    ) {
        Column(Modifier.fillMaxWidth().navigationBarsPadding()) {
            HorizontalDivider(thickness = 0.75.dp, color = colors.outlineVariant.copy(alpha = 0.75f))
            Row(
                Modifier.fillMaxWidth().height(66.dp).selectableGroup().padding(horizontal = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                destinations.forEach { item ->
                    val active = selected == item.key
                    val pillColor = if (active) colors.primary.copy(alpha = if (isLight) 0.12f else 0.22f) else Color.Transparent
                    val iconTint = if (active) colors.primary else colors.onSurfaceVariant.copy(alpha = 0.72f)
                    val labelColor = if (active) colors.primary else colors.onSurfaceVariant.copy(alpha = 0.72f)
                    Column(
                        Modifier.weight(1f).fillMaxHeight()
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
                            modifier = Modifier.padding(vertical = 4.dp),
                        ) {
                            Box(
                                Modifier
                                    .background(pillColor, androidx.compose.foundation.shape.CircleShape)
                                    .padding(horizontal = 16.dp, vertical = 5.dp),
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
                                        contentDescription = item.label,
                                        tint = iconTint,
                                        modifier = Modifier.size(if (active) 21.dp else 20.dp),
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

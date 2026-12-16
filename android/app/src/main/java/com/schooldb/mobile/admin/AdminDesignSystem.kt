package com.schooldb.mobile.admin

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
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
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.composables.icons.lucide.ArrowRight
import com.composables.icons.lucide.Lucide

/** Scoped to the admin route, including its forms and detail destinations. */
@Composable
internal fun AdminWorkspaceTheme(content: @Composable () -> Unit) {
    val base = MaterialTheme.colorScheme
    val dark = base.background.luminance() < .5f
    val colors = if (dark) base else base.copy(
        primary = Color(0xFF4F46E5), background = Color(0xFFF5F6FA),
        surface = Color.White, surfaceContainerLow = Color(0xFFF8F9FC),
        surfaceContainer = Color(0xFFF0F2F8), outlineVariant = Color(0xFFE8EBF2),
        onSurfaceVariant = Color(0xFF606C80), primaryContainer = Color(0xFFEEEDFF),
        onPrimaryContainer = Color(0xFF4338CA),
    )
    val type = MaterialTheme.typography
    MaterialTheme(colorScheme = colors, shapes = Shapes(
        extraSmall = RoundedCornerShape(8.dp), small = RoundedCornerShape(10.dp),
        medium = RoundedCornerShape(14.dp), large = RoundedCornerShape(20.dp),
        extraLarge = RoundedCornerShape(28.dp),
    ), typography = type.copy(
        headlineSmall = type.headlineSmall.copy(fontSize = 24.sp, lineHeight = 30.sp, letterSpacing = (-.5).sp),
        titleLarge = type.titleLarge.copy(fontSize = 20.sp, lineHeight = 27.sp),
        titleMedium = type.titleMedium.copy(fontSize = 16.sp, lineHeight = 23.sp),
        bodyMedium = type.bodyMedium.copy(lineHeight = 21.sp),
    ), content = content)
}

@Composable
internal fun AdminCard(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    val light = MaterialTheme.colorScheme.surface.luminance() > 0.5f
    Surface(modifier, shape = MaterialTheme.shapes.large,
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        shadowElevation = if (light) 1.dp else 0.dp) { Column(content = content) }
}

@Composable
internal fun AdminHeading(title: String, description: String? = null, modifier: Modifier = Modifier, divider: Boolean = false) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(title, Modifier.semantics { heading() }, style = MaterialTheme.typography.titleMedium)
        if (!description.isNullOrBlank()) Text(description, style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant)
        if (divider) Spacer(Modifier.height(4.dp))
    }
}

@Composable
internal fun AdminBadge(label: String, modifier: Modifier = Modifier, isError: Boolean = false) {
    val colors = MaterialTheme.colorScheme
    val tone = when {
        isError || label.uppercase() in setOf("FAIL", "OVERDUE", "REJECTED", "CANCELLED", "ABSENT") -> colors.error
        label.uppercase() in setOf("PAID", "ACTIVE", "APPROVED", "COMPLETED", "PRESENT", "PASS", "RESOLVED") -> if (colors.surface.luminance() > .5f) Color(0xFF087F66) else Color(0xFF6EDBD1)
        label.uppercase() in setOf("PENDING", "OPEN", "UPCOMING", "IN PROGRESS") -> if (colors.surface.luminance() > .5f) Color(0xFF986109) else Color(0xFFF4CC7C)
        else -> colors.primary
    }
    Surface(modifier, shape = RoundedCornerShape(7.dp), color = tone.copy(alpha = .09f), contentColor = tone) {
        Text(label, Modifier.padding(horizontal = 8.dp, vertical = 5.dp), style = MaterialTheme.typography.labelSmall)
    }
}

@Composable
internal fun AdminMetric(label: String, value: String, modifier: Modifier = Modifier, description: String? = null,
    icon: ImageVector? = null, accent: Color = MaterialTheme.colorScheme.primary) {
    AdminCard(modifier) {
        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(Modifier.size(4.dp, 16.dp).background(accent, RoundedCornerShape(2.dp)))
                Text(label, Modifier.weight(1f), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                if (icon != null) Icon(icon, null, Modifier.size(18.dp), tint = accent)
            }
            Text(value, style = MaterialTheme.typography.headlineSmall.copy(fontFeatureSettings = "tnum"))
            if (!description.isNullOrBlank()) Text(description, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
internal fun AdminActionRow(
    icon: ImageVector,
    title: String,
    description: String,
    accent: Color = MaterialTheme.colorScheme.primary,
    onClick: () -> Unit,
) {
    val haptic = LocalHapticFeedback.current
    val containerColor = if (accent == MaterialTheme.colorScheme.primary) MaterialTheme.colorScheme.primaryContainer
        else accent.copy(alpha = 0.12f)
    Row(Modifier.fillMaxWidth().clickable(role = Role.Button) {
        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
        onClick()
    }.heightIn(min = 72.dp)
        .padding(16.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Surface(shape = RoundedCornerShape(12.dp), color = containerColor) {
            Icon(icon, null, Modifier.padding(11.dp).size(20.dp), tint = accent)
        }
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(title, style = MaterialTheme.typography.titleSmall)
            if (description.isNotBlank()) Text(description, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Icon(Lucide.ArrowRight, null, Modifier.size(16.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
internal fun <T> AdminNavigation(destinations: List<com.schooldb.mobile.ui.WorkspaceDestination<T>>, selected: T, onSelect: (T) -> Unit) {
    val haptic = LocalHapticFeedback.current
    Column(Modifier.fillMaxWidth()) {
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        NavigationBar(containerColor = MaterialTheme.colorScheme.surface, tonalElevation = 0.dp) {
            destinations.forEach { destination ->
                NavigationBarItem(
                    selected = selected == destination.key,
                    onClick = {
                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        onSelect(destination.key)
                    },
                    icon = {
                        BadgedBox(
                            badge = {
                                if (destination.badge > 0) {
                                    Badge(modifier = Modifier.offset(x = 8.dp, y = (-4).dp)) {
                                        Text(if (destination.badge > 99) "99+" else destination.badge.toString())
                                    }
                                }
                            },
                        ) {
                            Icon(destination.icon, null, Modifier.size(22.dp))
                        }
                    },
                    label = { Text(destination.label, style = MaterialTheme.typography.labelSmall) },
                    colors = NavigationBarItemDefaults.colors(
                        indicatorColor = MaterialTheme.colorScheme.primaryContainer,
                        selectedIconColor = MaterialTheme.colorScheme.primary,
                        selectedTextColor = MaterialTheme.colorScheme.primary,
                    ),
                )
            }
        }
    }
}

@Composable
internal fun AdminRootHeader(schoolName: String, schoolLogoUrl: String?, title: String,
    modifier: Modifier = Modifier, actions: @Composable BoxScope.() -> Unit = {}) {
    Surface(modifier.fillMaxWidth(), color = MaterialTheme.colorScheme.surface) {
        Column {
            Column(Modifier.statusBarsPadding().padding(horizontal = 18.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    com.schooldb.mobile.ui.SchoolLogo(schoolName, schoolLogoUrl, size = 28.dp)
                    Text(schoolName, Modifier.weight(1f), style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1,
                        overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis)
                }
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(title, Modifier.weight(1f).semantics { heading() }, style = MaterialTheme.typography.headlineSmall)
                    Box(contentAlignment = Alignment.Center, content = actions)
                }
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        }
    }
}

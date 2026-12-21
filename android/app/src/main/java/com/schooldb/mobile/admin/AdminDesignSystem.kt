package com.schooldb.mobile.admin

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.composables.icons.lucide.ArrowRight
import com.composables.icons.lucide.Lucide

/** Scoped to the admin route, including its forms and detail destinations. */
@Composable
internal fun AdminWorkspaceTheme(content: @Composable () -> Unit) {
    com.schooldb.mobile.ui.theme.WorkspaceTheme(content = content)
}

@Composable
internal fun AdminCard(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    com.schooldb.mobile.ui.WorkspacePanel(modifier = modifier, content = content)
}

/** Hairline inset divider aligned to text columns inside grouped list cards. */
@Composable
internal fun AdminInsetDivider(startIndent: Dp = 66.dp, endIndent: Dp = 16.dp) {
    HorizontalDivider(
        modifier = Modifier.padding(start = startIndent, end = endIndent),
        thickness = 0.75.dp,
        color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.65f),
    )
}

/** Animated shimmer brush for calm skeleton loading placeholders. */
@Composable
internal fun rememberAdminShimmerBrush(): Brush {
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f
    val base = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = if (isLight) 0.55f else 0.45f)
    val highlight = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = if (isLight) 0.92f else 0.78f)
    val transition = rememberInfiniteTransition(label = "adminShimmer")
    val translateX by transition.animateFloat(
        initialValue = 0f,
        targetValue = 900f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1150, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "adminShimmerX",
    )
    return Brush.linearGradient(
        colors = listOf(base, highlight, base),
        start = Offset(translateX - 300f, 0f),
        end = Offset(translateX, 180f),
    )
}

@Composable
internal fun AdminMetricSkeletonRow(modifier: Modifier = Modifier) {
    val brush = rememberAdminShimmerBrush()
    Row(modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        repeat(2) {
            Surface(
                modifier = Modifier.weight(1f),
                shape = MaterialTheme.shapes.large,
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f)),
            ) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Box(Modifier.size(28.dp).clip(RoundedCornerShape(8.dp)).background(brush))
                        Box(Modifier.width(72.dp).height(12.dp).clip(RoundedCornerShape(6.dp)).background(brush))
                    }
                    Box(Modifier.width(96.dp).height(24.dp).clip(RoundedCornerShape(8.dp)).background(brush))
                    Box(Modifier.width(110.dp).height(11.dp).clip(RoundedCornerShape(5.dp)).background(brush))
                }
            }
        }
    }
}

@Composable
internal fun AdminListSkeletonCard(rows: Int = 4, modifier: Modifier = Modifier) {
    val brush = rememberAdminShimmerBrush()
    AdminCard(modifier.fillMaxWidth()) {
        repeat(rows) { index ->
            if (index > 0) AdminInsetDivider()
            Row(
                Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Box(Modifier.size(38.dp).clip(RoundedCornerShape(10.dp)).background(brush))
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Box(Modifier.fillMaxWidth(0.62f).height(13.dp).clip(RoundedCornerShape(6.dp)).background(brush))
                    Box(Modifier.fillMaxWidth(0.42f).height(10.dp).clip(RoundedCornerShape(5.dp)).background(brush))
                }
                Box(Modifier.width(56.dp).height(16.dp).clip(RoundedCornerShape(6.dp)).background(brush))
            }
        }
    }
}

@Composable
internal fun AdminHeading(title: String, description: String? = null, modifier: Modifier = Modifier, divider: Boolean = false) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(3.dp)) {
        Text(
            title,
            Modifier.semantics { heading() },
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.Bold,
        )
        if (!description.isNullOrBlank()) {
            Text(
                description,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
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
        Text(label, Modifier.padding(horizontal = 8.dp, vertical = 4.dp), style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
internal fun AdminMetric(label: String, value: String, modifier: Modifier = Modifier, description: String? = null,
    icon: ImageVector? = null, accent: Color = MaterialTheme.colorScheme.primary) {
    com.schooldb.mobile.ui.WorkspaceMetric(
        label = label,
        value = value,
        modifier = modifier,
        description = description,
        icon = icon,
        accent = accent,
    )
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
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f
    val containerColor = accent.copy(alpha = if (isLight) 0.11f else 0.22f)
    Row(
        Modifier
            .fillMaxWidth()
            .clickable(role = Role.Button) {
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                onClick()
            }
            .heightIn(min = 66.dp)
            .padding(horizontal = 16.dp, vertical = 13.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Surface(modifier = Modifier.size(38.dp), shape = RoundedCornerShape(11.dp), color = containerColor) {
            Box(contentAlignment = Alignment.Center) {
                Icon(icon, null, Modifier.size(18.dp), tint = accent)
            }
        }
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(
                title,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            if (description.isNotBlank()) {
                Text(
                    description,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
        Icon(
            Lucide.ArrowRight,
            null,
            Modifier.size(15.dp),
            tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.65f),
        )
    }
}

@Composable
internal fun <T> AdminNavigation(
    destinations: List<com.schooldb.mobile.ui.WorkspaceDestination<T>>,
    selected: T,
    onSelect: (T) -> Unit,
) {
    val haptic = LocalHapticFeedback.current
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f
    val primary = MaterialTheme.colorScheme.primary
    val inactiveColor = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.76f)
    Surface(
        modifier = Modifier.fillMaxWidth(),
        color = MaterialTheme.colorScheme.surface,
        shadowElevation = 10.dp,
        tonalElevation = 0.dp,
    ) {
        Column(Modifier.fillMaxWidth().navigationBarsPadding()) {
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.65f))
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(64.dp)
                    .padding(horizontal = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                destinations.forEach { destination ->
                    val isSelected = selected == destination.key
                    val pillColor = if (isSelected) {
                        primary.copy(alpha = if (isLight) 0.11f else 0.24f)
                    } else Color.Transparent
                    val contentColor = if (isSelected) primary else inactiveColor
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight()
                            .clickable(role = Role.Tab) {
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                onSelect(destination.key)
                            },
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Box(
                            modifier = Modifier
                                .width(if (isSelected) 24.dp else 0.dp)
                                .height(2.5.dp)
                                .background(
                                    color = if (isSelected) primary else Color.Transparent,
                                    shape = RoundedCornerShape(bottomStart = 3.dp, bottomEnd = 3.dp),
                                ),
                        )
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(3.dp),
                            modifier = Modifier.padding(bottom = 6.dp),
                        ) {
                            Box(
                                modifier = Modifier
                                    .background(pillColor, RoundedCornerShape(12.dp))
                                    .padding(horizontal = 14.dp, vertical = 5.dp),
                                contentAlignment = Alignment.Center,
                            ) {
                                BadgedBox(
                                    badge = {
                                        if (destination.badge > 0) {
                                            Badge(modifier = Modifier.offset(x = 8.dp, y = (-4).dp)) {
                                                Text(if (destination.badge > 99) "99+" else destination.badge.toString())
                                            }
                                        }
                                    },
                                ) {
                                    Icon(
                                        destination.icon,
                                        contentDescription = destination.label,
                                        modifier = Modifier.size(if (isSelected) 21.dp else 20.dp),
                                        tint = contentColor,
                                    )
                                }
                            }
                            Text(
                                text = destination.label,
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                color = contentColor,
                                maxLines = 1,
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
internal fun AdminRootHeader(
    schoolName: String,
    schoolLogoUrl: String?,
    title: String,
    modifier: Modifier = Modifier,
    academicYear: String? = null,
    actions: @Composable BoxScope.() -> Unit = {},
) {
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f
    val primary = MaterialTheme.colorScheme.primary
    val headerBrush = androidx.compose.ui.graphics.Brush.verticalGradient(
        colors = if (isLight) {
            listOf(primary.copy(alpha = 0.06f), MaterialTheme.colorScheme.surface)
        } else {
            listOf(MaterialTheme.colorScheme.surfaceContainerHigh, MaterialTheme.colorScheme.surface)
        },
    )
    Surface(
        modifier = modifier.fillMaxWidth(),
        color = MaterialTheme.colorScheme.surface,
        shadowElevation = 2.dp,
    ) {
        Column(Modifier.fillMaxWidth().background(headerBrush)) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = MaterialTheme.colorScheme.surface,
                    shadowElevation = 2.dp,
                    border = BorderStroke(1.dp, primary.copy(alpha = if (isLight) 0.22f else 0.35f)),
                    modifier = Modifier.size(42.dp),
                ) {
                    Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(4.dp)) {
                        com.schooldb.mobile.ui.SchoolLogo(schoolName, schoolLogoUrl, size = 32.dp)
                    }
                }
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(2.dp),
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Text(
                            text = schoolName.uppercase(),
                            modifier = Modifier.weight(1f, fill = false),
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = primary,
                            maxLines = 1,
                            overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis,
                        )
                        if (!academicYear.isNullOrBlank()) {
                            Surface(
                                shape = RoundedCornerShape(6.dp),
                                color = primary.copy(alpha = if (isLight) 0.10f else 0.24f),
                            ) {
                                Text(
                                    text = academicYear,
                                    modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp),
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.SemiBold,
                                    color = primary,
                                    maxLines = 1,
                                )
                            }
                        }
                    }
                    Text(
                        text = title,
                        modifier = Modifier.semantics { heading() },
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.ExtraBold,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 1,
                        overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis,
                    )
                }
                Box(contentAlignment = Alignment.Center, content = actions)
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.65f))
        }
    }
}

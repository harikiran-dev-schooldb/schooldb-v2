package com.schooldb.mobile.ui.notifications

import com.schooldb.mobile.ui.WorkspaceFilterChip
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import com.schooldb.mobile.ui.WorkspaceHeading
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.composables.icons.lucide.Bell
import com.composables.icons.lucide.CalendarCheck
import com.composables.icons.lucide.ChevronDown
import com.composables.icons.lucide.ChevronUp
import com.composables.icons.lucide.ClipboardCheck
import com.composables.icons.lucide.GraduationCap
import com.composables.icons.lucide.Lucide
import java.time.Instant
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

enum class NotificationFilter(val label: String) {
    ALL("All"),
    UNREAD("Unread"),
    IMPORTANT("Important"),
}

data class PremiumNotificationData(
    val id: String,
    val title: String,
    val body: String,
    val category: String,
    val priority: String,
    val target: String,
    val publishedAt: String,
    val read: Boolean,
)

fun PremiumNotificationData.matches(filter: NotificationFilter) = when (filter) {
    NotificationFilter.ALL -> true
    NotificationFilter.UNREAD -> !read
    NotificationFilter.IMPORTANT -> priority == "URGENT" || category in setOf(
        "LEAVE_REQUEST", "ATTENDANCE", "FEES", "EXAM", "RESULTS",
    )
}

private data class CategoryStyle(val icon: ImageVector, val light: Color, val dark: Color)

@Composable
private fun categoryStyle(category: String): CategoryStyle {
    val colors = MaterialTheme.colorScheme
    val icon = when {
        category.contains("LEAVE") -> Lucide.CalendarCheck
        category.contains("ATTENDANCE") -> Lucide.ClipboardCheck
        category.contains("EXAM") || category.contains("RESULT") -> Lucide.GraduationCap
        else -> Lucide.Bell
    }
    val accent = if (category.contains("LEAVE") || category.contains("ATTENDANCE")) colors.tertiary else colors.primary
    return CategoryStyle(icon, accent, accent)
}

@Composable
fun PremiumNotificationFilters(
    selected: NotificationFilter,
    unreadCount: Int,
    onSelect: (NotificationFilter) -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        NotificationFilter.entries.forEach { filter ->
            WorkspaceFilterChip(
                selected = selected == filter,
                onClick = { onSelect(filter) },
                label = {
                    Text(
                        if (filter == NotificationFilter.UNREAD && unreadCount > 0) {
                            "${filter.label}  $unreadCount"
                        } else filter.label,
                    )
                },
                shape = MaterialTheme.shapes.medium,
            )
        }
    }
}

@Composable
fun PremiumNotificationCard(
    item: PremiumNotificationData,
    expanded: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val style = categoryStyle(item.category)
    val dark = MaterialTheme.colorScheme.background.red < .2f
    val colors = MaterialTheme.colorScheme
    val urgent = item.priority == "URGENT"
    val accent = if (dark) style.dark else style.light
    val container = when {
        urgent && !item.read -> colors.error.copy(alpha = if (dark) .13f else .06f)
        !item.read -> androidx.compose.ui.graphics.lerp(colors.surface, colors.primary, if (dark) .10f else .045f)
        else -> colors.surface
    }

    Surface(
        onClick = onClick,
        modifier = modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        color = container,
        border = BorderStroke(
            1.dp,
            when {
                urgent && !item.read -> colors.error.copy(alpha = .28f)
                !item.read -> colors.primary.copy(alpha = .24f)
                else -> colors.outlineVariant.copy(alpha = .78f)
            },
        ),
        tonalElevation = 0.dp,
    ) {
        Box {
            Row(
                Modifier.fillMaxWidth().padding(horizontal = 15.dp, vertical = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(13.dp),
            ) {
                com.schooldb.mobile.ui.PremiumIconBadge(
                    icon = style.icon,
                    accent = accent,
                    size = 40.dp,
                    iconSize = 19.dp,
                    cornerRadius = 11.dp,
                )
                Column(Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            item.title,
                            modifier = Modifier.weight(1f),
                            color = MaterialTheme.colorScheme.onSurface,
                            fontSize = 15.sp,
                            lineHeight = 20.sp,
                            fontWeight = if (item.read) FontWeight.SemiBold else FontWeight.Bold,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                        if (!item.read) {
                            Spacer(Modifier.width(9.dp))
                            Box(Modifier.size(8.dp).background(if (urgent) colors.error else accent, CircleShape))
                        }
                    }
                    Spacer(Modifier.height(5.dp))
                    Text(
                        item.body,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        fontSize = 13.sp,
                        lineHeight = 19.sp,
                        maxLines = if (expanded) Int.MAX_VALUE else 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Spacer(Modifier.height(10.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            item.category.notificationLabel(),
                            color = accent,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = .3.sp,
                        )
                        Text("  •  ${notificationTime(item.publishedAt)}", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 10.sp)
                        if (urgent) {
                            Text("  •  URGENT", color = colors.error, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                    if (expanded && item.target.isNotBlank()) {
                        Text(
                            "For ${item.target}",
                            modifier = Modifier.padding(top = 5.dp),
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            fontSize = 10.sp,
                        )
                    }
                }
            }
        }
    }
}

@Composable
internal fun StudentInboxRow(
    item: PremiumNotificationData,
    expanded: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = MaterialTheme.colorScheme
    val style = categoryStyle(item.category)
    val accent = if (colors.surface.luminance() < .4f) style.dark else style.light
    val urgent = item.priority == "URGENT"
    Surface(
        onClick = onClick,
        modifier = modifier.fillMaxWidth().semantics {
            stateDescription = if (item.read) "Read" else "Unread"
        },
        shape = MaterialTheme.shapes.large,
        color = colors.surface,
        border = BorderStroke(1.dp, colors.outlineVariant),
    ) {
        Row(Modifier.fillMaxWidth().padding(13.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Surface(
                shape = MaterialTheme.shapes.medium,
                color = accent.copy(alpha = .10f),
                modifier = Modifier.size(36.dp),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(style.icon, null, tint = accent, modifier = Modifier.size(18.dp))
                }
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(item.category.notificationLabel(), style = MaterialTheme.typography.labelSmall, color = colors.onSurfaceVariant)
                    if (urgent) Text("Urgent", style = MaterialTheme.typography.labelSmall, color = colors.error)
                }
                Text(
                    item.title,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = if (item.read) FontWeight.Medium else FontWeight.Bold,
                    maxLines = if (expanded) Int.MAX_VALUE else 2,
                    overflow = TextOverflow.Ellipsis,
                )
                Text(
                    item.body,
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.onSurfaceVariant,
                    maxLines = if (expanded) Int.MAX_VALUE else 2,
                    overflow = TextOverflow.Ellipsis,
                )
                if (expanded && item.target.isNotBlank()) {
                    Text("For ${item.target}", style = MaterialTheme.typography.labelSmall, color = colors.onSurfaceVariant)
                }
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Icon(if (expanded) Lucide.ChevronUp else Lucide.ChevronDown, null,
                    tint = colors.onSurfaceVariant, modifier = Modifier.size(16.dp))
                if (!item.read) Box(Modifier.size(7.dp).background(if (urgent) colors.error else colors.primary, CircleShape))
            }
        }
    }
}

@Composable
internal fun StudentInboxDay(label: String, modifier: Modifier = Modifier) {
    Row(modifier, horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(
            label,
            Modifier.semantics { heading() },
            color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.78f),
            style = MaterialTheme.typography.labelMedium,
            fontWeight = FontWeight.SemiBold,
        )
        androidx.compose.material3.HorizontalDivider(Modifier.weight(1f), color = MaterialTheme.colorScheme.outlineVariant)
    }
}

@Composable
fun NotificationDayHeading(label: String, modifier: Modifier = Modifier) {
    WorkspaceHeading(label, modifier = modifier.padding(top = 8.dp), divider = true)
}

@Composable
fun PremiumNotificationEmpty(filter: NotificationFilter, modifier: Modifier = Modifier) {
    Column(
        modifier.fillMaxWidth().padding(vertical = 58.dp, horizontal = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Surface(shape = CircleShape, color = MaterialTheme.colorScheme.surfaceVariant, modifier = Modifier.size(62.dp)) {
            Box(contentAlignment = Alignment.Center) {
                Icon(Lucide.Bell, contentDescription = null, modifier = Modifier.size(27.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        Spacer(Modifier.height(15.dp))
        Text(
            if (filter == NotificationFilter.UNREAD) "You’re all caught up" else "No notifications here",
            fontWeight = FontWeight.Bold,
            fontSize = 17.sp,
        )
        Text(
            if (filter == NotificationFilter.ALL) "School updates will appear here." else "Try another notification filter.",
            modifier = Modifier.padding(top = 4.dp),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            fontSize = 13.sp,
        )
    }
}

fun notificationDay(publishedAt: String): String {
    val date = notificationInstant(publishedAt).atZone(ZoneId.systemDefault()).toLocalDate()
    val today = LocalDate.now()
    return when (date) {
        today -> "Today"
        today.minusDays(1) -> "Yesterday"
        else -> date.format(DateTimeFormatter.ofPattern("EEEE, d MMM", Locale.getDefault()))
    }
}

private fun notificationTime(publishedAt: String): String {
    val value = notificationInstant(publishedAt).atZone(ZoneId.systemDefault())
    return if (value.toLocalDate() == LocalDate.now()) {
        value.format(DateTimeFormatter.ofPattern("h:mm a", Locale.getDefault()))
    } else {
        value.format(DateTimeFormatter.ofPattern("d MMM", Locale.getDefault()))
    }
}

private fun notificationInstant(value: String): Instant = runCatching {
    Instant.parse(value)
}.recoverCatching {
    OffsetDateTime.parse(value).toInstant()
}.getOrDefault(Instant.EPOCH)

private fun String.notificationLabel() = replace('_', ' ').lowercase(Locale.getDefault())
    .split(' ').joinToString(" ") { it.replaceFirstChar(Char::uppercase) }

package com.schooldb.mobile.admin

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.composables.icons.lucide.Activity
import com.composables.icons.lucide.ArrowRight
import com.composables.icons.lucide.BadgeIndianRupee
import com.composables.icons.lucide.CalendarCheck
import com.composables.icons.lucide.CalendarDays
import com.composables.icons.lucide.CircleAlert
import com.composables.icons.lucide.ClipboardCheck
import com.composables.icons.lucide.GraduationCap
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.Megaphone
import com.composables.icons.lucide.MessageSquareText
import com.composables.icons.lucide.UserRoundPlus
import com.schooldb.mobile.teacher.MobileContext
import com.schooldb.mobile.ui.PremiumIconBadge
import com.schooldb.mobile.ui.SchoolDbNavIcons
import java.text.NumberFormat
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

private data class DashboardAction(
    val label: String,
    val detail: String,
    val icon: ImageVector,
    val accent: Color,
    val open: () -> Unit,
)

@Composable
internal fun AdminHomeTab(
    school: MobileContext,
    dashboard: AdminDashboard,
    state: AdminUiState,
    modifier: Modifier,
    onSection: (String) -> Unit,
    onQueue: (String, String) -> Unit,
    onQueries: () -> Unit,
    onTicket: (String) -> Unit,
    onAnnouncements: () -> Unit,
    onRefresh: () -> Unit,
) {
    val administrator = school.role in setOf("SCHOOL_ADMIN", "SUPER_ADMIN")
    fun allowed(destination: String) = adminToolAllowed(destination, school.staffModules, administrator)
    val primaryAccent = MaterialTheme.colorScheme.primary
    val errorAccent = MaterialTheme.colorScheme.error
    val warningAccent = Color(0xFFD97706)
    val emeraldAccent = Color(0xFF059669)
    val actions = buildList {
        val activeTickets = dashboard.openTickets + dashboard.inProgressTickets
        if (allowed("queries") && activeTickets > 0) {
            val headline = if (dashboard.urgentTickets > 0) "${dashboard.urgentTickets} urgent support requests"
                else "${activeTickets} open support requests"
            val accent = if (dashboard.urgentTickets > 0) errorAccent else primaryAccent
            add(DashboardAction(headline,
                "${activeTickets} active · ${dashboard.parentQueries} parent queries",
                Lucide.CircleAlert, accent, onQueries))
        }
        if (allowed("leave") && dashboard.pendingLeaveRequests > 0) {
            add(DashboardAction("Leave requests", "${dashboard.pendingLeaveRequests} awaiting review", Lucide.ClipboardCheck, primaryAccent) {
                onQueue("leave", "PENDING")
            })
        }
        val admissions = dashboard.pendingAdmissions ?: 0
        if (allowed("admissions") && admissions > 0) {
            add(DashboardAction("Admissions", "${admissions} awaiting review across admission years", Lucide.UserRoundPlus, primaryAccent) {
                onQueue("admissions", "NEEDS_REVIEW")
            })
        }
        if (allowed("attendance") && dashboard.unmarkedAttendanceToday > 0) {
            val openCount = dashboard.unmarkedAttendanceToday
            add(DashboardAction("Unmarked attendance", "$openCount open register${if (openCount == 1) "" else "s"} today", Lucide.CalendarCheck, errorAccent) {
                onQueue("attendance", "UNMARKED")
            })
        }
        val attendance = dashboard.attendance
        if (allowed("attendance") && attendance != null && attendance.lowAttendanceCount > 0) {
            add(DashboardAction("Low attendance", "${attendance.lowAttendanceCount} students below ${attendance.threshold}%", Lucide.CalendarCheck, warningAccent) {
                onSection("attendance")
            })
        }
    }
    val operations = listOf(
        Triple("students", "Students", Lucide.GraduationCap),
        Triple("attendance", "Attendance", Lucide.CalendarCheck),
        Triple("fees", "Fees", Lucide.BadgeIndianRupee),
        Triple("admissions", "Admissions", Lucide.UserRoundPlus),
        Triple("leave", "Leave requests", Lucide.ClipboardCheck),
        Triple("calendar", "Calendar", Lucide.CalendarDays),
    ).filter { (destination) -> allowed(destination) }

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, top = 14.dp, end = 16.dp, bottom = 28.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item("overview-header") {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = MaterialTheme.shapes.large,
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.75f)),
            ) {
                Column(Modifier.padding(horizontal = 14.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        PremiumIconBadge(
                            icon = Lucide.Activity,
                            accent = MaterialTheme.colorScheme.primary,
                            size = 40.dp,
                            iconSize = 19.dp,
                            cornerRadius = 11.dp,
                        )
                        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text("Your school today", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                            val updated = dashboard.dataAsOf?.let(::dashboardTime)
                            Text(
                                listOfNotNull(dashboard.academicYear ?: "No active academic year", updated).joinToString(" · "),
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                    state.error?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error) }
                }
            }
        }

        item("overview-kpis") {
            if (state.loading && dashboard.students == 0 && dashboard.collections == null) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    AdminMetricSkeletonRow()
                    if (allowed("fees")) AdminMetricSkeletonRow()
                }
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(Modifier.height(IntrinsicSize.Max), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        if (allowed("students")) {
                            DashboardValue(
                                label = "Students",
                                value = dashboardNumber(dashboard.students),
                                detail = if ("STAFF" in school.staffModules) "${dashboardNumber(dashboard.teachers)} teachers"
                                    else if (allowed("classes")) "${dashboardNumber(dashboard.classes)} classes" else null,
                                icon = Lucide.GraduationCap,
                                accent = primaryAccent,
                                modifier = Modifier.weight(1f).fillMaxHeight(),
                                onClick = { onSection("students") },
                            )
                        }
                        if (allowed("attendance")) {
                            val pct = dashboard.attendance?.percentage
                            DashboardValue(
                                label = "Attendance today",
                                value = pct?.let(::formatPercent) ?: "Not marked",
                                detail = when {
                                    pct != null -> dashboard.attendance.takeIf { it.target.isFinite() }?.let { "${formatPercent(it.target)} target" }
                                    dashboard.unmarkedAttendanceToday > 0 -> "${dashboard.unmarkedAttendanceToday} open registers"
                                    else -> "No sessions yet"
                                },
                                icon = Lucide.CalendarCheck,
                                accent = when {
                                    pct == null -> warningAccent
                                    pct >= 85.0 -> emeraldAccent
                                    else -> warningAccent
                                },
                                mutedValue = pct == null,
                                modifier = Modifier.weight(1f).fillMaxHeight(),
                                onClick = { onSection("attendance") },
                            )
                        }
                    }
                    if (allowed("fees")) {
                        Row(Modifier.height(IntrinsicSize.Max), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            DashboardValue(
                                label = "Collected (month)",
                                value = dashboard.collections?.let { formatMoney(it.thisMonth) } ?: "—",
                                detail = dashboard.collections?.let { "${dashboardNumber(it.paymentCount)} payments" },
                                icon = Lucide.BadgeIndianRupee,
                                accent = emeraldAccent,
                                modifier = Modifier.weight(1f).fillMaxHeight(),
                                onClick = { onSection("fees") },
                            )
                            DashboardValue(
                                label = "Outstanding",
                                value = dashboard.collections?.let { formatMoney(it.outstanding) } ?: "—",
                                detail = dashboard.collections?.let { "${formatPercent(it.efficiency)} collected" },
                                icon = Lucide.CircleAlert,
                                accent = warningAccent,
                                modifier = Modifier.weight(1f).fillMaxHeight(),
                                onClick = { onSection("fee-collection") },
                            )
                        }
                    }
                }
            }
        }

        item("actions") {
            DashboardPanel(
                title = "Action inbox",
                action = "Review".takeIf { allowed("command-centre") },
                badge = actions.size.takeIf { it > 0 },
                open = { onSection("command-centre") },
            ) {
                if (actions.isEmpty()) DashboardNote("All caught up — no items awaiting review.")
                actions.forEachIndexed { index, action ->
                    if (index > 0) AdminInsetDivider()
                    AdminActionRow(action.icon, action.label, action.detail, accent = action.accent, onClick = action.open)
                }
            }
        }

        if (allowed("attendance") && dashboard.attendance?.percentage != null) item("attendance") {
            DashboardPanel("Attendance breakdown", "Open", { onSection("attendance") }) {
                val attendance = dashboard.attendance
                Column(Modifier.padding(horizontal = 14.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    LinearProgressIndicator(
                        progress = { (attendance.percentage / 100).toFloat().coerceIn(0f, 1f) },
                        modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(4.dp)),
                        color = MaterialTheme.colorScheme.primary,
                        trackColor = MaterialTheme.colorScheme.primaryContainer,
                    )
                    Text(attendance.countingRule, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("Present" to attendance.present, "Absent" to attendance.absent,
                            "Late" to attendance.late, "Leave" to attendance.leave).forEach { (label, count) ->
                            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text(dashboardNumber(count), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                                Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                    }
                    if (attendance.topClasses.isNotEmpty()) {
                        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                        Text("Top classes today", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.SemiBold)
                        attendance.topClasses.take(3).forEach { row ->
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text(row.name, Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium)
                                Text("${row.present}/${row.total} · ${formatPercent(row.percentage)}",
                                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                    }
                }
            }
        }

        if (operations.isNotEmpty()) item("operations") {
            val haptic = LocalHapticFeedback.current
            DashboardPanel("Quick operations") {
                Column(Modifier.padding(horizontal = 14.dp).padding(bottom = 14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    operations.chunked(2).forEach { row ->
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            row.forEach { (destination, label, icon) ->
                                Surface(
                                    onClick = {
                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                        onSection(destination)
                                    },
                                    modifier = Modifier.weight(1f),
                                    shape = RoundedCornerShape(14.dp),
                                    color = MaterialTheme.colorScheme.surface,
                                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                                ) {
                                    Row(
                                        Modifier.padding(horizontal = 12.dp, vertical = 12.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                                    ) {
                                        PremiumIconBadge(
                                            icon = icon,
                                            accent = MaterialTheme.colorScheme.primary,
                                            size = 32.dp,
                                            iconSize = 16.dp,
                                            cornerRadius = 9.dp,
                                        )
                                        Text(label, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.SemiBold,
                                            maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    }
                                }
                            }
                            if (row.size == 1) Box(Modifier.weight(1f))
                        }
                    }
                }
            }
        }

        if (allowed("calendar") && dashboard.upcomingEvents.isNotEmpty()) item("calendar") {
            DashboardPanel("Coming up", "Calendar", { onSection("calendar") }) {
                dashboard.upcomingEvents.take(3).forEachIndexed { index, event ->
                    if (index > 0) AdminInsetDivider()
                    AdminActionRow(Lucide.CalendarDays, event.title, shortDate(event.startDate)) { onSection("calendar") }
                }
            }
        }
        if (allowed("announcements") && dashboard.announcements.isNotEmpty()) item("announcements") {
            DashboardPanel("Announcements", "View all", onAnnouncements) {
                dashboard.announcements.take(3).forEachIndexed { index, announcement ->
                    if (index > 0) AdminInsetDivider()
                    AdminActionRow(Lucide.Megaphone, announcement.title,
                        listOfNotNull("Unread".takeUnless { announcement.read }, announcement.target.takeIf { it.isNotBlank() })
                            .joinToString(" · "), onClick = onAnnouncements)
                }
            }
        }
        if (allowed("queries") && dashboard.recentTickets.isNotEmpty()) item("recent-queries") {
            DashboardPanel("Recent queries", "View all", onQueries) {
                dashboard.recentTickets.take(3).forEachIndexed { index, ticket ->
                    if (index > 0) AdminInsetDivider()
                    AdminActionRow(Lucide.MessageSquareText, ticket.subject,
                        "${ticket.number} · ${ticket.status.replace('_', ' ').lowercase().replaceFirstChar(Char::uppercase)}") {
                        onTicket(ticket.id)
                    }
                }
            }
        }
    }
}

@Composable
private fun DashboardPanel(
    title: String,
    action: String? = null,
    open: () -> Unit = {},
    badge: Int? = null,
    content: @Composable () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    AdminCard(Modifier.fillMaxWidth()) {
        Row(Modifier.fillMaxWidth().padding(start = 14.dp, end = 8.dp, top = 8.dp, bottom = 4.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(title, Modifier.padding(vertical = 8.dp),
                style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            if (badge != null) {
                Surface(
                    shape = CircleShape,
                    color = colors.primaryContainer,
                ) {
                    Text(badge.toString(), Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                        style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                        fontWeight = FontWeight.Bold,
                        color = colors.primary)
                }
            }
            Spacer(Modifier.weight(1f))
            if (action != null) TextButton(onClick = open) {
                Text(action, color = colors.primary, fontWeight = FontWeight.SemiBold)
            }
        }
        content()
    }
}

@Composable
private fun DashboardValue(
    label: String,
    value: String,
    detail: String? = null,
    icon: ImageVector? = null,
    accent: Color = MaterialTheme.colorScheme.primary,
    modifier: Modifier = Modifier,
    mutedValue: Boolean = false,
    onClick: (() -> Unit)? = null,
) {
    val haptic = LocalHapticFeedback.current
    val colors = MaterialTheme.colorScheme
    val isLight = colors.surface.luminance() > 0.5f
    val content: @Composable () -> Unit = {
        Column(modifier = Modifier.fillMaxSize()) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(2.5.dp)
                    .background(accent),
            )
            Column(
                Modifier.fillMaxWidth().weight(1f).padding(horizontal = 13.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(
                    Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    if (icon != null) {
                        PremiumIconBadge(
                            icon = icon,
                            accent = accent,
                            size = 30.dp,
                            iconSize = 15.dp,
                            cornerRadius = 9.dp,
                        )
                    }
                    Text(
                        label,
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = colors.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f),
                    )
                    if (onClick != null) {
                        Icon(SchoolDbNavIcons.ChevronRight, null, Modifier.size(15.dp), tint = accent.copy(alpha = 0.85f))
                    }
                }
                Column(
                    modifier = Modifier.padding(top = 10.dp),
                    verticalArrangement = Arrangement.spacedBy(2.dp),
                ) {
                    Text(
                        value,
                        style = (if (mutedValue) MaterialTheme.typography.titleMedium else MaterialTheme.typography.titleLarge).copy(
                            fontSize = if (mutedValue) 16.sp else 20.sp,
                            fontFeatureSettings = "tnum",
                            letterSpacing = if (mutedValue) 0.sp else (-0.4).sp,
                        ),
                        fontWeight = FontWeight.ExtraBold,
                        color = if (mutedValue) colors.onSurfaceVariant else colors.onSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    detail?.let {
                        Text(
                            it,
                            style = MaterialTheme.typography.bodySmall,
                            color = colors.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        }
    }
    if (onClick != null) {
        Surface(
            onClick = {
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                onClick()
            },
            modifier = modifier.fillMaxWidth(),
            shape = MaterialTheme.shapes.large,
            color = colors.surface,
            shadowElevation = if (isLight) 2.dp else 0.dp,
            border = BorderStroke(1.dp, accent.copy(alpha = if (isLight) 0.18f else 0.28f)),
        ) { content() }
    } else {
        Surface(
            modifier = modifier.fillMaxWidth(),
            shape = MaterialTheme.shapes.large,
            color = colors.surface,
            shadowElevation = if (isLight) 2.dp else 0.dp,
            border = BorderStroke(1.dp, accent.copy(alpha = if (isLight) 0.18f else 0.28f)),
        ) { content() }
    }
}

@Composable
private fun DashboardNote(text: String) {
    Text(text, Modifier.padding(start = 14.dp, end = 14.dp, bottom = 14.dp),
        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
}

private fun dashboardNumber(value: Int) = NumberFormat.getIntegerInstance(Locale.forLanguageTag("en-IN")).format(value)

private fun dashboardTime(value: String) = runCatching {
    val time = OffsetDateTime.parse(value).atZoneSameInstant(ZoneId.of("Asia/Kolkata"))
    "Updated ${time.format(DateTimeFormatter.ofPattern("d MMM, h:mm a", Locale.ENGLISH))}"
}.getOrNull()

package com.schooldb.mobile.admin

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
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
import androidx.compose.material3.IconButton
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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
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
import com.composables.icons.lucide.RefreshCw
import com.composables.icons.lucide.UserRoundPlus
import com.schooldb.mobile.teacher.MobileContext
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
            add(DashboardAction("Admissions", "${admissions} applications awaiting review", Lucide.UserRoundPlus, primaryAccent) {
                onQueue("admissions", "NEEDS_REVIEW")
            })
        }
        if (allowed("attendance") && dashboard.unmarkedAttendanceToday > 0) {
            add(DashboardAction("Unmarked attendance", "${dashboard.unmarkedAttendanceToday} open registers today", Lucide.CalendarCheck, errorAccent) {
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
        contentPadding = PaddingValues(start = 16.dp, top = 14.dp, end = 16.dp, bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item("overview") {
            val haptic = LocalHapticFeedback.current
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(20.dp),
                color = Color.Transparent,
                shadowElevation = 2.dp,
                border = BorderStroke(1.dp, Color(0xFFC7D2FE)),
            ) {
                Box(
                    Modifier.fillMaxWidth().background(
                        Brush.linearGradient(listOf(MaterialTheme.colorScheme.primaryContainer.copy(alpha = .35f), MaterialTheme.colorScheme.surface)),
                    ),
                ) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            Surface(
                                modifier = Modifier.size(44.dp),
                                shape = RoundedCornerShape(13.dp),
                                color = MaterialTheme.colorScheme.primary,
                                shadowElevation = 2.dp,
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(Lucide.Activity, null, tint = Color.White, modifier = Modifier.size(21.dp))
                                }
                            }
                            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                Text("Your school today", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                                val updated = dashboard.dataAsOf?.let(::dashboardTime)
                                Text(listOfNotNull(dashboard.academicYear ?: "No active academic year", updated)
                                    .joinToString(" · "), style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            Surface(
                                onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    onRefresh()
                                },
                                enabled = !state.loading,
                                modifier = Modifier.size(38.dp),
                                shape = CircleShape,
                                color = Color.White,
                                border = BorderStroke(1.dp, Color(0xFFDDE3F5)),
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(Lucide.RefreshCw, "Refresh dashboard", modifier = Modifier.size(17.dp),
                                        tint = MaterialTheme.colorScheme.primary)
                                }
                            }
                        }
                        if (state.loading) LinearProgressIndicator(Modifier.fillMaxWidth().clip(RoundedCornerShape(4.dp)))
                        state.error?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error) }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (allowed("students")) {
                                DashboardValue("Students", dashboardNumber(dashboard.students),
                                    if ("STAFF" in school.staffModules) "${dashboardNumber(dashboard.teachers)} teachers"
                                    else if (allowed("classes")) "${dashboardNumber(dashboard.classes)} classes" else null,
                                    Modifier.weight(1f), onClick = { onSection("students") })
                            }
                            if (allowed("attendance")) {
                                DashboardValue("Attendance today", dashboard.attendance?.percentage?.let(::formatPercent) ?: "—",
                                    dashboard.attendance?.takeIf { it.target.isFinite() }?.let { "${formatPercent(it.target)} target" },
                                    Modifier.weight(1f), onClick = { onSection("attendance") })
                            }
                        }
                        if (allowed("fees")) {
                            DashboardValue("Collected this month", dashboard.collections?.let { formatMoney(it.thisMonth) } ?: "—",
                                dashboard.collections?.let { "${dashboardNumber(it.paymentCount)} payments" },
                                onClick = { onSection("fees") })
                        }
                    }
                }
            }
        }

        item("actions") {
            DashboardPanel("Action inbox",
                action = "Review".takeIf { allowed("command-centre") },
                badge = actions.size.takeIf { it > 0 },
                open = { onSection("command-centre") }) {
                if (actions.isEmpty()) DashboardNote("No items awaiting review in the dashboard.")
                actions.forEachIndexed { index, action ->
                    if (index > 0) HorizontalDivider(Modifier.padding(horizontal = 14.dp))
                    AdminActionRow(action.icon, action.label, action.detail, accent = action.accent, onClick = action.open)
                }
            }
        }

        if (allowed("attendance")) item("attendance") {
            DashboardPanel("Attendance today", "Open", { onSection("attendance") }) {
                val attendance = dashboard.attendance
                if (attendance?.percentage == null) {
                    DashboardNote(if (dashboard.attendanceSessionsToday == 0) "No attendance sessions recorded today."
                        else "${dashboard.attendanceSessionsToday} sessions today. Attendance totals are unavailable.")
                } else {
                    Column(Modifier.padding(horizontal = 14.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        LinearProgressIndicator(
                            progress = { (attendance.percentage / 100).toFloat().coerceIn(0f, 1f) },
                            modifier = Modifier.fillMaxWidth().height(5.dp).clip(RoundedCornerShape(4.dp)),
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
                            HorizontalDivider()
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
                                    color = MaterialTheme.colorScheme.surfaceContainerLow,
                                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                                ) {
                                    Row(
                                        Modifier.padding(horizontal = 12.dp, vertical = 12.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                                    ) {
                                        Surface(shape = RoundedCornerShape(9.dp), color = MaterialTheme.colorScheme.primaryContainer) {
                                            Icon(icon, null, Modifier.padding(7.dp).size(16.dp), tint = MaterialTheme.colorScheme.primary)
                                        }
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

        if (allowed("fees")) item("collections") {
            DashboardPanel("Collections", "Open", { onSection("fees") }) {
                val collection = dashboard.collections
                if (collection == null) DashboardNote("Collection totals are unavailable.")
                else Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    DashboardValue("Outstanding balance", formatMoney(collection.outstanding),
                        "${formatPercent(collection.efficiency)} of payable fees collected")
                    DashboardValue("Collected today", formatMoney(collection.today))
                }
            }
        }

        if (allowed("calendar") && dashboard.upcomingEvents.isNotEmpty()) item("calendar") {
            DashboardPanel("Coming up", "Calendar", { onSection("calendar") }) {
                dashboard.upcomingEvents.take(3).forEach { event ->
                    AdminActionRow(Lucide.CalendarDays, event.title, shortDate(event.startDate)) { onSection("calendar") }
                }
            }
        }
        if (allowed("announcements") && dashboard.announcements.isNotEmpty()) item("announcements") {
            DashboardPanel("Announcements", "View all", onAnnouncements) {
                dashboard.announcements.take(3).forEach { announcement ->
                    AdminActionRow(Lucide.Megaphone, announcement.title,
                        listOfNotNull("Unread".takeUnless { announcement.read }, announcement.target.takeIf { it.isNotBlank() })
                            .joinToString(" · "), onClick = onAnnouncements)
                }
            }
        }
        if (allowed("queries") && dashboard.recentTickets.isNotEmpty()) item("recent-queries") {
            DashboardPanel("Recent queries", "View all", onQueries) {
                dashboard.recentTickets.take(3).forEach { ticket ->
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
    AdminCard(Modifier.fillMaxWidth()) {
        Row(Modifier.fillMaxWidth().padding(start = 14.dp, end = 8.dp, top = 8.dp, bottom = 4.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(title, Modifier.padding(vertical = 8.dp),
                style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            if (badge != null) {
                Surface(shape = CircleShape, color = MaterialTheme.colorScheme.primaryContainer) {
                    Text(badge.toString(), Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                        style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary)
                }
            }
            Spacer(Modifier.weight(1f))
            if (action != null) TextButton(onClick = open) { Text(action) }
        }
        content()
    }
}

@Composable
private fun DashboardValue(
    label: String,
    value: String,
    detail: String? = null,
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
) {
    val haptic = LocalHapticFeedback.current
    val content: @Composable () -> Unit = {
        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                if (onClick != null) {
                    Icon(Lucide.ArrowRight, null, Modifier.size(14.dp), tint = MaterialTheme.colorScheme.primary)
                }
            }
            Text(value, style = MaterialTheme.typography.headlineSmall.copy(fontFeatureSettings = "tnum"), fontWeight = FontWeight.Bold)
            detail?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
        }
    }
    if (onClick != null) {
        Surface(
            onClick = {
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                onClick()
            },
            modifier = modifier.fillMaxWidth(),
            shape = RoundedCornerShape(14.dp),
            color = Color.White.copy(alpha = 0.92f),
            border = BorderStroke(1.dp, Color(0xFFE2E8F0)),
        ) { content() }
    } else {
        Column(modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp))
            .background(MaterialTheme.colorScheme.surfaceContainerLow)) { content() }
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

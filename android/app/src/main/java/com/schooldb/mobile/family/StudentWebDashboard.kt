package com.schooldb.mobile.family

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.automirrored.outlined.Assignment
import androidx.compose.material.icons.automirrored.outlined.EventNote
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.Description
import androidx.compose.material.icons.outlined.DirectionsBus
import androidx.compose.material.icons.outlined.LocalLibrary
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.outlined.Payments
import androidx.compose.material.icons.outlined.Schedule
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.schooldb.mobile.ui.StudentAvatar
import com.schooldb.mobile.ui.WorkspaceCard
import com.schooldb.mobile.ui.WorkspaceHeading
import java.text.NumberFormat
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale

internal enum class StudentHomeDestination {
    ATTENDANCE, HOMEWORK, FEES, TIMETABLE, EXAMS, RESULTS, CALENDAR, LEAVE, TRANSPORT, LIBRARY, DOCUMENTS, NOTIFICATIONS
}

// Use the same IST day window and parent-only fee exclusion as the web agenda.
internal fun studentCurrentAgenda(agenda: FamilyAgenda?, today: LocalDate): List<FamilyAgendaItem>? {
    if (agenda == null || agenda.asOf != today.toString() ||
        agenda.through != today.plusDays(6).toString()) return null
    return agenda.items.filter {
        it.kind in setOf("EXAM", "HOMEWORK", "EVENT") &&
            it.date.take(10) >= agenda.asOf && it.date.take(10) <= agenda.through
    }
}

internal fun studentNextExam(events: List<FamilyCalendarEvent>, today: LocalDate): FamilyCalendarEvent? =
    events.filter {
        it.category == "EXAM" && it.startDate.take(10) >= today.toString()
    }.minByOrNull { it.startDate }

private fun dayLabel(value: String?): String =
    value?.takeIf { it.isNotBlank() }?.let {
        runCatching { LocalDate.parse(it.take(10)).format(DateTimeFormatter.ofPattern("d MMM", Locale.ENGLISH)) }
            .getOrDefault(it.take(10))
    } ?: "No due date"

private fun studentGreeting(hour: Int): String = when {
    hour < 12 -> "Good morning"
    hour < 17 -> "Good afternoon"
    else -> "Good evening"
}

private fun studentPercent(value: Double?): String =
    value?.takeIf { it.isFinite() }?.let {
        if (it % 1.0 == 0.0) it.toInt().toString() + "%"
        else String.format(Locale.ENGLISH, "%.1f%%", it)
    } ?: "—"

private fun studentMoney(value: Double): String =
    NumberFormat.getCurrencyInstance(Locale.forLanguageTag("en-IN")).apply {
        maximumFractionDigits = 0
    }.format(value)

private fun parsePeriodTime(value: String): LocalTime? = runCatching {
    val clean = value.trim().take(5)
    LocalTime.parse(clean, DateTimeFormatter.ofPattern("HH:mm"))
}.getOrNull()

private data class StudentTool(
    val title: String,
    val detail: String,
    val icon: ImageVector,
    val tint: Color,
    val destination: StudentHomeDestination,
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun StudentWebDashboard(
    student: FamilyStudent,
    state: FamilyUiState,
    onOpen: (StudentHomeDestination) -> Unit,
    onRefresh: () -> Unit,
    onOpenExam: (String) -> Unit,
    onOpenHomework: (String) -> Unit,
    onOpenResult: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val now = ZonedDateTime.now(ZoneId.of("Asia/Kolkata"))
    val today = now.toLocalDate()
    val currentTime = now.toLocalTime()
    val colors = MaterialTheme.colorScheme
    val isLight = colors.surface.luminance() > 0.5f
    val details = state.details
    val nextExam = studentNextExam(details?.calendarEvents.orEmpty(), today)
    val agenda = studentCurrentAgenda(details?.agenda, today)
    val classes = classesOn(details?.timetable.orEmpty(), today)
    val haptic = LocalHapticFeedback.current

    val emerald = if (isLight) Color(0xFF059669) else Color(0xFF34D399)
    val primary = colors.primary
    val sky = if (isLight) Color(0xFF0284C7) else Color(0xFF38BDF8)
    val amber = if (isLight) Color(0xFFD97706) else Color(0xFFFBBF24)
    val violet = if (isLight) Color(0xFF7C3AED) else Color(0xFFA78BFA)
    val rose = if (isLight) Color(0xFFE11D48) else Color(0xFFFB7185)

    val tools = listOf(
        StudentTool("Attendance", "Daily record", Icons.Outlined.CalendarMonth, emerald, StudentHomeDestination.ATTENDANCE),
        StudentTool("Homework", "Assignments", Icons.AutoMirrored.Outlined.Assignment, violet, StudentHomeDestination.HOMEWORK),
        StudentTool("Timetable", "Classes", Icons.Outlined.Schedule, primary, StudentHomeDestination.TIMETABLE),
        StudentTool("Exams", "Schedule", Icons.Outlined.CalendarMonth, amber, StudentHomeDestination.EXAMS),
        StudentTool("Results", "Report card", Icons.Default.EmojiEvents, amber, StudentHomeDestination.RESULTS),
        StudentTool("Fees", "Receipts", Icons.Outlined.Payments, sky, StudentHomeDestination.FEES),
        StudentTool("Calendar", "Events", Icons.Outlined.CalendarMonth, primary, StudentHomeDestination.CALENDAR),
        StudentTool("Leave", "Requests", Icons.AutoMirrored.Outlined.EventNote, violet, StudentHomeDestination.LEAVE),
        StudentTool("Transport", "Route", Icons.Outlined.DirectionsBus, sky, StudentHomeDestination.TRANSPORT),
        StudentTool("Library", "Books", Icons.Outlined.LocalLibrary, emerald, StudentHomeDestination.LIBRARY),
        StudentTool("Documents", "Records", Icons.Outlined.Description, colors.onSurfaceVariant, StudentHomeDestination.DOCUMENTS),
        StudentTool("Notices", "Updates", Icons.Outlined.Notifications, rose, StudentHomeDestination.NOTIFICATIONS),
    )

    PullToRefreshBox(
        isRefreshing = (state.loading || state.detailsLoading) && state.dashboard != null,
        onRefresh = onRefresh,
        modifier = modifier.fillMaxSize().background(colors.background),
    ) {
        LazyColumn(
            Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            // 1. Flagship Executive Student Hero with Ambient Sheen & Concentric Goal Rings
            item("student-hero") {
                StudentWelcomeCard(
                    student = student,
                    now = now,
                    nextExam = nextExam,
                    latestResultPct = details?.results?.firstOrNull()?.takeIf { it.maximum > 0 }?.percentage,
                    onOpen = { dest ->
                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        onOpen(dest)
                    },
                )
            }

            // 1b. Real Weekly Attendance Dots Strip (M–S) when records are loaded
            val weekRecords = details?.attendance?.records.orEmpty()
            if (weekRecords.isNotEmpty()) {
                item("student-week-strip") {
                    StudentWeeklyAttendanceStrip(
                        records = weekRecords,
                        today = today,
                        isLight = isLight,
                        onOpen = { onOpen(StudentHomeDestination.ATTENDANCE) },
                    )
                }
            }

            // Refresh indicator bar
            if (state.detailsLoading || state.detailsError != null) {
                item("student-refresh") {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        color = colors.surface,
                        border = BorderStroke(0.75.dp, colors.outlineVariant.copy(alpha = 0.7f)),
                    ) {
                        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (state.detailsLoading) {
                                LinearProgressIndicator(
                                    modifier = Modifier.fillMaxWidth().height(4.dp).clip(CircleShape),
                                    gapSize = 0.dp,
                                )
                                Text("Syncing your school day…", style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant)
                            }
                            if (state.detailsError != null) {
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                    Text("Some details couldn't refresh.", style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant)
                                    TextButton(onClick = onRefresh) { Text("Retry") }
                                }
                            }
                        }
                    }
                }
            }

            // 2. Unread School Alert Banner
            state.notifications.firstOrNull { !it.read }?.let { notice ->
                item("student-notice") {
                    Surface(
                        onClick = { onOpen(StudentHomeDestination.NOTIFICATIONS) },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(20.dp),
                        color = amber.copy(alpha = if (isLight) 0.09f else 0.16f),
                        border = BorderStroke(0.75.dp, amber.copy(alpha = 0.30f)),
                    ) {
                        Row(
                            Modifier.fillMaxWidth().padding(14.dp),
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Surface(shape = CircleShape, color = amber.copy(alpha = 0.18f)) {
                                Box(Modifier.size(38.dp), contentAlignment = Alignment.Center) {
                                    Icon(Icons.Outlined.Notifications, null, Modifier.size(19.dp), tint = amber)
                                }
                            }
                            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Box(Modifier.size(6.dp).clip(CircleShape).background(amber))
                                    Text("NEW SCHOOL UPDATE", fontSize = 10.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = 0.6.sp, color = amber)
                                }
                                Text(notice.title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = colors.onSurface, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text(notice.body, style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant, maxLines = 2, overflow = TextOverflow.Ellipsis)
                            }
                            Icon(Icons.AutoMirrored.Filled.ArrowForward, null, Modifier.size(16.dp), tint = amber)
                        }
                    }
                }
            }

            // 3. Bento Quick Summary Grid
            item("student-summary") {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    WorkspaceHeading("Your snapshot")
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        StudentSummaryTile(
                            label = "Homework",
                            value = student.pendingHomeworkCount.toString(),
                            note = if (student.pendingHomeworkCount == 0) "All caught up!" else "Active assignments",
                            icon = Icons.AutoMirrored.Outlined.Assignment,
                            tint = if (student.pendingHomeworkCount == 0) emerald else violet,
                            modifier = Modifier.weight(1f),
                        ) { onOpen(StudentHomeDestination.HOMEWORK) }
                        StudentSummaryTile(
                            label = "Next exam",
                            value = nextExam?.let { dayLabel(it.startDate) } ?: if (details == null) "—" else "Clear",
                            note = nextExam?.title ?: if (details == null) "Loading schedule" else "No upcoming exams",
                            icon = Icons.Outlined.CalendarMonth,
                            tint = if (nextExam != null) amber else primary,
                            modifier = Modifier.weight(1f),
                        ) { onOpen(StudentHomeDestination.EXAMS) }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        StudentSummaryTile(
                            label = "Fee balance",
                            value = studentMoney(student.outstandingFee),
                            note = if (student.outstandingFee > 0) "Payment pending" else "All cleared",
                            icon = Icons.Outlined.Payments,
                            tint = if (student.outstandingFee > 0) amber else emerald,
                            modifier = Modifier.weight(1f),
                        ) { onOpen(StudentHomeDestination.FEES) }
                        StudentSummaryTile(
                            label = "Results",
                            value = student.completedResultCount.toString(),
                            note = details?.results?.firstOrNull()?.takeIf { it.maximum > 0 }?.let { "Latest: ${studentPercent(it.percentage)}" } ?: "Published exams",
                            icon = Icons.Default.EmojiEvents,
                            tint = sky,
                            modifier = Modifier.weight(1f),
                        ) { onOpen(StudentHomeDestination.RESULTS) }
                    }
                }
            }

            // 4. Interactive Horizontal "Today's Classes" Carousel
            item("student-classes") {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Column {
                            Text("Today's classes", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                            Text(today.format(DateTimeFormatter.ofPattern("EEEE, d MMM", Locale.ENGLISH)), style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant)
                        }
                        TextButton(onClick = { onOpen(StudentHomeDestination.TIMETABLE) }) {
                            Text("Timetable", fontWeight = FontWeight.SemiBold)
                        }
                    }
                    if (details == null) {
                        StudentEmptyPreview("Timetable will appear once loaded.")
                    } else if (classes.isEmpty()) {
                        StudentEmptyPreview("No classes scheduled for today — enjoy your day!")
                    } else {
                        val activeIndex = classes.indexOfFirst { period ->
                            val start = parsePeriodTime(period.startTime)
                            val end = parsePeriodTime(period.endTime)
                            start != null && end != null && !currentTime.isBefore(start) && currentTime.isBefore(end)
                        }.takeIf { it >= 0 } ?: classes.indexOfFirst { period ->
                            val start = parsePeriodTime(period.startTime)
                            start != null && start.isAfter(currentTime)
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            classes.forEachIndexed { idx, period ->
                                val isLive = idx == activeIndex
                                val start = parsePeriodTime(period.startTime)
                                val end = parsePeriodTime(period.endTime)
                                val isNow = isLive && start != null && end != null && !currentTime.isBefore(start) && currentTime.isBefore(end)
                                Surface(
                                    onClick = { onOpen(StudentHomeDestination.TIMETABLE) },
                                    modifier = Modifier.width(168.dp),
                                    shape = RoundedCornerShape(20.dp),
                                    color = if (isLive) Color.Transparent else colors.surface,
                                    border = if (isLive) null else BorderStroke(0.75.dp, colors.outlineVariant.copy(alpha = 0.85f)),
                                    shadowElevation = if (isLive && isLight) 4.dp else 0.dp,
                                ) {
                                    Column(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .then(
                                                if (isLive) Modifier.background(
                                                    Brush.linearGradient(listOf(primary, lerp(primary, colors.tertiary, 0.45f))),
                                                ) else Modifier,
                                            )
                                            .padding(14.dp),
                                        verticalArrangement = Arrangement.spacedBy(8.dp),
                                    ) {
                                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                            Surface(
                                                shape = CircleShape,
                                                color = if (isLive) Color.White.copy(alpha = 0.22f) else primary.copy(alpha = 0.10f),
                                            ) {
                                                Text(
                                                    when {
                                                        isNow -> "LIVE NOW"
                                                        isLive -> "UP NEXT"
                                                        period.periodName.isNotBlank() -> period.periodName
                                                        else -> "P${idx + 1}"
                                                    },
                                                    Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                                                    fontSize = 10.sp,
                                                    fontWeight = FontWeight.ExtraBold,
                                                    letterSpacing = 0.4.sp,
                                                    color = if (isLive) Color.White else primary,
                                                )
                                            }
                                        }
                                        Text(
                                            period.subjectName,
                                            style = MaterialTheme.typography.titleSmall,
                                            fontWeight = FontWeight.ExtraBold,
                                            color = if (isLive) Color.White else colors.onSurface,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                        Column(verticalArrangement = Arrangement.spacedBy(1.dp)) {
                                            Text(
                                                "${period.startTime} – ${period.endTime}",
                                                style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                                                fontWeight = FontWeight.SemiBold,
                                                color = if (isLive) Color.White.copy(alpha = 0.88f) else colors.onSurfaceVariant,
                                            )
                                            if (period.teacherName.isNotBlank()) {
                                                Text(
                                                    period.teacherName,
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = if (isLive) Color.White.copy(alpha = 0.76f) else colors.onSurfaceVariant,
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
                }
            }

            // 5. Today at school timeline
            if (details != null) {
                val todayRows = familyTimeline(details, state.notifications, today, isParent = false)
                    .filter {
                        it.destination in setOf(
                            FamilyTimelineDestination.ATTENDANCE,
                            FamilyTimelineDestination.HOMEWORK,
                            FamilyTimelineDestination.TRANSPORT,
                        )
                    }
                if (todayRows.isNotEmpty()) {
                    item("student-today") {
                        StudentOverviewPanel("Today at school", "Attendance, homework & transport", "Attendance", { onOpen(StudentHomeDestination.ATTENDANCE) }) {
                            todayRows.forEach { row ->
                                val destination = when (row.destination) {
                                    FamilyTimelineDestination.HOMEWORK -> StudentHomeDestination.HOMEWORK
                                    FamilyTimelineDestination.TRANSPORT -> StudentHomeDestination.TRANSPORT
                                    else -> StudentHomeDestination.ATTENDANCE
                                }
                                val icon = when (destination) {
                                    StudentHomeDestination.HOMEWORK -> Icons.AutoMirrored.Outlined.Assignment
                                    StudentHomeDestination.TRANSPORT -> Icons.Outlined.DirectionsBus
                                    else -> Icons.Outlined.CalendarMonth
                                }
                                StudentPreviewRow(row.title, row.detail, icon, if (row.urgent) rose else primary) { onOpen(destination) }
                            }
                        }
                    }
                }
            }

            // 6. Homework Card with Past Due Highlight
            item("student-homework") {
                StudentOverviewPanel("Homework", "Recent assignments and due dates", "View all", { onOpen(StudentHomeDestination.HOMEWORK) }) {
                    details?.agenda?.pastDueHomework?.takeIf { it > 0 }?.let { count ->
                        StudentPreviewRow("Past due dates", "$count assignment${if (count == 1) "" else "s"} past due",
                            Icons.AutoMirrored.Outlined.Assignment, rose) { onOpen(StudentHomeDestination.HOMEWORK) }
                    }
                    if (student.recentHomework.isEmpty()) StudentEmptyPreview("No recent homework — great job staying ahead!")
                    student.recentHomework.take(3).forEach { task ->
                        StudentPreviewRow(task.title, "${task.subjectName} · Due ${dayLabel(task.dueDate)}",
                            Icons.AutoMirrored.Outlined.Assignment, violet) { onOpenHomework(task.id) }
                    }
                }
            }

            // 7. Next 7 Days Agenda
            item("student-agenda") {
                StudentOverviewPanel("Next 7 days", "Exams, assignments & school events", "Calendar", { onOpen(StudentHomeDestination.CALENDAR) }) {
                    if (agenda == null) {
                        Text(
                            if (details == null) "Schedule not loaded yet." else "Pull down to refresh this week's agenda.",
                            color = colors.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium,
                        )
                    } else {
                        val datedToday = agenda.count { it.date.take(10) == today.toString() }
                        Surface(shape = CircleShape, color = colors.primaryContainer.copy(alpha = 0.65f)) {
                            Text(
                                "${details?.agenda?.dueToday ?: datedToday} due today · ${today.format(DateTimeFormatter.ofPattern("d MMM"))} – ${today.plusDays(6).format(DateTimeFormatter.ofPattern("d MMM"))}",
                                Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.SemiBold,
                                color = colors.primary,
                            )
                        }
                        if (agenda.isEmpty()) StudentEmptyPreview("No upcoming items this week.")
                        agenda.take(5).forEach { entry ->
                            val destination = when (entry.kind) {
                                "HOMEWORK" -> StudentHomeDestination.HOMEWORK
                                "EXAM" -> StudentHomeDestination.EXAMS
                                else -> StudentHomeDestination.CALENDAR
                            }
                            StudentPreviewRow(
                                entry.title,
                                "${entry.kind.lowercase().replaceFirstChar(Char::uppercase)} · ${dayLabel(entry.date)}",
                                Icons.Outlined.CalendarMonth,
                                if (entry.kind == "EXAM") amber else violet,
                            ) {
                                val examId = entry.examId
                                when {
                                    entry.kind == "EXAM" && examId != null -> onOpenExam(examId)
                                    entry.kind == "HOMEWORK" -> onOpenHomework(entry.id.removePrefix("HOMEWORK:"))
                                    else -> onOpen(destination)
                                }
                            }
                        }
                    }
                }
            }

            // 8. My Performance Card with Progress Bar
            item("student-results") {
                val pct = (student.attendancePercentage ?: 0.0).coerceIn(0.0, 100.0)
                StudentOverviewPanel("My performance", "${student.completedResultCount} completed exams", "Results", { onOpen(StudentHomeDestination.RESULTS) }) {
                    Surface(
                        onClick = { onOpen(StudentHomeDestination.ATTENDANCE) },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        color = colors.surfaceContainerLow,
                    ) {
                        Column(Modifier.padding(13.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Text("Attendance goal", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold)
                                Text(studentPercent(student.attendancePercentage), style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = "tnum"), fontWeight = FontWeight.ExtraBold, color = emerald)
                            }
                            LinearProgressIndicator(
                                progress = { (pct / 100.0).toFloat() },
                                modifier = Modifier.fillMaxWidth().height(7.dp).clip(CircleShape),
                                color = emerald,
                                trackColor = emerald.copy(alpha = 0.16f),
                                gapSize = 0.dp,
                                drawStopIndicator = {},
                            )
                            Text(
                                "${student.attendanceAttended} of ${student.attendanceTotal} sessions attended",
                                style = MaterialTheme.typography.bodySmall,
                                color = colors.onSurfaceVariant,
                            )
                        }
                    }
                    val latest = details?.results?.firstOrNull()
                    if (latest != null) {
                        val summary = if (latest.maximum > 0) studentPercent(latest.percentage) else "Subject grades"
                        StudentPreviewRow(latest.name, "$summary · ${latest.status.lowercase().replaceFirstChar(Char::uppercase)}",
                            Icons.Default.EmojiEvents, amber) { onOpenResult(latest.id) }
                    } else {
                        StudentEmptyPreview(if (details == null) "Results not loaded yet." else "No published results yet.")
                    }
                }
            }

            // 9. Upcoming Fee Due (if any)
            details?.fees?.installments?.filter { it.outstanding > 0 }?.minByOrNull { it.dueDate }?.let { fee ->
                item("student-fee") {
                    StudentOverviewPanel("Next fee due", "Upcoming installment", "Fees", { onOpen(StudentHomeDestination.FEES) }) {
                        StudentPreviewRow(fee.name, "${studentMoney(fee.outstanding)} · Due ${dayLabel(fee.dueDate)}",
                            Icons.Outlined.Payments, sky) { onOpen(StudentHomeDestination.FEES) }
                    }
                }
            }

            // 10. Sleek 3-Column Consumer App Launcher Grid
            item("student-tools") {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    WorkspaceHeading("Explore school")
                    tools.chunked(3).forEach { rowTools ->
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            rowTools.forEach { tool ->
                                Surface(
                                    onClick = {
                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                        onOpen(tool.destination)
                                    },
                                    modifier = Modifier.weight(1f),
                                    shape = RoundedCornerShape(20.dp),
                                    color = colors.surface,
                                    border = BorderStroke(0.75.dp, colors.outlineVariant.copy(alpha = if (isLight) 0.85f else 0.9f)),
                                    shadowElevation = if (isLight) 1.dp else 0.dp,
                                ) {
                                    Column(
                                        Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 14.dp),
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                        verticalArrangement = Arrangement.spacedBy(7.dp),
                                    ) {
                                        Surface(
                                            shape = RoundedCornerShape(13.dp),
                                            color = tool.tint.copy(alpha = if (isLight) 0.12f else 0.22f),
                                        ) {
                                            Box(Modifier.size(42.dp), contentAlignment = Alignment.Center) {
                                                Icon(tool.icon, null, Modifier.size(21.dp), tint = tool.tint)
                                            }
                                        }
                                        Text(
                                            tool.title,
                                            style = MaterialTheme.typography.labelMedium,
                                            fontWeight = FontWeight.Bold,
                                            color = colors.onSurface,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                            textAlign = TextAlign.Center,
                                        )
                                    }
                                }
                            }
                            repeat(3 - rowTools.size) { Spacer(Modifier.weight(1f)) }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun StudentWelcomeCard(
    student: FamilyStudent,
    now: ZonedDateTime,
    nextExam: FamilyCalendarEvent?,
    latestResultPct: Double?,
    onOpen: (StudentHomeDestination) -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val isLight = colors.surface.luminance() > 0.5f
    val heroGradient = Brush.linearGradient(
        if (isLight) {
            listOf(colors.primary, lerp(colors.primary, colors.tertiary, 0.45f))
        } else {
            listOf(
                lerp(colors.surfaceContainerHigh, colors.primary, 0.30f),
                lerp(colors.surfaceContainerHigh, colors.tertiary, 0.24f),
            )
        },
    )
    val heroFg = if (isLight) colors.onPrimary else colors.onSurface
    val heroSubtle = heroFg.copy(alpha = 0.78f)
    val attendPct = ((student.attendancePercentage ?: 0.0).coerceIn(0.0, 100.0) / 100.0).toFloat()
    val scorePct = ((latestResultPct ?: 0.0).coerceIn(0.0, 100.0) / 100.0).toFloat()
    // Homework completion proxy: 0 due = 100%, scales smoothly down as due items rise
    val hwPct = (1f - (student.pendingHomeworkCount.coerceIn(0, 10) / 12f)).coerceIn(0.18f, 1f)
    var animateIn by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { animateIn = true }
    val ring1 by animateFloatAsState(
        targetValue = if (animateIn) attendPct else 0f,
        animationSpec = tween(durationMillis = 900, easing = FastOutSlowInEasing),
        label = "ringAttend",
    )
    val ring2 by animateFloatAsState(
        targetValue = if (animateIn) hwPct else 0f,
        animationSpec = tween(durationMillis = 1050, easing = FastOutSlowInEasing),
        label = "ringHomework",
    )
    val ring3 by animateFloatAsState(
        targetValue = if (animateIn) scorePct else 0f,
        animationSpec = tween(durationMillis = 1200, easing = FastOutSlowInEasing),
        label = "ringScore",
    )

    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(26.dp),
        color = Color.Transparent,
        border = BorderStroke(1.dp, heroFg.copy(alpha = if (isLight) 0.22f else 0.14f)),
        shadowElevation = if (isLight) 6.dp else 0.dp,
    ) {
        Box(
            Modifier
                .fillMaxWidth()
                .background(heroGradient),
        ) {
            // Subtle ambient radial sheen for premium depth
            Canvas(Modifier.matchParentSize()) {
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(Color.White.copy(alpha = if (isLight) 0.18f else 0.09f), Color.Transparent),
                        center = Offset(size.width * 0.90f, size.height * 0.12f),
                        radius = size.width * 0.58f,
                    ),
                    radius = size.width * 0.58f,
                    center = Offset(size.width * 0.90f, size.height * 0.12f),
                )
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(Color(0xFF5EEAD4).copy(alpha = if (isLight) 0.14f else 0.07f), Color.Transparent),
                        center = Offset(size.width * 0.10f, size.height * 0.92f),
                        radius = size.width * 0.48f,
                    ),
                    radius = size.width * 0.48f,
                    center = Offset(size.width * 0.10f, size.height * 0.92f),
                )
            }
            Column(
                Modifier.fillMaxWidth().padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(15.dp),
            ) {
                // Greeting + Avatar + Concentric Triple Rings
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Surface(
                        shape = CircleShape,
                        color = heroFg.copy(alpha = 0.16f),
                        border = BorderStroke(1.5.dp, heroFg.copy(alpha = 0.35f)),
                    ) {
                        StudentAvatar(student.fullName, student.imageUrl, size = 48.dp)
                    }
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            "${studentGreeting(now.hour)} · ${now.format(DateTimeFormatter.ofPattern("d MMM", Locale.ENGLISH))}",
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.SemiBold,
                            color = heroSubtle,
                        )
                        Text(
                            student.fullName,
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.ExtraBold,
                            color = heroFg,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        FlowRow(
                            modifier = Modifier.padding(top = 2.dp),
                            horizontalArrangement = Arrangement.spacedBy(5.dp),
                            verticalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            val enrollment = listOfNotNull(student.className, student.sectionName)
                                .filter(String::isNotBlank).joinToString(" · ")
                            if (enrollment.isNotEmpty()) {
                                Surface(shape = CircleShape, color = heroFg.copy(alpha = 0.16f)) {
                                    Text(enrollment, Modifier.padding(horizontal = 8.dp, vertical = 2.dp), fontSize = 10.sp, fontWeight = FontWeight.Bold, color = heroFg)
                                }
                            }
                            student.rollNo?.let {
                                Surface(shape = CircleShape, color = heroFg.copy(alpha = 0.14f)) {
                                    Text("Roll $it", Modifier.padding(horizontal = 8.dp, vertical = 2.dp), fontSize = 10.sp, fontWeight = FontWeight.SemiBold, color = heroFg)
                                }
                            }
                        }
                    }
                    // Concentric 3-Metric Glow Rings
                    Box(
                        modifier = Modifier.size(74.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Canvas(Modifier.fillMaxSize()) {
                            val outerW = 5.5.dp.toPx()
                            val midW = 4.8.dp.toPx()
                            val innerW = 4.2.dp.toPx()
                            fun ring(inset: Float, strokeW: Float, pct: Float, activeColor: Color) {
                                val arcSize = Size(size.width - inset * 2f, size.height - inset * 2f)
                                val topLeft = Offset(inset, inset)
                                drawArc(
                                    color = heroFg.copy(alpha = 0.16f),
                                    startAngle = 0f,
                                    sweepAngle = 360f,
                                    useCenter = false,
                                    topLeft = topLeft,
                                    size = arcSize,
                                    style = Stroke(width = strokeW, cap = StrokeCap.Round),
                                )
                                drawArc(
                                    color = activeColor,
                                    startAngle = -90f,
                                    sweepAngle = pct * 360f,
                                    useCenter = false,
                                    topLeft = topLeft,
                                    size = arcSize,
                                    style = Stroke(width = strokeW, cap = StrokeCap.Round),
                                )
                            }
                            ring(outerW / 2f, outerW, ring1, if (attendPct >= 0.75f) Color(0xFF6EE7B7) else Color(0xFFFDE68A))
                            ring(outerW + midW / 2f + 3.dp.toPx(), midW, ring2, Color(0xFFA5B4FC))
                            ring(outerW + midW + innerW / 2f + 6.dp.toPx(), innerW, ring3, Color(0xFFFCD34D))
                        }
                        Text(
                            student.attendancePercentage?.let { "${it.toInt()}%" } ?: "—",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = heroFg,
                        )
                    }
                }

                // Frosted Ring Legend / Pulse Strip
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(heroFg.copy(alpha = 0.12f))
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                        Box(Modifier.size(7.dp).clip(CircleShape).background(Color(0xFF6EE7B7)))
                        Text(studentPercent(student.attendancePercentage), style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold, color = heroFg)
                    }
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                        Box(Modifier.size(7.dp).clip(CircleShape).background(Color(0xFFA5B4FC)))
                        Text("${student.pendingHomeworkCount} due", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold, color = heroFg)
                    }
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                        Box(Modifier.size(7.dp).clip(CircleShape).background(Color(0xFFFCD34D)))
                        Text(studentPercent(latestResultPct), style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold, color = heroFg)
                    }
                }

                // Dual Action Pill CTAs
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Surface(
                        onClick = { onOpen(StudentHomeDestination.HOMEWORK) },
                        modifier = Modifier.weight(1f),
                        shape = CircleShape,
                        color = heroFg,
                    ) {
                        Row(
                            Modifier.padding(vertical = 11.dp),
                            horizontalArrangement = Arrangement.Center,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                "Homework",
                                style = MaterialTheme.typography.labelLarge,
                                fontWeight = FontWeight.Bold,
                                color = if (isLight) colors.primary else colors.surface,
                            )
                            Spacer(Modifier.width(6.dp))
                            Icon(
                                Icons.AutoMirrored.Filled.ArrowForward,
                                contentDescription = null,
                                modifier = Modifier.size(15.dp),
                                tint = if (isLight) colors.primary else colors.surface,
                            )
                        }
                    }
                    Surface(
                        onClick = { onOpen(StudentHomeDestination.TIMETABLE) },
                        modifier = Modifier.weight(1f),
                        shape = CircleShape,
                        color = heroFg.copy(alpha = 0.16f),
                    ) {
                        Box(Modifier.padding(vertical = 11.dp), contentAlignment = Alignment.Center) {
                            Text(
                                "Timetable",
                                style = MaterialTheme.typography.labelLarge,
                                fontWeight = FontWeight.SemiBold,
                                color = heroFg,
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun StudentWeeklyAttendanceStrip(
    records: List<FamilyAttendanceRecord>,
    today: LocalDate,
    isLight: Boolean,
    onOpen: () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val monday = today.minusDays((today.dayOfWeek.value - 1).toLong())
    val weekDays = (0..5).map { monday.plusDays(it.toLong()) }
    val statusByDay = remember(records, monday) {
        records.mapNotNull { rec ->
            runCatching { LocalDate.parse(rec.date.take(10)) }.getOrNull()?.let { it to rec.status.uppercase(Locale.ROOT) }
        }.groupBy({ it.first }, { it.second })
    }
    val presentCount = weekDays.count { day -> statusByDay[day]?.any { it == "PRESENT" } == true }
    val recordedCount = weekDays.count { day -> !statusByDay[day].isNullOrEmpty() }
    val emerald = if (isLight) Color(0xFF059669) else Color(0xFF34D399)
    val rose = if (isLight) Color(0xFFE11D48) else Color(0xFFFB7185)
    val amber = if (isLight) Color(0xFFD97706) else Color(0xFFFBBF24)

    Surface(
        onClick = onOpen,
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        color = colors.surface,
        border = BorderStroke(0.75.dp, colors.outlineVariant.copy(alpha = if (isLight) 0.85f else 0.9f)),
        shadowElevation = if (isLight) 1.dp else 0.dp,
    ) {
        Column(Modifier.padding(horizontal = 14.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("This week", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                Text(
                    if (recordedCount > 0) "$presentCount / $recordedCount present" else "No records yet",
                    style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                    fontWeight = FontWeight.Bold,
                    color = if (recordedCount > 0) emerald else colors.onSurfaceVariant,
                )
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                weekDays.forEach { day ->
                    val statuses = statusByDay[day].orEmpty()
                    val isToday = day == today
                    val dotColor = when {
                        "ABSENT" in statuses -> rose
                        "LATE" in statuses || "LEAVE" in statuses -> amber
                        "PRESENT" in statuses -> emerald
                        else -> colors.outlineVariant
                    }
                    val bgColor = when {
                        isToday -> colors.primary
                        "ABSENT" in statuses -> rose.copy(alpha = if (isLight) 0.12f else 0.22f)
                        "LATE" in statuses || "LEAVE" in statuses -> amber.copy(alpha = if (isLight) 0.12f else 0.22f)
                        "PRESENT" in statuses -> emerald.copy(alpha = if (isLight) 0.12f else 0.22f)
                        else -> colors.surfaceContainerLow
                    }
                    val labelColor = when {
                        isToday -> colors.onPrimary
                        statuses.isNotEmpty() -> dotColor
                        else -> colors.onSurfaceVariant
                    }
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(12.dp))
                            .background(bgColor)
                            .padding(vertical = 8.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        Text(
                            day.dayOfWeek.name.take(1),
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = labelColor,
                        )
                        Box(
                            Modifier
                                .size(6.dp)
                                .clip(CircleShape)
                                .background(if (isToday && statuses.isEmpty()) colors.onPrimary.copy(alpha = 0.7f) else if (isToday) colors.onPrimary else dotColor),
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun StudentIconTile(icon: ImageVector, tint: Color) {
    Surface(shape = RoundedCornerShape(12.dp), color = tint.copy(alpha = 0.12f)) {
        Box(Modifier.size(38.dp), contentAlignment = Alignment.Center) {
            Icon(icon, null, Modifier.size(19.dp), tint = tint)
        }
    }
}

@Composable
private fun StudentSummaryTile(
    label: String,
    value: String,
    note: String,
    icon: ImageVector,
    tint: Color,
    modifier: Modifier,
    onClick: () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val isLight = colors.surface.luminance() > 0.5f
    Surface(
        onClick = onClick,
        modifier = modifier,
        shape = RoundedCornerShape(20.dp),
        color = colors.surface,
        border = BorderStroke(0.75.dp, colors.outlineVariant.copy(alpha = if (isLight) 0.85f else 0.9f)),
        shadowElevation = if (isLight) 1.dp else 0.dp,
        tonalElevation = 0.dp,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 112.dp)
                .padding(horizontal = 14.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Surface(
                    modifier = Modifier.size(32.dp),
                    shape = RoundedCornerShape(10.dp),
                    color = tint.copy(alpha = if (isLight) 0.12f else 0.22f),
                    contentColor = tint,
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(icon, null, Modifier.size(16.dp))
                    }
                }
                Text(
                    text = label,
                    modifier = Modifier.weight(1f),
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.Medium,
                    color = colors.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            Text(
                text = value,
                style = MaterialTheme.typography.headlineSmall.copy(fontFeatureSettings = "tnum"),
                fontWeight = FontWeight.ExtraBold,
                color = colors.onSurface,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                text = note,
                style = MaterialTheme.typography.bodySmall,
                color = colors.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
private fun StudentOverviewPanel(
    title: String,
    subtitle: String,
    action: String,
    onAction: () -> Unit,
    content: @Composable ColumnScope.() -> Unit,
) {
    WorkspaceCard(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                TextButton(onClick = onAction) { Text(action, fontWeight = FontWeight.SemiBold) }
            }
            content()
        }
    }
}

@Composable
private fun StudentPreviewRow(title: String, detail: String, icon: ImageVector, tint: Color, onClick: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    Surface(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        color = colors.surfaceContainerLow,
    ) {
        Row(
            Modifier.fillMaxWidth().heightIn(min = 58.dp).padding(11.dp),
            horizontalArrangement = Arrangement.spacedBy(11.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            StudentIconTile(icon, tint)
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Text(detail, style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant, maxLines = 2, overflow = TextOverflow.Ellipsis)
            }
            Icon(Icons.AutoMirrored.Filled.ArrowForward, null, Modifier.size(15.dp), tint = colors.onSurfaceVariant.copy(alpha = 0.55f))
        }
    }
}

@Composable
private fun StudentEmptyPreview(message: String) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        color = MaterialTheme.colorScheme.surfaceContainerLow,
    ) {
        Text(
            message,
            Modifier.padding(14.dp),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

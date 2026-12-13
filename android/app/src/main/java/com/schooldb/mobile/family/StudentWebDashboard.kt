package com.schooldb.mobile.family

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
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
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.schooldb.mobile.ui.StudentAvatar
import com.schooldb.mobile.ui.WorkspaceCard
import java.text.NumberFormat
import java.time.LocalDate
import java.time.ZonedDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

internal enum class StudentHomeDestination {
    ATTENDANCE, HOMEWORK, FEES, TIMETABLE, EXAMS, RESULTS, CALENDAR, LEAVE, TRANSPORT, LIBRARY, DOCUMENTS, NOTIFICATIONS
}

internal fun studentDayGreeting(hour: Int): String = when {
    hour < 12 -> "Good morning"
    hour < 17 -> "Good afternoon"
    else -> "Good evening"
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

private fun studentPercent(value: Double?): String =
    value?.takeIf { it.isFinite() }?.let {
        if (it % 1.0 == 0.0) it.toInt().toString() + "%"
        else String.format(Locale.ENGLISH, "%.1f%%", it)
    } ?: "—"

private fun studentMoney(value: Double): String =
    NumberFormat.getCurrencyInstance(Locale.forLanguageTag("en-IN")).apply {
        maximumFractionDigits = 0
    }.format(value)

private data class StudentTool(
    val title: String,
    val detail: String,
    val icon: ImageVector,
    val tint: Color,
    val destination: StudentHomeDestination,
)

@Composable
internal fun StudentWebDashboard(
    student: FamilyStudent,
    state: FamilyUiState,
    onOpen: (StudentHomeDestination) -> Unit,
    onRefresh: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val now = ZonedDateTime.now(ZoneId.of("Asia/Kolkata"))
    val today = now.toLocalDate()
    val colors = MaterialTheme.colorScheme
    val details = state.details
    val nextExam = studentNextExam(details?.calendarEvents.orEmpty(), today)
    val agenda = studentCurrentAgenda(details?.agenda, today)
    val classes = classesOn(details?.timetable.orEmpty(), today)
    val green = Color(0xFF059669)
    val violet = Color(0xFF7C3AED)
    val blue = Color(0xFF2563EB)
    val amber = Color(0xFFB45309)
    val tools = listOf(
        StudentTool("Attendance", "Daily record", Icons.Outlined.CalendarMonth, green, StudentHomeDestination.ATTENDANCE),
        StudentTool("Fees", "Payments and receipts", Icons.Outlined.Payments, blue, StudentHomeDestination.FEES),
        StudentTool("Homework", "Assignments", Icons.AutoMirrored.Outlined.Assignment, violet, StudentHomeDestination.HOMEWORK),
        StudentTool("Timetable", "Weekly classes", Icons.Outlined.Schedule, colors.primary, StudentHomeDestination.TIMETABLE),
        StudentTool("Exams", "Published schedule", Icons.Outlined.CalendarMonth, amber, StudentHomeDestination.EXAMS),
        StudentTool("Results", "Marks and report card", Icons.Default.EmojiEvents, amber, StudentHomeDestination.RESULTS),
        StudentTool("Calendar", "School events", Icons.Outlined.CalendarMonth, colors.primary, StudentHomeDestination.CALENDAR),
        StudentTool("Leave", "Requests and status", Icons.AutoMirrored.Outlined.EventNote, violet, StudentHomeDestination.LEAVE),
        StudentTool("Transport", "Route and stop", Icons.Outlined.DirectionsBus, blue, StudentHomeDestination.TRANSPORT),
        StudentTool("Library", "Borrowed books", Icons.Outlined.LocalLibrary, violet, StudentHomeDestination.LIBRARY),
        StudentTool("Documents", "School records", Icons.Outlined.Description, colors.onSurfaceVariant, StudentHomeDestination.DOCUMENTS),
        StudentTool("Notifications", "School updates", Icons.Outlined.Notifications, colors.primary, StudentHomeDestination.NOTIFICATIONS),
    )

    LazyColumn(
        modifier.fillMaxSize().background(colors.background),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 16.dp, bottom = 28.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        item("student-hero") {
            StudentWelcomeCard(student, now, onOpen)
        }
        item("student-summary") {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                StudentHomeHeading("At a glance", "Your academic and school summary")
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    StudentSummaryTile("Attendance", studentPercent(student.attendancePercentage),
                        student.attendanceTotal.toString() + " sessions", Icons.Outlined.CalendarMonth, green,
                        Modifier.weight(1f)) { onOpen(StudentHomeDestination.ATTENDANCE) }
                    StudentSummaryTile("Homework", student.pendingHomeworkCount.toString(),
                        "Active assignments", Icons.AutoMirrored.Outlined.Assignment, violet,
                        Modifier.weight(1f)) { onOpen(StudentHomeDestination.HOMEWORK) }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    StudentSummaryTile("Fee balance", studentMoney(student.outstandingFee),
                        if (student.outstandingFee > 0) "Payment pending" else "All cleared",
                        Icons.Outlined.Payments, blue, Modifier.weight(1f)) { onOpen(StudentHomeDestination.FEES) }
                    StudentSummaryTile("Next exam", nextExam?.let { dayLabel(it.startDate) }
                        ?: if (details == null) "—" else "None",
                        nextExam?.title ?: if (details == null) "Schedule not loaded" else "No upcoming exam in calendar",
                        Icons.Outlined.CalendarMonth, amber, Modifier.weight(1f)) { onOpen(StudentHomeDestination.EXAMS) }
                }
            }
        }
        if (state.detailsLoading || state.detailsError != null) {
            item("student-refresh") {
                WorkspaceCard(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        if (state.detailsLoading) {
                            LinearProgressIndicator(Modifier.fillMaxWidth())
                            Text("Updating your school day", style = MaterialTheme.typography.bodySmall)
                        }
                        if (state.detailsError != null) {
                            Text("Some school details could not be updated.", style = MaterialTheme.typography.bodyMedium)
                            TextButton(onClick = onRefresh) { Text("Try again") }
                        }
                    }
                }
            }
        }
        state.notifications.firstOrNull { !it.read }?.let { notice ->
            item("student-notice") {
                StudentOverviewPanel("School update", "Unread notification", "View all",
                    { onOpen(StudentHomeDestination.NOTIFICATIONS) }) {
                    StudentPreviewRow(notice.title, notice.body, Icons.Outlined.Notifications, amber,
                        { onOpen(StudentHomeDestination.NOTIFICATIONS) })
                }
            }
        }
        if (details != null) {
            item("student-today") {
                StudentOverviewPanel("Today at school", "Attendance, assignments due and transport", "Attendance",
                    { onOpen(StudentHomeDestination.ATTENDANCE) }) {
                    familyTimeline(details, state.notifications, today, isParent = false)
                        .filter { it.destination in setOf(FamilyTimelineDestination.ATTENDANCE,
                            FamilyTimelineDestination.HOMEWORK, FamilyTimelineDestination.TRANSPORT) }
                        .forEach { row ->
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
                            StudentPreviewRow(row.title, row.detail, icon,
                                if (row.urgent) colors.error else colors.primary, { onOpen(destination) })
                        }
                }
            }
        }
        item("student-agenda") {
            StudentOverviewPanel("Next 7 days", "Published exams, homework and school events", "Calendar",
                { onOpen(StudentHomeDestination.CALENDAR) }) {
                if (agenda == null) {
                    Text(if (details == null) "Schedule not loaded yet." else "Refresh for the current week's agenda.",
                        color = colors.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium)
                    TextButton(onClick = onRefresh, enabled = !state.detailsLoading) { Text("Refresh agenda") }
                } else {
                    val datedToday = agenda.count { it.date.take(10) == today.toString() }
                    Text((details?.agenda?.dueToday ?: datedToday).toString() + " dated today · " +
                        today.format(DateTimeFormatter.ofPattern("d MMM")) + " – " +
                        today.plusDays(6).format(DateTimeFormatter.ofPattern("d MMM")) + " IST",
                        style = MaterialTheme.typography.labelMedium, color = colors.onSurfaceVariant)
                    Text("Due dates are not homework completion status.", style = MaterialTheme.typography.bodySmall,
                        color = colors.onSurfaceVariant)
                    if (agenda.isEmpty()) StudentEmptyPreview("No dated items in this window.")
                    agenda.take(6).forEach { entry ->
                        val destination = if (entry.kind == "HOMEWORK") StudentHomeDestination.HOMEWORK else StudentHomeDestination.CALENDAR
                        StudentPreviewRow(entry.title, entry.kind.lowercase().replaceFirstChar(Char::uppercase) +
                            " · " + dayLabel(entry.date), Icons.Outlined.CalendarMonth,
                            if (entry.kind == "EXAM") amber else violet, { onOpen(destination) })
                    }
                    if (agenda.size > 6 || (details?.agenda?.total ?: 0) > 6) {
                        TextButton(onClick = { onOpen(StudentHomeDestination.CALENDAR) }) { Text("View full calendar") }
                    }
                }
            }
        }
        item("student-classes") {
            StudentOverviewPanel("Today's classes", today.format(DateTimeFormatter.ofPattern("EEEE, d MMM", Locale.ENGLISH)),
                "Timetable", { onOpen(StudentHomeDestination.TIMETABLE) }) {
                if (details == null) StudentEmptyPreview("Timetable not loaded yet.")
                else if (classes.isEmpty()) StudentEmptyPreview("No classes scheduled for today.")
                classes.take(4).forEach { period ->
                    StudentPreviewRow(period.subjectName,
                        listOf(period.startTime + " – " + period.endTime, period.periodName, period.teacherName)
                            .filter { it.isNotBlank() }.joinToString(" · "),
                        Icons.Outlined.Schedule, colors.primary, { onOpen(StudentHomeDestination.TIMETABLE) })
                }
            }
        }
        item("student-homework") {
            StudentOverviewPanel("Homework", "Recent assignments and due dates", "View all",
                { onOpen(StudentHomeDestination.HOMEWORK) }) {
                if (student.recentHomework.isEmpty()) StudentEmptyPreview("No recent homework.")
                student.recentHomework.take(3).forEach { task ->
                    StudentPreviewRow(task.title, task.subjectName + " · " + dayLabel(task.dueDate),
                        Icons.AutoMirrored.Outlined.Assignment, violet, { onOpen(StudentHomeDestination.HOMEWORK) })
                }
            }
        }
        item("student-results") {
            StudentOverviewPanel("Results", student.completedResultCount.toString() + " completed exams", "View all",
                { onOpen(StudentHomeDestination.RESULTS) }) {
                val latest = details?.results?.firstOrNull()
                if (latest != null) StudentPreviewRow(latest.name, studentPercent(latest.percentage) + " · " +
                    latest.status.lowercase().replaceFirstChar(Char::uppercase),
                    Icons.Default.EmojiEvents, amber, { onOpen(StudentHomeDestination.RESULTS) })
                else StudentEmptyPreview(if (details == null) "Results not loaded yet." else "No published results to show.")
            }
        }
        details?.fees?.installments?.filter { it.outstanding > 0 }?.minByOrNull { it.dueDate }?.let { fee ->
            item("student-fee") {
                StudentOverviewPanel("Next fee due", "Upcoming payment", "Fees", { onOpen(StudentHomeDestination.FEES) }) {
                    StudentPreviewRow(fee.name, studentMoney(fee.outstanding) + " · " + dayLabel(fee.dueDate),
                        Icons.Outlined.Payments, blue, { onOpen(StudentHomeDestination.FEES) })
                }
            }
        }
        item("student-tools") {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                StudentHomeHeading("School tools", "Everything for your school day, in one place")
                tools.chunked(2).forEach { pair ->
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        pair.forEach { tool ->
                            Surface(onClick = { onOpen(tool.destination) }, modifier = Modifier.weight(1f),
                                shape = MaterialTheme.shapes.large, color = colors.surface,
                                border = BorderStroke(1.dp, colors.outlineVariant)) {
                                Column(Modifier.fillMaxWidth().heightIn(min = 102.dp).padding(12.dp),
                                    verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    StudentIconTile(tool.icon, tool.tint)
                                    Text(tool.title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                    Text(tool.detail, style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun StudentWelcomeCard(student: FamilyStudent, now: ZonedDateTime, onOpen: (StudentHomeDestination) -> Unit) {
    val colors = MaterialTheme.colorScheme
    val firstName = student.fullName.trim().substringBefore(' ').ifBlank { "Student" }
    Surface(shape = MaterialTheme.shapes.extraLarge, color = colors.surface,
        border = BorderStroke(1.dp, colors.outlineVariant)) {
        Column(Modifier.fillMaxWidth().background(Brush.linearGradient(listOf(colors.surface, colors.primaryContainer)))
            .padding(18.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically) {
                StudentAvatar(student.fullName, student.imageUrl, size = 52.dp)
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text(student.academicYearName ?: "Student workspace", color = colors.primary,
                        style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
                    Text(now.format(DateTimeFormatter.ofPattern("EEEE, d MMM", Locale.ENGLISH)),
                        color = colors.onSurfaceVariant, style = MaterialTheme.typography.bodySmall)
                }
            }
            Text(studentDayGreeting(now.hour) + ", " + firstName + ".", style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.Bold, color = colors.onSurface)
            Text(student.fullName, style = MaterialTheme.typography.titleSmall, color = colors.onSurface)
            Text(listOfNotNull(student.className?.let { "Class " + it }, student.sectionName?.let { "Section " + it },
                student.rollNo?.let { "Roll " + it }).joinToString(" · ").ifBlank { "Enrollment details unavailable" },
                style = MaterialTheme.typography.bodyMedium, color = colors.onSurfaceVariant)
            if (student.admissionNo.isNotBlank()) Text("Admission no. " + student.admissionNo,
                style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant)
            Button(onClick = { onOpen(StudentHomeDestination.HOMEWORK) }, modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp),
                shape = MaterialTheme.shapes.medium) {
                Text("View homework", modifier = Modifier.weight(1f), textAlign = TextAlign.Center)
                Icon(Icons.AutoMirrored.Filled.ArrowForward, null, Modifier.size(18.dp))
            }
            OutlinedButton(onClick = { onOpen(StudentHomeDestination.TIMETABLE) },
                modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp), shape = MaterialTheme.shapes.medium,
                colors = ButtonDefaults.outlinedButtonColors(containerColor = colors.surface),
                border = BorderStroke(1.dp, colors.outlineVariant)) { Text("Today's timetable") }

            Surface(onClick = { onOpen(StudentHomeDestination.ATTENDANCE) }, color = colors.surface,
                shape = MaterialTheme.shapes.large, border = BorderStroke(1.dp, colors.outlineVariant)) {
                Row(Modifier.fillMaxWidth().padding(12.dp), horizontalArrangement = Arrangement.spacedBy(14.dp),
                    verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(76.dp), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(progress = {
                            (student.attendancePercentage?.takeIf { it.isFinite() } ?: 0.0).coerceIn(0.0, 100.0).toFloat() / 100f
                        }, modifier = Modifier.fillMaxSize(), color = colors.primary, trackColor = colors.primaryContainer, strokeWidth = 7.dp)
                        Text(studentPercent(student.attendancePercentage), style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold, color = colors.onSurface)
                    }
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                        Text("Attendance", style = MaterialTheme.typography.titleMedium)
                        Text(if (student.attendanceTotal > 0) student.attendanceAttended.toString() + " of " +
                            student.attendanceTotal + " sessions attended" else "No sessions yet",
                            style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant)
                        Text("Open record", style = MaterialTheme.typography.labelMedium, color = colors.primary)
                    }
                    Icon(Icons.AutoMirrored.Filled.ArrowForward, null, Modifier.size(18.dp), tint = colors.primary)
                }
            }
        }
    }
}

@Composable
private fun StudentHomeHeading(title: String, subtitle: String) {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(title, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
        Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun StudentIconTile(icon: ImageVector, tint: Color) {
    Surface(shape = MaterialTheme.shapes.medium, color = tint.copy(alpha = 0.10f)) {
        Box(Modifier.size(36.dp), contentAlignment = Alignment.Center) {
            Icon(icon, null, Modifier.size(20.dp), tint = tint)
        }
    }
}

@Composable
private fun StudentSummaryTile(label: String, value: String, note: String, icon: ImageVector, tint: Color,
    modifier: Modifier, onClick: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    Surface(onClick = onClick, modifier = modifier, shape = MaterialTheme.shapes.large, color = colors.surface,
        border = BorderStroke(1.dp, colors.outlineVariant)) {
        Column(Modifier.fillMaxWidth().heightIn(min = 118.dp).padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(7.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(5.dp),
                verticalAlignment = Alignment.CenterVertically) {
                Text(label, Modifier.weight(1f), style = MaterialTheme.typography.labelMedium, color = colors.onSurfaceVariant)
                Icon(icon, null, Modifier.size(19.dp), tint = tint)
            }
            Text(value, style = MaterialTheme.typography.headlineSmall.copy(fontFeatureSettings = "tnum"),
                fontWeight = FontWeight.Bold, color = colors.onSurface)
            Text(note, style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant)
        }
    }
}

@Composable
private fun StudentOverviewPanel(title: String, subtitle: String, action: String, onAction: () -> Unit,
    content: @Composable ColumnScope.() -> Unit) {
    WorkspaceCard(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                TextButton(onClick = onAction) { Text(action) }
            }
            content()
        }
    }
}

@Composable
private fun StudentPreviewRow(title: String, detail: String, icon: ImageVector, tint: Color, onClick: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    Surface(onClick = onClick, modifier = Modifier.fillMaxWidth(), shape = MaterialTheme.shapes.medium,
        color = colors.surfaceContainerLow, border = BorderStroke(1.dp, colors.outlineVariant)) {
        Row(Modifier.fillMaxWidth().heightIn(min = 60.dp).padding(10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.CenterVertically) {
            StudentIconTile(icon, tint)
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(title, style = MaterialTheme.typography.titleSmall, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Text(detail, style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant,
                    maxLines = 3, overflow = TextOverflow.Ellipsis)
            }
            Icon(Icons.AutoMirrored.Filled.ArrowForward, null, Modifier.size(16.dp), tint = colors.primary)
        }
    }
}

@Composable
private fun StudentEmptyPreview(message: String) {
    Surface(modifier = Modifier.fillMaxWidth(), shape = MaterialTheme.shapes.medium,
        color = MaterialTheme.colorScheme.surfaceContainerLow) {
        Text(message, Modifier.padding(14.dp), style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

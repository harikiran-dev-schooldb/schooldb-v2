package com.schooldb.mobile.family

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.schooldb.mobile.ui.StudentAvatar
import com.schooldb.mobile.ui.WorkspaceBadge
import com.schooldb.mobile.ui.WorkspaceCard
import com.schooldb.mobile.ui.WorkspaceHeading
import java.text.NumberFormat
import java.time.LocalDate
import java.time.ZonedDateTime
import java.time.ZoneId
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
    val colors = MaterialTheme.colorScheme
    val details = state.details
    val nextExam = studentNextExam(details?.calendarEvents.orEmpty(), today)
    val agenda = studentCurrentAgenda(details?.agenda, today)
    val classes = classesOn(details?.timetable.orEmpty(), today)
    val green = Color(0xFF059669)
    val violet = androidx.compose.material3.MaterialTheme.colorScheme.primary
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

    PullToRefreshBox(
        isRefreshing = (state.loading || state.detailsLoading) && state.dashboard != null,
        onRefresh = onRefresh,
        modifier = modifier.fillMaxSize().background(colors.background),
    ) {
    LazyColumn(
        Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 16.dp, bottom = 28.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        item("student-hero") {
            StudentWelcomeCard(student, now, onOpen)
        }
        item("student-summary") {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                WorkspaceHeading("At a glance")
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
                        Icons.Outlined.CalendarMonth, if (nextExam != null) amber else colors.primary, Modifier.weight(1f)) { onOpen(StudentHomeDestination.EXAMS) }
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
                    if (agenda.isEmpty()) StudentEmptyPreview("No dated items in this window.")
                    agenda.take(6).forEach { entry ->
                        val destination = when (entry.kind) {
                            "HOMEWORK" -> StudentHomeDestination.HOMEWORK
                            "EXAM" -> StudentHomeDestination.EXAMS
                            else -> StudentHomeDestination.CALENDAR
                        }
                        StudentPreviewRow(entry.title, entry.kind.lowercase().replaceFirstChar(Char::uppercase) +
                            " · " + dayLabel(entry.date), Icons.Outlined.CalendarMonth,
                            if (entry.kind == "EXAM") amber else violet, {
                                val examId = entry.examId
                                when {
                                    entry.kind == "EXAM" && examId != null -> onOpenExam(examId)
                                    entry.kind == "HOMEWORK" -> onOpenHomework(entry.id.removePrefix("HOMEWORK:"))
                                    else -> onOpen(destination)
                                }
                            })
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
                details?.agenda?.pastDueHomework?.takeIf { it > 0 }?.let { count ->
                    StudentPreviewRow("Past due dates", "$count assignments with a date that has passed",
                        Icons.AutoMirrored.Outlined.Assignment, colors.error, { onOpen(StudentHomeDestination.HOMEWORK) })
                }
                if (student.recentHomework.isEmpty()) StudentEmptyPreview("No recent homework.")
                student.recentHomework.take(3).forEach { task ->
                    StudentPreviewRow(task.title, task.subjectName + " · " + dayLabel(task.dueDate),
                        Icons.AutoMirrored.Outlined.Assignment, violet, { onOpenHomework(task.id) })
                }
            }
        }
        item("student-results") {
            StudentOverviewPanel("My performance", student.completedResultCount.toString() + " completed exams", "Results",
                { onOpen(StudentHomeDestination.RESULTS) }) {
                StudentPreviewRow("Attendance",
                    "${studentPercent(student.attendancePercentage)} · ${student.attendanceAttended} of ${student.attendanceTotal} sessions",
                    Icons.Outlined.CalendarMonth, green, { onOpen(StudentHomeDestination.ATTENDANCE) })
                val latest = details?.results?.firstOrNull()
                if (latest != null) {
                    val summary = if (latest.maximum > 0) studentPercent(latest.percentage) else "Subject grades"
                    StudentPreviewRow(latest.name, summary + " · " + latest.status.lowercase().replaceFirstChar(Char::uppercase),
                        Icons.Default.EmojiEvents, amber, { onOpenResult(latest.id) })
                } else StudentEmptyPreview(if (details == null) "Results not loaded yet." else "No published results to show.")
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
                WorkspaceHeading("School tools")
                tools.chunked(2).forEach { pair ->
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        pair.forEach { tool ->
                            Surface(onClick = { onOpen(tool.destination) }, modifier = Modifier.weight(1f),
                                shape = MaterialTheme.shapes.large, color = colors.surface,
                                border = BorderStroke(1.dp, colors.outlineVariant)) {
                                Column(Modifier.fillMaxWidth().heightIn(min = 104.dp).padding(13.dp),
                                    verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.SpaceBetween) {
                                        StudentIconTile(tool.icon, tool.tint)
                                        Icon(Icons.AutoMirrored.Filled.ArrowForward, null, Modifier.size(15.dp),
                                            tint = colors.onSurfaceVariant.copy(alpha = 0.65f))
                                    }
                                    Text(tool.title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold,
                                        maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    Text(tool.detail, style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant,
                                        maxLines = 2, overflow = TextOverflow.Ellipsis)
                                }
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
    val isLight = colors.surface.luminance() > 0.5f
    val heroWash = Brush.verticalGradient(
        colors = listOf(
            colors.primary.copy(alpha = if (isLight) 0.06f else 0.14f),
            colors.surface,
        ),
    )
    WorkspaceCard(Modifier.fillMaxWidth()) {
        Column(Modifier.fillMaxWidth().background(heroWash).padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(13.dp),
                verticalAlignment = Alignment.Top,
            ) {
                Surface(
                    shape = CircleShape,
                    color = Color.Transparent,
                    border = BorderStroke(1.5.dp, colors.primary.copy(alpha = 0.28f)),
                ) {
                    StudentAvatar(student.fullName, student.imageUrl, size = 52.dp)
                }
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(
                        now.format(DateTimeFormatter.ofPattern("EEEE, d MMM", Locale.ENGLISH)),
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = colors.primary,
                    )
                    Text(
                        student.fullName,
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.ExtraBold,
                        color = colors.onSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    if (student.admissionNo.isNotBlank()) {
                        Text("Admission no. " + student.admissionNo,
                            style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant)
                    }
                    FlowRow(
                        modifier = Modifier.padding(top = 4.dp),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        val enrollment = listOfNotNull(student.className, student.sectionName)
                            .filter(String::isNotBlank).joinToString(" · ")
                        if (enrollment.isNotEmpty()) WorkspaceBadge(enrollment)
                        student.academicYearName?.takeIf(String::isNotBlank)?.let { WorkspaceBadge(it) }
                        student.rollNo?.let { WorkspaceBadge("Roll $it") }
                    }
                }
            }
            HorizontalDivider(color = colors.outlineVariant.copy(alpha = 0.7f))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Button(
                    onClick = { onOpen(StudentHomeDestination.HOMEWORK) },
                    modifier = Modifier.weight(1f).height(44.dp),
                    shape = RoundedCornerShape(12.dp),
                ) {
                    Text("View homework", fontWeight = FontWeight.SemiBold, maxLines = 1)
                }
                OutlinedButton(
                    onClick = { onOpen(StudentHomeDestination.TIMETABLE) },
                    modifier = Modifier.weight(1f).height(44.dp),
                    shape = RoundedCornerShape(12.dp),
                ) {
                    Text("Timetable", fontWeight = FontWeight.SemiBold, maxLines = 1)
                }
            }
        }
    }
}

@Composable
private fun StudentIconTile(icon: ImageVector, tint: Color) {
    Surface(shape = RoundedCornerShape(10.dp), color = tint.copy(alpha = 0.11f)) {
        Box(Modifier.size(36.dp), contentAlignment = Alignment.Center) {
            Icon(icon, null, Modifier.size(19.dp), tint = tint)
        }
    }
}

@Composable
private fun StudentSummaryTile(label: String, value: String, note: String, icon: ImageVector, tint: Color,
    modifier: Modifier, onClick: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    val isLight = colors.surface.luminance() > 0.5f
    Surface(
        onClick = onClick,
        modifier = modifier,
        shape = MaterialTheme.shapes.large,
        color = colors.surface,
        border = BorderStroke(1.dp, tint.copy(alpha = if (isLight) 0.22f else 0.34f)),
        shadowElevation = 0.dp,
        tonalElevation = 0.dp,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    Brush.verticalGradient(
                        listOf(
                            tint.copy(alpha = if (isLight) 0.055f else 0.14f),
                            Color.Transparent,
                        ),
                    ),
                ),
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(3.dp)
                    .background(
                        Brush.horizontalGradient(
                            listOf(tint.copy(alpha = 0.85f), tint.copy(alpha = 0.28f)),
                        ),
                    ),
            )
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 112.dp)
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Surface(
                        modifier = Modifier.size(30.dp),
                        shape = RoundedCornerShape(9.dp),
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
                        fontWeight = FontWeight.SemiBold,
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
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
            }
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

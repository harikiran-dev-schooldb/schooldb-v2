package com.schooldb.mobile.family

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.automirrored.outlined.Assignment
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.SwapHoriz
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.Campaign
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material.icons.outlined.ErrorOutline
import androidx.compose.material.icons.outlined.Event
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.outlined.Payments
import androidx.compose.material.icons.outlined.Schedule
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.composables.icons.lucide.BookOpen
import com.composables.icons.lucide.CalendarClock
import com.composables.icons.lucide.Check
import com.composables.icons.lucide.GraduationCap
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.Trophy
import com.composables.icons.lucide.X
import com.schooldb.mobile.ui.SchoolDbNavIcons
import com.schooldb.mobile.ui.SchoolLogo
import com.schooldb.mobile.ui.StudentAvatar
import com.schooldb.mobile.ui.WorkspacePanel
import com.schooldb.mobile.ui.WorkspaceStatusBadge
import com.schooldb.mobile.ui.formatRupee
import com.schooldb.mobile.ui.formatShortDate
import com.schooldb.mobile.ui.rememberWorkspaceShimmerBrush
import com.schooldb.mobile.ui.theme.SemanticTone
import com.schooldb.mobile.ui.theme.semanticColors
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale

internal enum class LearningSection(val label: String, val icon: ImageVector) {
    HOMEWORK("Homework", Icons.AutoMirrored.Outlined.Assignment),
    RESULTS("Results", Lucide.Trophy),
    TIMETABLE("Timetable", Icons.Outlined.Schedule),
    EXAMS("Exams", Lucide.CalendarClock),
    COURSES("Courses", Lucide.BookOpen),
}

/**
 * Modern, minimal, school-branded Home experience for both Parents and Students.
 * Strict section priority:
 * 1. Child header (photo/initials, name, class/section, school identity, child switcher)
 * 2. Today (attendance status, relevant event / next class, urgent notices)
 * 3. Homework (subject, summary, due date, due status)
 * 4. Fees (outstanding/upcoming amount, due date, clear payment action)
 * 5. School updates (announcements & easy-to-reach teacher messages/notices)
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun FamilyHomeScreen(
    dashboard: FamilyDashboard,
    student: FamilyStudent,
    state: FamilyUiState,
    onSelectStudent: (String) -> Unit,
    onRefresh: () -> Unit,
    onOpenAttendance: () -> Unit,
    onOpenHomework: (String?) -> Unit,
    onOpenFees: () -> Unit,
    onOpenResults: () -> Unit,
    onOpenTimetable: () -> Unit,
    onOpenCalendar: () -> Unit,
    onOpenNotifications: () -> Unit,
    onOpenMessages: () -> Unit,
    onOpenProfile: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = MaterialTheme.colorScheme
    val semantics = MaterialTheme.semanticColors
    val now = ZonedDateTime.now(ZoneId.of("Asia/Kolkata"))
    val today = now.toLocalDate()
    val currentTime = now.toLocalTime()
    val isParent = dashboard.role != "STUDENT"
    val scopedDetails = familyDetailsForStudent(student.id, state.detailsStudentId, state.details)
    val isLoadingDetails = state.detailsLoading && scopedDetails == null
    var showChildSheet by rememberSaveable { mutableStateOf(false) }

    val lastUpdatedText = remember(state.detailsLastUpdatedMillis, state.lastUpdatedMillis) {
        formatLastUpdated(state.detailsLastUpdatedMillis ?: state.lastUpdatedMillis)
    }

    // Derived today insights (strictly never assuming present/paid/zero when missing)
    val todayAttendanceRecords = remember(scopedDetails, today) {
        scopedDetails?.attendance?.records?.filter { it.date.take(10) == today.toString() }.orEmpty()
    }
    val todayClasses = remember(scopedDetails, today) {
        classesOn(scopedDetails?.timetable.orEmpty(), today)
    }
    val nextOrCurrentClass = remember(todayClasses, currentTime) {
        todayClasses.firstOrNull { period ->
            val end = parseHomeTime(period.endTime)
            end == null || end.isAfter(currentTime)
        } ?: todayClasses.firstOrNull()
    }
    val upcomingEvents = remember(scopedDetails, today) {
        scopedDetails?.calendarEvents
            ?.filter { it.endDate.take(10) >= today.toString() }
            ?.sortedBy { it.startDate }
            .orEmpty()
    }
    val urgentNotices = remember(state.notifications) {
        state.notifications.filter { !it.read && (it.priority.equals("URGENT", true) || it.priority.equals("HIGH", true)) }
    }
    val recentNotices = remember(state.notifications) {
        state.notifications.take(3)
    }
    val nextDueInstallment = remember(scopedDetails) {
        scopedDetails?.fees?.installments
            ?.filter { it.outstanding > 0 }
            ?.minByOrNull { it.dueDate }
    }
    val displayHomework = remember(scopedDetails, student.recentHomework, today) {
        val detailed = scopedDetails?.homework
        if (!detailed.isNullOrEmpty()) {
            detailed.sortedWith(
                compareBy<FamilyHomeworkDetails> { it.dueDate?.take(10) ?: "9999-12-31" }
                    .thenByDescending { it.assignedDate },
            ).take(3).map {
                HomeHomeworkPreview(it.id, it.title, it.subjectName, it.dueDate, it.completed)
            }
        } else {
            student.recentHomework.take(3).map {
                HomeHomeworkPreview(it.id, it.title, it.subjectName, it.dueDate.takeIf(String::isNotBlank), null)
            }
        }
    }

    PullToRefreshBox(
        isRefreshing = (state.loading || state.detailsLoading) && state.dashboard != null,
        onRefresh = onRefresh,
        modifier = modifier
            .fillMaxSize()
            .background(colors.background),
    ) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            // 1. CHILD HEADER
            item(key = "child-header") {
                ChildHeaderCard(
                    dashboard = dashboard,
                    student = student,
                    isParent = isParent,
                    lastUpdated = lastUpdatedText,
                    onSwitchChild = { showChildSheet = true },
                    onOpenProfile = onOpenProfile,
                )
            }

            // Quick horizontal switcher pill bar for families with multiple children
            if (dashboard.students.size > 1) {
                item(key = "child-quick-strip") {
                    QuickChildSwitcherStrip(
                        students = dashboard.students,
                        selectedId = student.id,
                        onSelect = onSelectStudent,
                    )
                }
            }

            // Non-blocking error banner when live details failed to load
            if (state.detailsError != null) {
                item(key = "details-error") {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        color = semantics.danger.container,
                        border = BorderStroke(0.75.dp, semantics.danger.border),
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 14.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            Icon(
                                Icons.Outlined.ErrorOutline,
                                contentDescription = null,
                                tint = semantics.danger.accent,
                                modifier = Modifier.size(20.dp),
                            )
                            Text(
                                text = state.detailsError,
                                modifier = Modifier.weight(1f),
                                style = MaterialTheme.typography.bodySmall,
                                color = semantics.danger.onContainer,
                            )
                            TextButton(onClick = onRefresh) {
                                Text("Retry", fontWeight = FontWeight.Bold, color = semantics.danger.accent)
                            }
                        }
                    }
                }
            }

            // 2. TODAY (Attendance, relevant event / next class, urgent notices)
            item(key = "today-section") {
                TodayPriorityCard(
                    today = today,
                    student = student,
                    details = scopedDetails,
                    isLoading = isLoadingDetails,
                    todayAttendance = todayAttendanceRecords,
                    nextClass = nextOrCurrentClass,
                    upcomingEvent = upcomingEvents.firstOrNull(),
                    urgentNotice = urgentNotices.firstOrNull(),
                    onOpenAttendance = onOpenAttendance,
                    onOpenTimetable = onOpenTimetable,
                    onOpenCalendar = onOpenCalendar,
                    onOpenNotifications = onOpenNotifications,
                )
            }

            // 3. HOMEWORK (Subject, task summary, due date, due status)
            item(key = "homework-section") {
                HomeworkPriorityCard(
                    pendingCount = student.pendingHomeworkCount,
                    pastDueCount = scopedDetails?.agenda?.pastDueHomework,
                    items = displayHomework,
                    today = today,
                    isLoading = isLoadingDetails && displayHomework.isEmpty(),
                    onViewAll = { onOpenHomework(null) },
                    onOpenItem = { id -> onOpenHomework(id) },
                )
            }

            // 4. FEES (Outstanding / upcoming amount, due date, clear payment action)
            item(key = "fees-section") {
                FeesPriorityCard(
                    student = student,
                    details = scopedDetails,
                    nextInstallment = nextDueInstallment,
                    today = today,
                    isLoading = isLoadingDetails,
                    isParent = isParent,
                    onOpenFees = onOpenFees,
                )
            }

            // 5. SCHOOL UPDATES (Announcements & teacher messages)
            item(key = "updates-section") {
                SchoolUpdatesPriorityCard(
                    unreadCount = state.unreadNotificationCount,
                    unreadTeacherMessages = state.unreadTeacherMessageCount,
                    isParent = isParent,
                    notices = recentNotices,
                    isLoading = state.notificationsLoading && recentNotices.isEmpty(),
                    error = state.notificationsError?.takeIf { recentNotices.isEmpty() },
                    onRetry = onRefresh,
                    onOpenAll = onOpenNotifications,
                    onOpenMessages = onOpenMessages,
                )
            }

            // Compact subtle quick links (Results & Timetable) without crowding Home
            item(key = "quick-academic-links") {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    CompactAcademicLinkTile(
                        title = "Results",
                        subtitle = if (student.completedResultCount == 0) "No exams yet" else "${student.completedResultCount} published",
                        icon = Lucide.Trophy,
                        onClick = onOpenResults,
                        modifier = Modifier.weight(1f),
                    )
                    CompactAcademicLinkTile(
                        title = "Timetable",
                        subtitle = if (scopedDetails == null) "Weekly schedule" else if (todayClasses.isEmpty()) "No classes today" else "${todayClasses.size} classes today",
                        icon = Icons.Outlined.Schedule,
                        onClick = onOpenTimetable,
                        modifier = Modifier.weight(1f),
                    )
                }
            }
        }
    }

    if (showChildSheet && dashboard.students.size > 1) {
        ChildSwitcherSheet(
            schoolName = dashboard.schoolName,
            students = dashboard.students,
            selectedId = student.id,
            onSelect = { id ->
                showChildSheet = false
                if (id != student.id) onSelectStudent(id)
            },
            onDismiss = { showChildSheet = false },
        )
    }
}

private data class HomeHomeworkPreview(
    val id: String,
    val title: String,
    val subjectName: String,
    val dueDate: String?,
    val completed: Boolean? = null,
)

private fun parseHomeTime(value: String): LocalTime? = runCatching {
    LocalTime.parse(value.trim().take(5), DateTimeFormatter.ofPattern("HH:mm"))
}.getOrNull()

private fun homeDayShort(value: String?): String =
    value?.takeIf(String::isNotBlank)?.let {
        formatShortDate(it)
    } ?: "No due date"

@Composable
private fun ChildHeaderCard(
    dashboard: FamilyDashboard,
    student: FamilyStudent,
    isParent: Boolean,
    lastUpdated: String?,
    onSwitchChild: () -> Unit,
    onOpenProfile: () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val hasMultipleChildren = dashboard.students.size > 1
    val enrollmentLine = listOfNotNull(
        student.className?.let { "Class $it" },
        student.sectionName?.let { "Section $it" },
        student.rollNo?.let { "Roll $it" },
    ).joinToString(" · ").ifBlank { "Enrollment pending" }

    WorkspacePanel(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(22.dp),
        border = BorderStroke(0.75.dp, colors.outlineVariant),
    ) {
        Column(Modifier.fillMaxWidth()) {
            // Subtle school-brand accent bar
            Box(
                Modifier
                    .fillMaxWidth()
                    .height(4.dp)
                    .background(colors.primary),
            )
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                // School identity + academic year + updated info row
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    SchoolLogo(dashboard.schoolName, dashboard.schoolLogoUrl, size = 24.dp)
                    Text(
                        text = dashboard.schoolName,
                        modifier = Modifier.weight(1f),
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = colors.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    if (!student.academicYearName.isNullOrBlank()) {
                        Surface(
                            shape = CircleShape,
                            color = colors.tertiaryContainer,
                        ) {
                            Text(
                                text = student.academicYearName,
                                modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp),
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.SemiBold,
                                color = colors.onTertiaryContainer,
                                maxLines = 1,
                            )
                        }
                    }
                }

                // Child identity row
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .clickable(role = Role.Button, onClickLabel = "View profile", onClick = onOpenProfile)
                        .padding(vertical = 2.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    Surface(
                        shape = CircleShape,
                        border = BorderStroke(2.dp, colors.primary.copy(alpha = 0.28f)),
                        color = Color.Transparent,
                    ) {
                        StudentAvatar(
                            name = student.fullName,
                            imageUrl = student.imageUrl,
                            size = 56.dp,
                            backgroundColor = colors.primaryContainer,
                            contentColor = colors.primary,
                        )
                    }
                    Column(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(3.dp),
                    ) {
                        Text(
                            text = student.fullName,
                            modifier = Modifier.semantics { heading() },
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold,
                            color = colors.onSurface,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Text(
                            text = enrollmentLine,
                            style = MaterialTheme.typography.bodyMedium,
                            color = colors.onSurfaceVariant,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            if (student.admissionNo.isNotBlank()) {
                                Text(
                                    text = "Adm ${student.admissionNo}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = colors.onSurfaceVariant,
                                )
                            }
                            if (lastUpdated != null) {
                                Text(
                                    text = "· $lastUpdated",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = colors.onSurfaceVariant,
                                )
                            }
                        }
                    }
                }

                // Child switcher action bar when multiple children are linked
                if (hasMultipleChildren) {
                    HorizontalDivider(thickness = 0.5.dp, color = colors.outlineVariant)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Text(
                            text = if (isParent) "${dashboard.students.size} children linked" else "${dashboard.students.size} profiles linked",
                            style = MaterialTheme.typography.labelMedium,
                            color = colors.onSurfaceVariant,
                            modifier = Modifier.weight(1f),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Surface(
                            onClick = onSwitchChild,
                            shape = RoundedCornerShape(12.dp),
                            color = colors.primaryContainer,
                            modifier = Modifier
                                .heightIn(min = 40.dp)
                                .semantics { contentDescription = "Switch child, currently viewing ${student.fullName}" },
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                            ) {
                                Icon(
                                    Icons.Default.SwapHoriz,
                                    contentDescription = null,
                                    tint = colors.primary,
                                    modifier = Modifier.size(16.dp),
                                )
                                Text(
                                    text = "Switch child",
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = colors.primary,
                                )
                                Icon(
                                    Icons.Default.KeyboardArrowDown,
                                    contentDescription = null,
                                    tint = colors.primary,
                                    modifier = Modifier.size(16.dp),
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun QuickChildSwitcherStrip(
    students: List<FamilyStudent>,
    selectedId: String,
    onSelect: (String) -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val haptic = LocalHapticFeedback.current
    LazyRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        items(students, key = { it.id }) { child ->
            val selected = child.id == selectedId
            Surface(
                onClick = {
                    if (!selected) {
                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        onSelect(child.id)
                    }
                },
                shape = RoundedCornerShape(14.dp),
                color = if (selected) colors.primary else colors.surface,
                contentColor = if (selected) colors.onPrimary else colors.onSurface,
                border = if (selected) null else BorderStroke(0.75.dp, colors.outlineVariant),
                modifier = Modifier
                    .heightIn(min = 48.dp)
                    .semantics {
                        contentDescription = if (selected) "${child.fullName}, selected" else "Switch to ${child.fullName}"
                    },
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    StudentAvatar(
                        name = child.fullName,
                        imageUrl = child.imageUrl,
                        size = 28.dp,
                        backgroundColor = if (selected) colors.onPrimary.copy(alpha = 0.22f) else colors.primaryContainer,
                        contentColor = if (selected) colors.onPrimary else colors.primary,
                    )
                    Column {
                        Text(
                            text = child.fullName.substringBefore(' '),
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                        )
                        val cls = listOfNotNull(child.className, child.sectionName).joinToString("-")
                        if (cls.isNotBlank()) {
                            Text(
                                text = cls,
                                style = MaterialTheme.typography.labelSmall,
                                color = if (selected) colors.onPrimary.copy(alpha = 0.85f) else colors.onSurfaceVariant,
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
private fun TodayPriorityCard(
    today: LocalDate,
    student: FamilyStudent,
    details: FamilyStudentDetails?,
    isLoading: Boolean,
    todayAttendance: List<FamilyAttendanceRecord>,
    nextClass: FamilyTimetableEntry?,
    upcomingEvent: FamilyCalendarEvent?,
    urgentNotice: FamilyNotification?,
    onOpenAttendance: () -> Unit,
    onOpenTimetable: () -> Unit,
    onOpenCalendar: () -> Unit,
    onOpenNotifications: () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val semantics = MaterialTheme.semanticColors

    HomeSectionCard(
        title = "Today",
        subtitle = today.format(DateTimeFormatter.ofPattern("EEEE, d MMMM", Locale.ENGLISH)),
        icon = Icons.Outlined.CalendarMonth,
    ) {
        // Urgent notice strip (if any)
        if (urgentNotice != null) {
            Surface(
                onClick = onOpenNotifications,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp),
                color = semantics.danger.container,
                border = BorderStroke(0.75.dp, semantics.danger.border),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Icon(
                        Icons.Outlined.Notifications,
                        contentDescription = null,
                        tint = semantics.danger.accent,
                        modifier = Modifier.size(18.dp),
                    )
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            text = "URGENT NOTICE",
                            style = MaterialTheme.typography.labelSmall.copy(letterSpacing = 0.5.sp),
                            fontWeight = FontWeight.ExtraBold,
                            color = semantics.danger.accent,
                        )
                        Text(
                            text = urgentNotice.title,
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                            color = semantics.danger.onContainer,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    Icon(
                        SchoolDbNavIcons.ChevronRight,
                        contentDescription = "Open urgent notice",
                        tint = semantics.danger.accent,
                        modifier = Modifier.size(16.dp),
                    )
                }
            }
        }

        // Attendance status row (never assumes Present when missing or loading)
        if (isLoading) {
            HomeRowSkeleton()
        } else {
            val statuses = todayAttendance.map { it.status.trim().uppercase(Locale.ENGLISH) }.distinct()
            val (statusLabel, statusDetail, tone) = when {
                statuses.isEmpty() -> Triple(
                    "Not recorded",
                    student.attendancePercentage?.let {
                        "${formatPct(it)} overall · ${student.attendanceAttended} of ${student.attendanceTotal} sessions"
                    } ?: "No attendance marked today yet",
                    semantics.neutral,
                )
                "ABSENT" in statuses -> Triple(
                    "Absent today",
                    if (statuses.size > 1) statuses.joinToString(" · ") { familyReadable(it) } else "Marked absent for today",
                    semantics.danger,
                )
                "LATE" in statuses -> Triple(
                    "Late arrival",
                    "Marked late today",
                    semantics.warning,
                )
                "LEAVE" in statuses -> Triple(
                    "On leave",
                    "Approved or recorded leave today",
                    semantics.warning,
                )
                "PRESENT" in statuses -> Triple(
                    "Present today",
                    student.attendancePercentage?.let { "${formatPct(it)} overall attendance" } ?: "Attendance recorded",
                    semantics.success,
                )
                else -> Triple(
                    familyReadable(statuses.first()),
                    "Recorded status for today",
                    semantics.neutral,
                )
            }
            HomeInfoRow(
                title = "Attendance",
                detail = statusDetail,
                icon = if (statuses.contains("PRESENT")) Icons.Default.CheckCircle else Icons.Outlined.CalendarMonth,
                tone = tone,
                badgeLabel = statusLabel,
                onClick = onOpenAttendance,
            )
            // Subtle progress indicator only when real attendance records exist
            student.attendancePercentage?.let { pct ->
                if (student.attendanceTotal > 0) {
                    LinearProgressIndicator(
                        progress = { (pct / 100.0).toFloat().coerceIn(0f, 1f) },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(5.dp)
                            .clip(CircleShape),
                        color = if (pct < 75.0) semantics.danger.accent else semantics.success.accent,
                        trackColor = colors.surfaceContainerHigh,
                        gapSize = 0.dp,
                        drawStopIndicator = {},
                    )
                }
            }
        }

        // Next class OR upcoming school event
        if (isLoading) {
            HomeRowSkeleton()
        } else {
            if (nextClass != null) {
                val timeText = listOf(nextClass.startTime.take(5), nextClass.endTime.take(5))
                    .filter(String::isNotBlank)
                    .joinToString(" – ")
                HomeInfoRow(
                    title = nextClass.subjectName,
                    detail = listOfNotNull(timeText.takeIf(String::isNotBlank), nextClass.teacherName.takeIf(String::isNotBlank)).joinToString(" · "),
                    icon = Icons.Outlined.Schedule,
                    tone = semantics.info,
                    badgeLabel = nextClass.periodName.ifBlank { "Class" },
                    onClick = onOpenTimetable,
                )
            }
            if (upcomingEvent != null) {
                val eventDate = runCatching { LocalDate.parse(upcomingEvent.startDate.take(10)) }.getOrNull()
                val eventLabel = when (eventDate) {
                    today -> "Today"
                    today.plusDays(1) -> "Tomorrow"
                    else -> homeDayShort(upcomingEvent.startDate)
                }
                HomeInfoRow(
                    title = upcomingEvent.title,
                    detail = "${familyReadable(upcomingEvent.category)} · $eventLabel",
                    icon = Icons.Outlined.Event,
                    tone = if (upcomingEvent.category.equals("EXAM", true)) semantics.warning else semantics.info,
                    badgeLabel = eventLabel,
                    onClick = onOpenCalendar,
                )
            } else if (details != null && nextClass == null) {
                HomeEmptyInline("No classes or school events scheduled for today.")
            }
        }
    }
}

@Composable
private fun HomeworkPriorityCard(
    pendingCount: Int,
    pastDueCount: Int?,
    items: List<HomeHomeworkPreview>,
    today: LocalDate,
    isLoading: Boolean,
    onViewAll: () -> Unit,
    onOpenItem: (String) -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val semantics = MaterialTheme.semanticColors

    HomeSectionCard(
        title = "Homework",
        subtitle = when {
            pastDueCount != null && pastDueCount > 0 -> "$pastDueCount past due · $pendingCount active"
            pendingCount > 0 -> "$pendingCount active assignment${if (pendingCount == 1) "" else "s"}"
            else -> "Recent class assignments"
        },
        icon = Icons.AutoMirrored.Outlined.Assignment,
        actionLabel = "View all",
        onAction = onViewAll,
    ) {
        when {
            isLoading -> {
                HomeRowSkeleton()
                HomeRowSkeleton()
            }
            items.isEmpty() -> {
                HomeEmptyInline("No homework posted right now.")
            }
            else -> {
                items.forEachIndexed { index, hw ->
                    if (index > 0) HorizontalDivider(thickness = 0.5.dp, color = colors.outlineVariant)
                    val dueDay = hw.dueDate?.let { runCatching { LocalDate.parse(it.take(10)) }.getOrNull() }
                    val daysDiff = dueDay?.let { ChronoUnit.DAYS.between(today, it) }
                    val (badgeText, badgeTone) = when {
                        hw.completed == true -> "Done" to semantics.success
                        daysDiff == null -> "No due date" to semantics.neutral
                        daysDiff < 0 -> "Past due" to semantics.danger
                        daysDiff == 0L -> "Due today" to semantics.warning
                        daysDiff == 1L -> "Tomorrow" to semantics.warning
                        else -> "Due ${homeDayShort(hw.dueDate)}" to semantics.info
                    }
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .clickable(role = Role.Button) { onOpenItem(hw.id) }
                            .padding(vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                            Text(
                                text = hw.subjectName,
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                color = colors.tertiary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                text = hw.title,
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.SemiBold,
                                color = colors.onSurface,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                            )
                            if (hw.dueDate != null) {
                                Text(
                                    text = "Due ${homeDayShort(hw.dueDate)}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = colors.onSurfaceVariant,
                                )
                            }
                        }
                        WorkspaceStatusBadge(label = badgeText, tone = badgeTone)
                    }
                }
                    Text(
                        text = "Tap any assignment to view details or update status.",
                        style = MaterialTheme.typography.labelSmall,
                        color = colors.onSurfaceVariant,
                    )
            }
        }
    }
}

@Composable
private fun FeesPriorityCard(
    student: FamilyStudent,
    details: FamilyStudentDetails?,
    nextInstallment: FamilyFeeInstallment?,
    today: LocalDate,
    isLoading: Boolean,
    isParent: Boolean,
    onOpenFees: () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val semantics = MaterialTheme.semanticColors

    HomeSectionCard(
        title = "Fees",
        subtitle = if (details == null && isLoading) "Checking fee balance…" else if (nextInstallment != null) nextInstallment.name else "Fee summary & receipts",
        icon = Icons.Outlined.Payments,
        actionLabel = "Receipts",
        onAction = onOpenFees,
    ) {
        if (isLoading) {
            HomeRowSkeleton()
        } else {
            val amountDue = details?.fees?.outstanding ?: student.outstandingFee
            val hasDue = amountDue > 0.0
            val dueDate = nextInstallment?.dueDate?.let { runCatching { LocalDate.parse(it.take(10)) }.getOrNull() }
            val overdue = dueDate != null && dueDate.isBefore(today)
            val tone = when {
                overdue -> semantics.danger
                hasDue -> semantics.warning
                else -> semantics.success
            }
            val statusBadge = when {
                overdue -> "Overdue"
                hasDue && dueDate == today -> "Due today"
                hasDue -> "Due soon"
                details != null -> "Cleared"
                else -> "Up to date"
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(2.dp),
                ) {
                    Text(
                        text = if (hasDue) "Amount due" else "Balance due",
                        style = MaterialTheme.typography.labelMedium,
                        color = colors.onSurfaceVariant,
                    )
                    Text(
                        text = if (details == null && !hasDue) "—" else formatRupee(amountDue),
                        style = MaterialTheme.typography.headlineSmall.copy(fontFeatureSettings = "tnum"),
                        fontWeight = FontWeight.ExtraBold,
                        color = if (hasDue) colors.onSurface else semantics.success.accent,
                    )
                    if (nextInstallment != null) {
                        Text(
                            text = "Due ${homeDayShort(nextInstallment.dueDate)}",
                            style = MaterialTheme.typography.bodySmall,
                            color = if (overdue) semantics.danger.accent else colors.onSurfaceVariant,
                        )
                    } else if (details != null && details.fees.installments.isEmpty()) {
                        Text(
                            text = "No fee plan assigned for this year.",
                            style = MaterialTheme.typography.bodySmall,
                            color = colors.onSurfaceVariant,
                        )
                    }
                }
                if (details != null || hasDue) {
                    WorkspaceStatusBadge(label = statusBadge, tone = tone)
                }
            }

            val canPayOnline = details?.workspace?.canPay == true &&
                (details.fees.cashfreeAvailable || details.fees.easebuzzAvailable)
            if (hasDue) {
                Button(
                    onClick = onOpenFees,
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 48.dp),
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = colors.primary,
                        contentColor = colors.onPrimary,
                    ),
                ) {
                    Text(
                        text = if (isParent && canPayOnline) "Pay ${formatRupee(amountDue)}" else "Review & pay fees",
                        fontWeight = FontWeight.Bold,
                    )
                    Spacer(Modifier.width(8.dp))
                    Icon(
                        Icons.AutoMirrored.Filled.ArrowForward,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp),
                    )
                }
            } else {
                OutlinedButton(
                    onClick = onOpenFees,
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 46.dp),
                    shape = RoundedCornerShape(14.dp),
                ) {
                    Text("View fee history & receipts", fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}

@Composable
private fun SchoolUpdatesPriorityCard(
    unreadCount: Int,
    unreadTeacherMessages: Int,
    isParent: Boolean,
    notices: List<FamilyNotification>,
    isLoading: Boolean,
    error: String?,
    onRetry: () -> Unit,
    onOpenAll: () -> Unit,
    onOpenMessages: () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val semantics = MaterialTheme.semanticColors

    HomeSectionCard(
        title = "School updates",
        subtitle = if (unreadCount > 0) "$unreadCount unread announcement${if (unreadCount == 1) "" else "s"}" else "Announcements & teacher messages",
        icon = Icons.Outlined.Campaign,
        actionLabel = "See all",
        onAction = onOpenAll,
    ) {
        // Direct easy-to-reach shortcut for 1:1 teacher messages (parents) or announcements
        Surface(
            onClick = if (isParent) onOpenMessages else onOpenAll,
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(14.dp),
            color = colors.primaryContainer.copy(alpha = 0.55f),
            border = BorderStroke(0.5.dp, colors.primary.copy(alpha = 0.2f)),
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Icon(
                    Icons.Outlined.ChatBubbleOutline,
                    contentDescription = null,
                    tint = colors.primary,
                    modifier = Modifier.size(18.dp),
                )
                Column(Modifier.weight(1f)) {
                    Text(
                        text = if (isParent) "Message class teacher" else "Announcements & notices",
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.SemiBold,
                        color = colors.onPrimaryContainer,
                    )
                    Text(
                        text = when {
                            isParent && unreadTeacherMessages > 0 -> "$unreadTeacherMessages unread teacher repl${if (unreadTeacherMessages == 1) "y" else "ies"}"
                            isParent -> "Start or continue a direct thread"
                            unreadCount > 0 -> "Tap to read $unreadCount new update${if (unreadCount == 1) "" else "s"}"
                            else -> "View updates from teachers & school office"
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.onPrimaryContainer.copy(alpha = 0.8f),
                    )
                }
                val badgeCount = if (isParent) unreadTeacherMessages else unreadCount
                if (badgeCount > 0) {
                    Surface(shape = CircleShape, color = colors.primary) {
                        Text(
                            text = if (badgeCount > 99) "99+" else badgeCount.toString(),
                            modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp),
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = colors.onPrimary,
                        )
                    }
                }
                Icon(
                    SchoolDbNavIcons.ChevronRight,
                    contentDescription = null,
                    tint = colors.primary,
                    modifier = Modifier.size(16.dp),
                )
            }
        }

        when {
            isLoading -> HomeRowSkeleton()
            error != null -> {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(error, modifier = Modifier.weight(1f), style = MaterialTheme.typography.bodySmall, color = semantics.danger.accent)
                    TextButton(onClick = onRetry) { Text("Retry") }
                }
            }
            notices.isEmpty() -> HomeEmptyInline("No announcements posted yet.")
            else -> {
                notices.forEachIndexed { index, notice ->
                    if (index > 0) HorizontalDivider(thickness = 0.5.dp, color = colors.outlineVariant)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .clickable(role = Role.Button, onClick = onOpenAll)
                            .padding(vertical = 8.dp),
                        verticalAlignment = Alignment.Top,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Box(
                            modifier = Modifier
                                .padding(top = 6.dp)
                                .size(8.dp)
                                .clip(CircleShape)
                                .background(
                                    when {
                                        !notice.read && notice.priority.equals("URGENT", true) -> semantics.danger.accent
                                        !notice.read -> colors.primary
                                        else -> colors.outlineVariant
                                    },
                                ),
                        )
                        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                            ) {
                                Text(
                                    text = notice.title,
                                    modifier = Modifier.weight(1f),
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = if (!notice.read) FontWeight.Bold else FontWeight.Medium,
                                    color = colors.onSurface,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                if (notice.priority.equals("URGENT", true)) {
                                    WorkspaceStatusBadge("Urgent", tone = semantics.danger)
                                }
                            }
                            if (notice.body.isNotBlank()) {
                                Text(
                                    text = notice.body,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = colors.onSurfaceVariant,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            Text(
                                text = listOf(
                                    familyReadable(notice.category),
                                    homeDayShort(notice.publishedAt),
                                ).filter(String::isNotBlank).joinToString(" · "),
                                style = MaterialTheme.typography.labelSmall,
                                color = colors.onSurfaceVariant,
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun CompactAcademicLinkTile(
    title: String,
    subtitle: String,
    icon: ImageVector,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = MaterialTheme.colorScheme
    WorkspacePanel(
        onClick = onClick,
        modifier = modifier,
        shape = RoundedCornerShape(18.dp),
        border = BorderStroke(0.75.dp, colors.outlineVariant),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 64.dp)
                .padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Surface(
                shape = RoundedCornerShape(10.dp),
                color = colors.primaryContainer,
                modifier = Modifier.size(36.dp),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(icon, contentDescription = null, tint = colors.primary, modifier = Modifier.size(18.dp))
                }
            }
            Column(Modifier.weight(1f)) {
                Text(title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(subtitle, style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
    }
}

@Composable
private fun HomeSectionCard(
    title: String,
    subtitle: String,
    icon: ImageVector,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    WorkspacePanel(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(22.dp),
        border = BorderStroke(0.75.dp, colors.outlineVariant),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = colors.surfaceContainerLow,
                    modifier = Modifier.size(34.dp),
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(icon, contentDescription = null, tint = colors.primary, modifier = Modifier.size(18.dp))
                    }
                }
                Column(Modifier.weight(1f)) {
                    Text(
                        text = title,
                        modifier = Modifier.semantics { heading() },
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = colors.onSurface,
                    )
                    Text(
                        text = subtitle,
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                if (actionLabel != null && onAction != null) {
                    TextButton(onClick = onAction) {
                        Text(actionLabel, fontWeight = FontWeight.SemiBold)
                    }
                }
            }
            content()
        }
    }
}

@Composable
private fun HomeInfoRow(
    title: String,
    detail: String,
    icon: ImageVector,
    tone: SemanticTone,
    badgeLabel: String,
    onClick: () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    Surface(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        color = colors.surfaceContainerLow,
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 56.dp)
                .padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Surface(
                shape = RoundedCornerShape(10.dp),
                color = tone.container,
                modifier = Modifier.size(34.dp),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(icon, contentDescription = null, tint = tone.accent, modifier = Modifier.size(18.dp))
                }
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.SemiBold,
                    color = colors.onSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                if (detail.isNotBlank()) {
                    Text(
                        text = detail,
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.onSurfaceVariant,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
            WorkspaceStatusBadge(label = badgeLabel, tone = tone)
        }
    }
}

@Composable
private fun HomeEmptyInline(message: String) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp),
        color = MaterialTheme.colorScheme.surfaceContainerLow,
    ) {
        Text(
            text = message,
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

@Composable
private fun HomeRowSkeleton() {
    val brush = rememberWorkspaceShimmerBrush()
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Box(Modifier.size(34.dp).clip(RoundedCornerShape(10.dp)).background(brush))
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Box(Modifier.fillMaxWidth(0.55f).height(12.dp).clip(RoundedCornerShape(6.dp)).background(brush))
            Box(Modifier.fillMaxWidth(0.38f).height(10.dp).clip(RoundedCornerShape(5.dp)).background(brush))
        }
        Box(Modifier.width(64.dp).height(20.dp).clip(RoundedCornerShape(6.dp)).background(brush))
    }
}

/**
 * Horizontal segmented selector for the Learning tab.
 * Keeps Homework, Results, Timetable, Exams, and Courses one tap apart.
 */
@Composable
internal fun LearningSectionBar(
    selected: LearningSection,
    pendingHomeworkCount: Int,
    onSelect: (LearningSection) -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = MaterialTheme.colorScheme
    val haptic = LocalHapticFeedback.current
    Surface(
        modifier = modifier.fillMaxWidth(),
        color = colors.surface,
    ) {
        Column {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                LearningSection.entries.forEach { section ->
                    val active = section == selected
                    val accessibilityNote = if (section == LearningSection.HOMEWORK && pendingHomeworkCount > 0) ", $pendingHomeworkCount active" else ""
                    Surface(
                        onClick = {
                            if (!active) {
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                onSelect(section)
                            }
                        },
                        shape = RoundedCornerShape(12.dp),
                        color = if (active) colors.primary else colors.surfaceContainerLow,
                        contentColor = if (active) colors.onPrimary else colors.onSurfaceVariant,
                        modifier = Modifier
                            .heightIn(min = 40.dp)
                            .semantics {
                                contentDescription = section.label + accessibilityNote + if (active) ", selected" else ""
                            },
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Icon(section.icon, contentDescription = null, modifier = Modifier.size(16.dp))
                            Text(
                                text = section.label,
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                                maxLines = 1,
                            )
                        }
                    }
                }
            }
            HorizontalDivider(thickness = 0.5.dp, color = colors.outlineVariant)
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun ChildSwitcherSheet(
    schoolName: String,
    students: List<FamilyStudent>,
    selectedId: String,
    onSelect: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
        containerColor = colors.surface,
        contentColor = colors.onSurface,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 20.dp)
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Column(Modifier.weight(1f)) {
                    Text(
                        text = "Switch child",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        text = schoolName,
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.onSurfaceVariant,
                    )
                }
                Surface(
                    onClick = onDismiss,
                    shape = CircleShape,
                    color = colors.surfaceContainerHigh,
                    modifier = Modifier.size(34.dp),
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(Lucide.X, contentDescription = "Close", modifier = Modifier.size(16.dp))
                    }
                }
            }

            students.forEach { child ->
                val selected = child.id == selectedId
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .selectable(selected = selected, role = Role.RadioButton) { onSelect(child.id) },
                    shape = RoundedCornerShape(16.dp),
                    color = if (selected) colors.primaryContainer else colors.surfaceContainerLow,
                    border = BorderStroke(
                        width = if (selected) 1.5.dp else 0.75.dp,
                        color = if (selected) colors.primary else colors.outlineVariant,
                    ),
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        StudentAvatar(
                            name = child.fullName,
                            imageUrl = child.imageUrl,
                            size = 44.dp,
                            backgroundColor = if (selected) colors.primary else lerp(colors.surface, colors.primary, 0.14f),
                            contentColor = if (selected) colors.onPrimary else colors.primary,
                        )
                        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                text = child.fullName,
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                                color = colors.onSurface,
                            )
                            Text(
                                text = listOfNotNull(
                                    child.className?.let { "Class $it" },
                                    child.sectionName?.let { "Sec $it" },
                                    child.academicYearName,
                                ).joinToString(" · ").ifBlank { child.relationship },
                                style = MaterialTheme.typography.bodySmall,
                                color = colors.onSurfaceVariant,
                            )
                            val attendanceSummary = child.attendancePercentage?.let { "Attendance ${formatPct(it)}" }
                            if (attendanceSummary != null) {
                                Text(
                                    text = attendanceSummary,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = colors.onSurfaceVariant,
                                )
                            }
                        }
                        if (selected) {
                            Icon(
                                Lucide.Check,
                                contentDescription = "Selected",
                                tint = colors.primary,
                                modifier = Modifier.size(20.dp),
                            )
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun StudentProfileSheet(
    dashboard: FamilyDashboard,
    student: FamilyStudent,
    onDismiss: () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
        containerColor = colors.surface,
        contentColor = colors.onSurface,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 20.dp)
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                StudentAvatar(
                    name = student.fullName,
                    imageUrl = student.imageUrl,
                    size = 60.dp,
                    backgroundColor = colors.primaryContainer,
                    contentColor = colors.primary,
                )
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(student.fullName, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                    Text(dashboard.schoolName, style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant)
                }
                Surface(
                    onClick = onDismiss,
                    shape = CircleShape,
                    color = colors.surfaceContainerHigh,
                    modifier = Modifier.size(34.dp),
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(Lucide.X, contentDescription = "Close", modifier = Modifier.size(16.dp))
                    }
                }
            }
            HorizontalDivider(thickness = 0.5.dp, color = colors.outlineVariant)
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = colors.surfaceContainerLow,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    ProfileDetailRow("Class", student.className ?: "—")
                    ProfileDetailRow("Section", student.sectionName ?: "—")
                    ProfileDetailRow("Roll number", student.rollNo?.toString() ?: "—")
                    ProfileDetailRow("Admission number", student.admissionNo.ifBlank { "—" })
                    ProfileDetailRow("Academic year", student.academicYearName ?: "—")
                    ProfileDetailRow("Relationship", familyReadable(student.relationship))
                }
            }
        }
    }
}

@Composable
private fun ProfileDetailRow(label: String, value: String) {
    val colors = MaterialTheme.colorScheme
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, style = MaterialTheme.typography.bodyMedium, color = colors.onSurfaceVariant)
        Text(value, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold, color = colors.onSurface)
    }
}

private fun formatPct(value: Double): String =
    if (value % 1.0 == 0.0) "${value.toInt()}%"
    else String.format(Locale.ENGLISH, "%.1f%%", value)

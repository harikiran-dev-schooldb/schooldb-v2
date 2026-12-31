package com.schooldb.mobile.family
import com.schooldb.mobile.ui.SchoolDbPremiumDialog
import com.schooldb.mobile.ui.theme.WebTopAppBar as TopAppBar

import com.schooldb.mobile.ui.WorkspaceFilterChip
import com.schooldb.mobile.ui.WorkspacePanel
import android.content.Intent
import androidx.compose.ui.graphics.toArgb
import com.schooldb.mobile.ui.theme.LocalSchoolDocumentPrimary
import android.content.Context
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.runtime.compositionLocalOf
import com.schooldb.mobile.ui.WorkspaceCard
import com.schooldb.mobile.ui.WorkspaceBadge
import com.schooldb.mobile.ui.WorkspaceHeading
import com.schooldb.mobile.ui.WorkspaceMetric
import com.schooldb.mobile.ui.WorkspaceNavigation
import com.schooldb.mobile.ui.WorkspaceDestination
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.selection.selectable
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.automirrored.outlined.Assignment
import androidx.compose.material.icons.automirrored.outlined.EventNote
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.filled.School
import androidx.compose.material.icons.filled.SwapHoriz
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.DirectionsBus
import androidx.compose.material.icons.outlined.Description
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.LocationOn
import androidx.compose.material.icons.outlined.LocalLibrary
import androidx.compose.material.icons.outlined.MoreHoriz
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.outlined.Payments
import androidx.compose.material.icons.outlined.Phone
import androidx.compose.material.icons.outlined.Route
import androidx.compose.material.icons.outlined.Schedule
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.platform.LocalContext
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
import androidx.compose.ui.unit.sp
import androidx.core.net.toUri
import androidx.core.content.FileProvider
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.viewmodel.compose.viewModel
import java.text.NumberFormat
import java.time.LocalDate
import java.time.Instant
import java.time.OffsetDateTime
import java.time.ZoneOffset
import java.time.YearMonth
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale
import java.io.File
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import com.composables.icons.lucide.CalendarCheck
import com.composables.icons.lucide.Bell
import com.composables.icons.lucide.ClipboardCheck
import com.composables.icons.lucide.GraduationCap
import com.composables.icons.lucide.House
import com.composables.icons.lucide.LayoutGrid
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.MessageSquareText
import com.schooldb.mobile.ui.notifications.NotificationFilter
import com.schooldb.mobile.ui.notifications.PremiumNotificationData
import com.schooldb.mobile.ui.notifications.PremiumNotificationEmpty
import com.schooldb.mobile.ui.notifications.PremiumNotificationFilters
import com.schooldb.mobile.ui.notifications.StudentInboxDay
import com.schooldb.mobile.ui.notifications.StudentInboxRow
import com.schooldb.mobile.ui.notifications.matches
import com.schooldb.mobile.ui.notifications.notificationDay
import com.schooldb.mobile.ui.ConnectionStateScreen
import com.schooldb.mobile.ui.OfflineDataBanner
import com.schooldb.mobile.ui.SchoolLogo
import com.schooldb.mobile.ui.SchoolDbHeaderAction
import com.schooldb.mobile.ui.SchoolDbRoleHeader
import com.schooldb.mobile.ui.StudentAvatar
import com.schooldb.mobile.preferences.AppPreferences

private val FamilyIndigo: Color
    @Composable get() = androidx.compose.material3.MaterialTheme.colorScheme.primary
private val FamilyGreen: Color
    @Composable get() = com.schooldb.mobile.ui.theme.LocalSemanticColors.current.success.accent
private val FamilyRed: Color
    @Composable get() = com.schooldb.mobile.ui.theme.LocalSemanticColors.current.danger.accent
private val FamilyAmber: Color
    @Composable get() = com.schooldb.mobile.ui.theme.LocalSemanticColors.current.warning.accent

private enum class FamilyTab(val label: String, val icon: ImageVector) {
    HOME("Home", Icons.Outlined.Home),
    LEARNING("Learning", Icons.AutoMirrored.Outlined.Assignment),
    ATTENDANCE("Attendance", Icons.Outlined.CalendarMonth),
    FEES("Fees", Icons.Outlined.Payments),
    MORE("More", Icons.Outlined.MoreHoriz),
}

private data class StudentNavItem(val tab: FamilyTab, val icon: ImageVector)

private val LocalFamilyTopBarHasBack = compositionLocalOf { false }
private val LocalFamilyTopBarTitle = compositionLocalOf { "" }

@Composable
private fun StudentPremiumTopBar(
    schoolName: String,
    schoolLogoUrl: String?,
    title: String,
    studentName: String,
    studentImageUrl: String?,
    unread: Int,
    academicYear: String? = null,
    onBack: (() -> Unit)? = null,
    onNotifications: () -> Unit,
    onSwitchAccount: () -> Unit,
) {
    SchoolDbRoleHeader(
        schoolName = schoolName,
        schoolLogoUrl = schoolLogoUrl,
        title = title,
        academicYear = academicYear,
        onBack = onBack,
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Box {
                SchoolDbHeaderAction(
                    onClick = onNotifications,
                    modifier = Modifier.size(44.dp),
                ) {
                    Icon(Lucide.Bell, contentDescription = if (unread > 0) "Announcements, $unread unread" else "Announcements", modifier = Modifier.size(20.dp))
                }
                if (unread > 0) {
                    Surface(
                        modifier = Modifier
                            .align(Alignment.TopEnd)
                            .offset(x = 4.dp, y = (-4).dp),
                        shape = CircleShape,
                        color = FamilyRed,
                        border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.surface),
                    ) {
                        Text(
                            text = if (unread > 99) "99+" else unread.toString(),
                            modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp),
                            color = Color.White,
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Bold,
                            lineHeight = 11.sp,
                        )
                    }
                }
            }
            Surface(
                onClick = onSwitchAccount,
                modifier = Modifier.size(44.dp),
                shape = CircleShape,
                color = Color.Transparent,
                border = BorderStroke(1.5.dp, FamilyIndigo.copy(alpha = 0.35f)),
            ) {
                StudentAvatar(
                    name = studentName,
                    imageUrl = studentImageUrl,
                    size = 44.dp,
                    backgroundColor = FamilyIndigo,
                    contentColor = Color.White,
                )
            }
        }
    }
}

@Composable
private fun StudentPremiumNavigation(
    selected: FamilyTab,
    unread: Int,
    onSelect: (FamilyTab) -> Unit,
) {
    val items = listOf(
        StudentNavItem(FamilyTab.HOME, Lucide.House),
        StudentNavItem(FamilyTab.LEARNING, Lucide.GraduationCap),
        StudentNavItem(FamilyTab.ATTENDANCE, Lucide.CalendarCheck),
        StudentNavItem(FamilyTab.FEES, Icons.Outlined.Payments),
        StudentNavItem(FamilyTab.MORE, Lucide.LayoutGrid),
    )
    val colors = MaterialTheme.colorScheme
    val haptic = LocalHapticFeedback.current
    Surface(
        modifier = Modifier.fillMaxWidth(),
        color = colors.surface,
        shadowElevation = 0.dp,
        tonalElevation = 0.dp,
    ) {
        Column(Modifier.navigationBarsPadding()) {
            HorizontalDivider(thickness = 0.5.dp, color = colors.outlineVariant)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 64.dp)
                    .padding(horizontal = 4.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                items.forEach { item ->
                    val active = item.tab == selected
                    val iconTint = if (active) colors.primary else colors.onSurfaceVariant
                    val labelColor = if (active) colors.primary else colors.onSurfaceVariant
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 52.dp)
                            .selectable(
                                selected = active,
                                role = Role.Tab,
                                onClick = {
                                    if (!active) {
                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    }
                                    onSelect(item.tab)
                                },
                            ),
                        contentAlignment = Alignment.Center,
                    ) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(3.dp),
                        ) {
                            Box(
                                modifier = Modifier
                                    .clip(CircleShape)
                                    .background(if (active) colors.primaryContainer else Color.Transparent)
                                    .padding(horizontal = 14.dp, vertical = 4.dp),
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(
                                    imageVector = if (active) com.schooldb.mobile.ui.SchoolDbNavIcons.filledFor(item.tab.label, item.icon) else item.icon,
                                    contentDescription = null,
                                    modifier = Modifier.size(20.dp),
                                    tint = iconTint,
                                )
                            }
                            Text(
                                text = item.tab.label,
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                                color = labelColor,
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

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FamilyDashboardScreen(
    onSwitchAccount: () -> Unit,
    onSignOut: () -> Unit,
    refreshKey: Int = 0,
    openNotificationId: String? = null,
    openNotificationDestination: String? = null,
    onNotificationOpened: () -> Unit = {},
    viewModel: FamilyViewModel = viewModel(),
) {
    val rawState by viewModel.uiState.collectAsStateWithLifecycle()
    val dashboard = rawState.dashboard
    val student = dashboard?.students?.firstOrNull { it.id == rawState.selectedStudentId }
    var tab by rememberSaveable { mutableStateOf(FamilyTab.HOME) }
    var learningSection by rememberSaveable { mutableStateOf(LearningSection.HOMEWORK) }
    var moreScreen by rememberSaveable { mutableStateOf("MENU") }
    var pendingHomeworkId by rememberSaveable { mutableStateOf<String?>(null) }
    var pendingExamId by rememberSaveable { mutableStateOf<String?>(null) }
    var pendingResultId by rememberSaveable { mutableStateOf<String?>(null) }
    var reportOpenedFromResults by rememberSaveable { mutableStateOf(false) }
    var showSignOutConfirmation by rememberSaveable { mutableStateOf(false) }
    var showProfileSheet by rememberSaveable { mutableStateOf(false) }
    val preferences by AppPreferences.state.collectAsStateWithLifecycle()
    val requestedView = familyWorkspaceView(tab.name, moreScreen, learningSection.name)
    val scopedDetails = familyDetailsForStudent(rawState.selectedStudentId, rawState.detailsStudentId, rawState.details)
    val state = if (rawState.workspaceView == requestedView) {
        if (scopedDetails === rawState.details) rawState
        else rawState.copy(details = null, detailsLoading = rawState.detailsLoading || rawState.selectedStudentId != null)
    } else rawState.copy(details = null, detailsLoading = true, detailsError = null)
    LaunchedEffect(requestedView, dashboard != null) { if (dashboard != null) viewModel.selectWorkspace(requestedView) }

    fun closeMorePage() {
        if (moreScreen == "REPORT_CARD" && reportOpenedFromResults) {
            tab = FamilyTab.LEARNING
            learningSection = LearningSection.RESULTS
        }
        reportOpenedFromResults = false
        moreScreen = "MENU"
    }

    BackHandler(enabled = tab != FamilyTab.HOME) {
        if (tab == FamilyTab.MORE && moreScreen != "MENU") {
            closeMorePage()
        } else {
            tab = FamilyTab.HOME
            moreScreen = "MENU"
        }
    }

    LaunchedEffect(refreshKey) {
        if (refreshKey == 0) {
            withFrameNanos { }
            delay(50)
        }
        if (refreshKey > 0) {
            closeMorePage()
            tab = FamilyTab.HOME
            learningSection = LearningSection.HOMEWORK
            viewModel.refreshForAccountChange()
        } else viewModel.load()
    }
    LaunchedEffect(openNotificationId, openNotificationDestination, dashboard != null) {
        if (!openNotificationId.isNullOrBlank()) {
            reportOpenedFromResults = false
            val destination = openNotificationDestination.orEmpty().substringBefore('|').uppercase()
            when (destination) {
                "ATTENDANCE", "ATTENDANCE_SUMMARY" -> tab = FamilyTab.ATTENDANCE
                "HOMEWORK" -> {
                    pendingHomeworkId = openNotificationDestination?.substringAfter('|', "")?.takeIf(String::isNotBlank)
                    learningSection = LearningSection.HOMEWORK
                    tab = FamilyTab.LEARNING
                }
                "FEES", "PAYMENT" -> {
                    tab = FamilyTab.FEES
                    moreScreen = "MENU"
                }
                "EXAM" -> {
                    pendingExamId = openNotificationDestination?.substringAfter('|', "")?.takeIf(String::isNotBlank)
                    learningSection = LearningSection.EXAMS
                    tab = FamilyTab.LEARNING
                }
                "RESULTS" -> {
                    pendingResultId = openNotificationDestination?.substringAfter('|', "")?.takeIf(String::isNotBlank)
                    learningSection = LearningSection.RESULTS
                    tab = FamilyTab.LEARNING
                }
                "LEAVE_REQUEST" -> {
                    tab = FamilyTab.MORE
                    moreScreen = "LEAVE"
                }
                else -> {
                    tab = FamilyTab.MORE
                    moreScreen = "NOTIFICATIONS"
                }
            }
            if (dashboard != null) {
                if (moreScreen == "NOTIFICATIONS" && !state.notificationsLoading) viewModel.refreshNotifications()
                onNotificationOpened()
            }
        }
    }

    val backDispatcher = LocalOnBackPressedDispatcherOwner.current?.onBackPressedDispatcher
    val isMoreSubpage = tab == FamilyTab.MORE && moreScreen != "MENU"

    val topBarTitle = when (tab) {
        FamilyTab.HOME -> if (dashboard?.role == "STUDENT") "Student Home" else "Parent Home"
        FamilyTab.LEARNING -> learningSection.label
        FamilyTab.ATTENDANCE -> "Attendance"
        FamilyTab.FEES -> "Fees"
        FamilyTab.MORE -> when (moreScreen) {
            "FEES" -> "Fees"
            "EXAMS" -> "Exams"
            "TIMETABLE" -> "Timetable"
            "CALENDAR" -> "School Calendar"
            "REPORT_CARD" -> "Report Card"
            "TRANSPORT" -> "Transport"
            "LIBRARY" -> "My Library"
            "DOCUMENTS" -> "Documents"
            "LEAVE" -> "Leave Requests"
            "LMS" -> "Courses & LMS"
            "NOTIFICATIONS" -> "Announcements"
            "MESSAGES" -> "Messages"
            else -> "More"
        }
    }

    LaunchedEffect(dashboard?.schoolName) {
        val activeSlug = runCatching { com.schooldb.mobile.network.SchoolContext.schoolSlug() }.getOrNull()
        if (!activeSlug.isNullOrBlank()) {
            com.schooldb.mobile.preferences.AppPreferences.rememberSchoolCode(activeSlug, dashboard?.schoolName)
        }
    }

    CompositionLocalProvider(
        LocalFamilyWorkspaceActions provides FamilyWorkspaceActions(viewModel::selectAttendanceAcademicYear, viewModel::selectWorkspaceFilter, viewModel::selectWorkspacePage),
        LocalFamilyTopBarHasBack provides isMoreSubpage,
        LocalFamilyTopBarTitle provides topBarTitle,
    ) {
    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            Column {
                StudentPremiumTopBar(
                    schoolName = dashboard?.schoolName ?: "SchoolDB",
                    schoolLogoUrl = dashboard?.schoolLogoUrl,
                    title = topBarTitle,
                    studentName = student?.fullName ?: dashboard?.userName.orEmpty(),
                    studentImageUrl = student?.imageUrl,
                    unread = state.unreadNotificationCount,
                    academicYear = student?.academicYearName,
                    onBack = if (isMoreSubpage) { { backDispatcher?.onBackPressed() } } else null,
                    onNotifications = {
                        reportOpenedFromResults = false
                        tab = FamilyTab.MORE
                        moreScreen = "NOTIFICATIONS"
                    },
                    onSwitchAccount = onSwitchAccount,
                )
                OfflineDataBanner()
            }
        },
        bottomBar = {
            if (student != null) {
                StudentPremiumNavigation(
                    selected = tab,
                    unread = state.unreadNotificationCount,
                    onSelect = {
                        reportOpenedFromResults = false
                        tab = it
                        moreScreen = "MENU"
                    },
                )
            }
        },
    ) { padding ->
        when {
            state.loading && dashboard == null -> LoadingPage(Modifier.padding(padding))
            state.error != null && dashboard == null -> FamilyError(state.error.orEmpty(), viewModel::refresh, Modifier.padding(padding))
            dashboard != null && student != null -> when (tab) {
                FamilyTab.HOME -> FamilyHomeScreen(
                    dashboard = dashboard,
                    student = student,
                    state = state,
                    onSelectStudent = viewModel::selectStudent,
                    onRefresh = viewModel::refresh,
                    onOpenAttendance = { tab = FamilyTab.ATTENDANCE },
                    onOpenHomework = { homeworkId ->
                        pendingHomeworkId = homeworkId
                        learningSection = LearningSection.HOMEWORK
                        tab = FamilyTab.LEARNING
                    },
                    onOpenFees = {
                        tab = FamilyTab.FEES
                        moreScreen = "MENU"
                    },
                    onOpenResults = {
                        learningSection = LearningSection.RESULTS
                        tab = FamilyTab.LEARNING
                    },
                    onOpenTimetable = {
                        learningSection = LearningSection.TIMETABLE
                        tab = FamilyTab.LEARNING
                    },
                    onOpenCalendar = {
                        tab = FamilyTab.MORE
                        moreScreen = "CALENDAR"
                    },
                    onOpenNotifications = {
                        tab = FamilyTab.MORE
                        moreScreen = "NOTIFICATIONS"
                    },
                    onOpenMessages = {
                        tab = FamilyTab.MORE
                        moreScreen = "MESSAGES"
                    },
                    onOpenProfile = { showProfileSheet = true },
                    modifier = Modifier.padding(padding),
                )
                FamilyTab.LEARNING -> Column(Modifier.fillMaxSize().padding(padding)) {
                    LearningSectionBar(
                        selected = learningSection,
                        pendingHomeworkCount = student.pendingHomeworkCount,
                        onSelect = { section ->
                            reportOpenedFromResults = false
                            learningSection = section
                        },
                    )
                    Box(Modifier.weight(1f).fillMaxWidth()) {
                        when (learningSection) {
                            LearningSection.HOMEWORK -> HomeworkTab(
                                dashboard, student, state, viewModel::selectStudent, viewModel::refreshDetails,
                                Modifier.fillMaxSize(), pendingHomeworkId, { pendingHomeworkId = null },
                                onToggleCompletion = viewModel::toggleHomeworkCompletion,
                                onDismissError = viewModel::clearHomeworkActionError,
                            )
                            LearningSection.RESULTS -> ResultsTab(
                                dashboard,
                                student,
                                state,
                                viewModel::selectStudent,
                                viewModel::refreshDetails,
                                Modifier.fillMaxSize(),
                                requestedResultId = pendingResultId,
                                onResultOpened = { pendingResultId = null },
                                onOpenReport = {
                                    reportOpenedFromResults = true
                                    tab = FamilyTab.MORE
                                    moreScreen = "REPORT_CARD"
                                },
                            )
                            LearningSection.TIMETABLE -> TimetableTab(
                                dashboard,
                                student,
                                state,
                                viewModel::selectStudent,
                                viewModel::refreshDetails,
                                onBack = null,
                                modifier = Modifier.fillMaxSize(),
                            )
                            LearningSection.EXAMS -> AcademicWorkspaceTab(
                                dashboard, student, state, viewModel::selectStudent, viewModel::refreshDetails,
                                onBack = null,
                                modifier = Modifier.fillMaxSize(),
                                report = false,
                                requestedExamId = pendingExamId,
                                onExamOpened = { pendingExamId = null },
                            )
                            LearningSection.COURSES -> LmsTab(
                                dashboard = dashboard,
                                student = student,
                                onSelectStudent = viewModel::selectStudent,
                                onBack = { learningSection = LearningSection.HOMEWORK },
                                modifier = Modifier.fillMaxSize(),
                            )
                        }
                    }
                }
                FamilyTab.ATTENDANCE -> AttendanceTab(
                    dashboard,
                    student,
                    state,
                    viewModel::selectStudent,
                    viewModel::selectAttendanceAcademicYear,
                    viewModel::refreshDetails,
                    Modifier.padding(padding),
                )
                FamilyTab.FEES -> FeesTab(
                    dashboard, student, state, viewModel::selectStudent,
                    viewModel::refreshDetails, viewModel::startPayment,
                    viewModel::verifyPayment, viewModel::clearPayment,
                    Modifier.padding(padding),
                )
                FamilyTab.MORE -> if (moreScreen == "FEES") {
                    FeesTab(
                        dashboard, student, state, viewModel::selectStudent,
                        viewModel::refreshDetails, viewModel::startPayment,
                        viewModel::verifyPayment, viewModel::clearPayment,
                        Modifier.padding(padding),
                        onBack = { moreScreen = "MENU" },
                    )
                } else if (moreScreen == "EXAMS" || moreScreen == "REPORT_CARD") {
                    AcademicWorkspaceTab(
                        dashboard, student, state, viewModel::selectStudent, viewModel::refreshDetails,
                        ::closeMorePage, Modifier.padding(padding), moreScreen == "REPORT_CARD",
                        requestedExamId = pendingExamId, onExamOpened = { pendingExamId = null },
                    )
                } else if (moreScreen == "TIMETABLE") {
                    TimetableTab(
                        dashboard,
                        student,
                        state,
                        viewModel::selectStudent,
                        viewModel::refreshDetails,
                        onBack = { moreScreen = "MENU" },
                        modifier = Modifier.padding(padding),
                    )
                } else if (moreScreen == "LEAVE") {
                    LeaveRequestsTab(
                        dashboard,
                        student,
                        state,
                        viewModel::selectStudent,
                        viewModel::refreshDetails,
                        viewModel::submitLeave,
                        viewModel::cancelLeave,
                        onBack = { moreScreen = "MENU" },
                        modifier = Modifier.padding(padding),
                    )
                } else if (moreScreen == "CALENDAR") {
                    CalendarTab(
                        dashboard,
                        student,
                        state,
                        viewModel::selectStudent,
                        viewModel::refreshDetails,
                        onBack = { moreScreen = "MENU" },
                        modifier = Modifier.padding(padding),
                    )
                } else if (moreScreen == "TRANSPORT") {
                    TransportTab(
                        dashboard,
                        student,
                        state,
                        viewModel::selectStudent,
                        viewModel::refreshDetails,
                        onBack = { moreScreen = "MENU" },
                        modifier = Modifier.padding(padding),
                    )
                } else if (moreScreen == "LIBRARY") {
                    LibraryTab(
                        dashboard,
                        student,
                        state,
                        viewModel::selectStudent,
                        viewModel::refreshDetails,
                        onBack = { moreScreen = "MENU" },
                        modifier = Modifier.padding(padding),
                    )
                } else if (moreScreen == "DOCUMENTS") {
                    DocumentsTab(
                        dashboard,
                        student,
                        state,
                        viewModel::selectStudent,
                        viewModel::refreshDetails,
                        onBack = { moreScreen = "MENU" },
                        modifier = Modifier.padding(padding),
                    )
                } else if (moreScreen == "LMS") {
                    LmsTab(
                        dashboard = dashboard,
                        student = student,
                        onSelectStudent = viewModel::selectStudent,
                        onBack = { moreScreen = "MENU" },
                        modifier = Modifier.padding(padding),
                    )
                } else if (moreScreen == "MESSAGES") {
                    FamilyMessagesScreen(
                        student = student,
                        state = state,
                        onRefresh = viewModel::refreshTeacherMessages,
                        onOpenThread = viewModel::markTeacherThreadRead,
                        onCreateThread = viewModel::createTeacherThread,
                        onReply = viewModel::replyTeacherThread,
                        onOpenAnnouncements = { moreScreen = "NOTIFICATIONS" },
                        onClearNotice = viewModel::clearTeacherMessagesNotice,
                        onBack = { moreScreen = "MENU" },
                        modifier = Modifier.padding(padding),
                    )
                } else if (moreScreen == "NOTIFICATIONS") {
                    NotificationsTab(
                        state = state,
                        onOpen = viewModel::markNotificationRead,
                        onFilter = viewModel::selectNotificationFilter,
                        onPage = viewModel::selectNotificationPage,
                        onRefresh = viewModel::refreshNotifications,
                        onBack = { moreScreen = "MENU" },
                        modifier = Modifier.padding(padding),
                    )
                } else {
                    MoreTab(
                        dashboard,
                        student,
                        state,
                        viewModel::selectStudent,
                        viewModel::refreshDetails,
                        onOpenLms = { moreScreen = "LMS" },
                        onOpenTimetable = { moreScreen = "TIMETABLE" },
                        onOpenExams = { moreScreen = "EXAMS" },
                        onOpenReportCard = {
                            reportOpenedFromResults = false
                            moreScreen = "REPORT_CARD"
                        },
                        onOpenLeave = { moreScreen = "LEAVE" },
                        onOpenCalendar = { moreScreen = "CALENDAR" },
                        onOpenTransport = { moreScreen = "TRANSPORT" },
                        onOpenLibrary = { moreScreen = "LIBRARY" },
                        onOpenDocuments = { moreScreen = "DOCUMENTS" },
                        onOpenNotifications = { moreScreen = "NOTIFICATIONS" },
                        onOpenMessages = { moreScreen = "MESSAGES" },
                        onOpenFees = { tab = FamilyTab.FEES; moreScreen = "MENU" },
                        onOpenProfile = { showProfileSheet = true },
                        onSwitchAccount = onSwitchAccount,
                        onSignOut = { showSignOutConfirmation = true },
                        themeMode = preferences.themeMode,
                        onThemeModeChange = AppPreferences::setThemeMode,
                        secureReentry = preferences.secureReentry,
                        onSecureReentryChange = AppPreferences::setSecureReentry,
                        modifier = Modifier.padding(padding),
                    )
                }
            }
            else -> FamilyError("No active student is linked to this account.", viewModel::refresh, Modifier.padding(padding))
        }
    }

    }
    if (showProfileSheet && dashboard != null && student != null) {
        StudentProfileSheet(
            dashboard = dashboard,
            student = student,
            onDismiss = { showProfileSheet = false },
        )
    }
    if (showSignOutConfirmation) {
        SchoolDbPremiumDialog(
            onDismissRequest = { showSignOutConfirmation = false },
            title = { Text("Sign out of SchoolDB?") },
            text = { Text("You will need to authenticate again to sign back in.") },
            confirmButton = {
                Button(
                    onClick = {
                        showSignOutConfirmation = false
                        onSignOut()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = FamilyRed),
                ) { Text("Sign out") }
            },
            dismissButton = {
                TextButton(onClick = { showSignOutConfirmation = false }) { Text("Cancel") }
            },
        )
    }
}

@Composable
private fun FamilyHome(
    dashboard: FamilyDashboard,
    student: FamilyStudent,
    state: FamilyUiState,
    onSelect: (String) -> Unit,
    onRefresh: () -> Unit,
    onOpenAttendance: () -> Unit,
    onOpenHomework: () -> Unit,
    onOpenResults: () -> Unit,
    onOpenFees: () -> Unit,
    onOpenTimetable: () -> Unit,
    onOpenNotifications: () -> Unit,
    onOpenTransport: () -> Unit,
    onOpenCalendar: () -> Unit,
    modifier: Modifier,
) {
    StudentHome(
        dashboard,
        student,
        state,
        onSelect,
        onRefresh,
        onOpenAttendance,
        onOpenHomework,
        onOpenResults,
        onOpenFees,
        onOpenTimetable,
        onOpenNotifications,
        onOpenTransport,
        onOpenCalendar,
        modifier,
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun StudentHome(
    dashboard: FamilyDashboard,
    student: FamilyStudent,
    state: FamilyUiState,
    onSelect: (String) -> Unit,
    onRefresh: () -> Unit,
    onOpenAttendance: () -> Unit,
    onOpenHomework: () -> Unit,
    onOpenResults: () -> Unit,
    onOpenFees: () -> Unit,
    onOpenTimetable: () -> Unit,
    onOpenNotifications: () -> Unit,
    onOpenTransport: () -> Unit,
    onOpenCalendar: () -> Unit,
    modifier: Modifier,
) {
    val today = LocalDate.now(java.time.ZoneId.of("Asia/Kolkata"))
    val upcomingEvents = state.details?.calendarEvents
        ?.filter { it.endDate.take(10) >= today.toString() }
        ?.sortedBy { it.startDate }
        ?.take(3)
        .orEmpty()
    val todayClasses = state.details?.timetable
        ?.filter { it.day.equals(today.dayOfWeek.name, ignoreCase = true) }
        ?.sortedBy { it.displayOrder }
        .orEmpty()
    val isParent = dashboard.role == "PARENT"
    val firstName = (if (isParent) dashboard.userName else student.fullName).trim().substringBefore(' ').ifBlank { if (isParent) "Parent" else "Student" }

    PullToRefreshBox(
        isRefreshing = state.loading && state.dashboard != null,
        onRefresh = onRefresh,
        modifier = modifier.fillMaxSize().background(MaterialTheme.colorScheme.background),
    ) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(bottom = 32.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        if (dashboard.students.size > 1) {
            item {
                LazyRow(
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    items(dashboard.students, key = { it.id }) { item ->
                        StudentChip(item, item.id == student.id) { onSelect(item.id) }
                    }
                }
            }
        }
        item {
            Surface(
                modifier = Modifier.fillMaxWidth().padding(start = 16.dp, end = 16.dp, top = if (dashboard.students.size > 1) 0.dp else 12.dp),
                shape = RoundedCornerShape(20.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    StudentAvatar(
                        name = student.fullName,
                        imageUrl = student.imageUrl,
                        size = 52.dp,
                        backgroundColor = FamilyIndigo,
                        contentColor = Color.White,
                    )
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Text(
                                "Hello, $firstName · ${today.format(DateTimeFormatter.ofPattern("EEE, d MMM", Locale.ENGLISH))}",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.primary,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f, fill = false),
                            )
                            Surface(
                                shape = CircleShape,
                                color = MaterialTheme.colorScheme.primaryContainer,
                                contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                            ) {
                                Text(
                                    if (isParent) "Parent" else "Student",
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                )
                            }
                        }
                        Text(student.fullName, color = MaterialTheme.colorScheme.onSurface, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(
                            listOfNotNull(student.className?.let { "Class $it" }, student.sectionName?.let { "Sec $it" }, student.rollNo?.let { "Roll $it" }, student.admissionNo.takeIf(String::isNotBlank)?.let { "Adm $it" }).joinToString(" · ").ifBlank { "Enrollment details unavailable" },
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            style = MaterialTheme.typography.bodySmall,
                        )
                    }
                }
            }
        }
        item {
            StudentQuickActions(
                onAttendance = onOpenAttendance,
                onHomework = onOpenHomework,
                onResults = onOpenResults,
                onFees = onOpenFees,
                onTimetable = onOpenTimetable,
                onNotifications = onOpenNotifications,
                isParent = isParent,
            )
        }
        item {
            FamilyTodayPanel(student, state, today, isParent, onOpen = { destination ->
                when (destination) {
                    FamilyTimelineDestination.TIMETABLE -> onOpenTimetable()
                    FamilyTimelineDestination.ATTENDANCE -> onOpenAttendance()
                    FamilyTimelineDestination.HOMEWORK -> onOpenHomework()
                    FamilyTimelineDestination.NOTICES -> onOpenNotifications()
                    FamilyTimelineDestination.FEES -> onOpenFees()
                    FamilyTimelineDestination.RESULTS -> onOpenResults()
                    FamilyTimelineDestination.TRANSPORT -> onOpenTransport()
                    FamilyTimelineDestination.CALENDAR -> onOpenCalendar()
                }
            }, onRefresh = onRefresh)
        }
        state.notifications.firstOrNull { !it.read }?.let { notice ->
            item {
                WorkspacePanel(
                    onClick = onOpenNotifications,
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp),
                    shape = MaterialTheme.shapes.large,
                    colors = CardDefaults.cardColors(containerColor = FamilyAmber.copy(alpha = .10f)),
                    border = BorderStroke(1.dp, FamilyAmber.copy(alpha = .24f)),
                ) {
                    Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(Lucide.Bell, contentDescription = null, tint = FamilyAmber)
                        Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                            Text("IMPORTANT UPDATE", color = FamilyAmber, fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = .8.sp)
                            Text(notice.title, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(notice.body, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 11.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
                        }
                        Icon(Icons.AutoMirrored.Filled.ArrowForward, contentDescription = "Open notifications", modifier = Modifier.size(18.dp))
                    }
                }
            }
        }

        item {
            Column {
                StudentSectionHeading("At a glance", "A quick view of your progress")
                StudentMetrics(student)
            }
        }
        item { StudentSectionHeading("Today’s classes", "Your timetable for ${today.dayOfWeek.name.lowercase().replaceFirstChar(Char::uppercase)}") }
        if (state.details != null && todayClasses.isEmpty()) {
            item { StudentEmptyState(Icons.Outlined.Schedule, "No classes today", "Enjoy the open space in your schedule.") }
        } else {
            items(todayClasses.take(4), key = { it.id }) { StudentTimetableCard(it) }
        if (todayClasses.size > 4) {
                item {
                    TextButton(onClick = onOpenTimetable, modifier = Modifier.padding(horizontal = 12.dp)) {
                        Text("View all ${todayClasses.size} classes")
                        Icon(Icons.AutoMirrored.Filled.ArrowForward, contentDescription = null, modifier = Modifier.padding(start = 5.dp).size(16.dp))
                    }
                }
            }
        }
        state.details?.results?.firstOrNull()?.let { latest ->
            item { StudentSectionHeading("Latest result", if (isParent) "Your child’s most recently published performance" else "Your most recently published performance") }
            item { ResultCard(latest, student.fullName, dashboard.schoolName, student) }
        }
        state.details?.fees?.installments?.filter { it.outstanding > 0 }?.minByOrNull { it.dueDate }?.let { due ->
            item { StudentSectionHeading("Next fee due", "Stay ahead of upcoming payments") }
            item { InstallmentCard(due) }
        }
        item { StudentSectionHeading("Coming up", "School events and deadlines") }
        if (state.details != null && upcomingEvents.isEmpty()) {
            item { StudentEmptyState(Icons.Outlined.CalendarMonth, "A clear calendar", "Nothing coming up right now.") }
        } else {
            items(upcomingEvents, key = { it.id }) { CalendarEventCard(it) }
        }
        item { SectionHeader("Recent homework", onRefresh) }
        if (student.recentHomework.isEmpty()) item { StudentEmptyState(Icons.AutoMirrored.Outlined.Assignment, "No recent homework", "Open Homework to review assignments.") }
        else items(student.recentHomework, key = { it.id }) { HomeworkSummaryCard(it) }
    }
    }
}

@Composable
private fun StudentQuickActions(
    onAttendance: () -> Unit,
    onHomework: () -> Unit,
    onResults: () -> Unit,
    onFees: () -> Unit,
    onTimetable: () -> Unit,
    onNotifications: () -> Unit,
    isParent: Boolean,
) {
    val learning = listOf(
        Triple("Homework", Lucide.ClipboardCheck, onHomework),
        Triple("Timetable", Icons.Outlined.Schedule, onTimetable),
        Triple("Attendance", Lucide.CalendarCheck, onAttendance),
        Triple("Results", Lucide.GraduationCap, onResults),
        Triple("Notifications", Lucide.Bell, onNotifications),
        Triple("Fees", Icons.Outlined.Payments, onFees),
    )
    val actions = if (isParent) listOf(learning[2], learning[5], learning[0], learning[3], learning[1], learning[4]) else learning
    Column {
        StudentSectionHeading("Quick actions", "Everything important, one tap away")
        Column(Modifier.padding(horizontal = 20.dp, vertical = 10.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            actions.chunked(2).forEach { row ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    row.forEach { action ->
                        Surface(onClick = action.third, modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(14.dp), color = MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)) {
                            Row(Modifier.padding(horizontal = 12.dp, vertical = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                                Icon(action.second, contentDescription = null, tint = FamilyIndigo, modifier = Modifier.size(21.dp))
                                Text(action.first, Modifier.padding(start = 8.dp), fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun StudentHero(student: FamilyStudent) {
    Surface(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp),
        shape = MaterialTheme.shapes.large,
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Column(Modifier.fillMaxWidth().padding(12.dp)) {
            Text("STUDENT PROFILE", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(6.dp))
            Text(student.fullName, color = MaterialTheme.colorScheme.onSurface, fontWeight = FontWeight.Bold, fontSize = 21.sp, lineHeight = 25.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Text(
                listOfNotNull(student.className?.let { "Class $it" }, student.sectionName?.let { "Section $it" }, student.rollNo?.let { "Roll $it" }).joinToString("  ·  ").ifBlank { "Enrollment details unavailable" },
                Modifier.padding(top = 6.dp), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp,
            )
            if (student.admissionNo.isNotBlank()) {
                Text(
                    "Admission no. ${student.admissionNo}",
                    Modifier.padding(top = 6.dp),
                    color = MaterialTheme.colorScheme.onSurface, fontSize = 12.sp, fontWeight = FontWeight.SemiBold,
                )
            }
        }
    }
}

@Composable
private fun StudentSectionHeading(title: String, subtitle: String) =
    WorkspaceHeading(title, subtitle, Modifier.padding(horizontal = 16.dp), divider = true)

@Composable
private fun StudentMetrics(student: FamilyStudent) {
    Column(Modifier.padding(start = 20.dp, end = 20.dp, top = 12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            StudentMetricCard("Attendance", student.attendancePercentage?.let { "${number(it)}%" } ?: "—", "${student.attendanceAttended} of ${student.attendanceTotal} sessions", Icons.Outlined.CalendarMonth, FamilyIndigo, Modifier.weight(1f))
            StudentMetricCard("Homework", student.pendingHomeworkCount.toString(), "active assignments", Icons.AutoMirrored.Outlined.Assignment, FamilyIndigo, Modifier.weight(1f))
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            StudentMetricCard("Results", student.completedResultCount.toString(), "completed exams", Icons.Default.EmojiEvents, FamilyIndigo, Modifier.weight(1f))
            StudentMetricCard("Fees due", currency(student.outstandingFee), if (student.outstandingFee > 0) "outstanding" else "nothing pending", Icons.Outlined.Payments, FamilyIndigo, Modifier.weight(1f))
        }
    }
}

@Composable
private fun StudentMetricCard(label: String, value: String, detail: String, icon: ImageVector, accent: Color, modifier: Modifier) =
    WorkspaceMetric(label, value, modifier, description = detail, icon = icon, accent = accent)

@Composable
private fun StudentEmptyState(icon: ImageVector, title: String, detail: String) {
    WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp)) {
        Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(44.dp).background(FamilyIndigo.copy(alpha = .10f), RoundedCornerShape(12.dp)), contentAlignment = Alignment.Center) {
                Icon(icon, contentDescription = null, tint = FamilyIndigo, modifier = Modifier.size(21.dp))
            }
            Column(Modifier.padding(start = 14.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(title, color = MaterialTheme.colorScheme.onSurface, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                Text(detail, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodySmall)
            }
        }
    }
}

@Composable
private fun AttendanceTab(
    dashboard: FamilyDashboard, student: FamilyStudent, state: FamilyUiState,
    onSelect: (String) -> Unit, onAcademicYearSelect: (String) -> Unit, onRefresh: () -> Unit, modifier: Modifier,
) {
    val actions = LocalFamilyWorkspaceActions.current
    DetailList(modifier, dashboard, student, "Attendance", state, onSelect, onRefresh) { loaded ->
        val year = loaded.attendanceAcademicYears.firstOrNull { it.id == loaded.selectedAttendanceAcademicYearId }
        val month = loaded.workspace?.month?.let { runCatching { YearMonth.parse(it) }.getOrNull() } ?: defaultAttendanceMonth(year)
        val attendance = loaded.attendance
        if (attendance == null) item { EmptyMessage("Attendance becomes available after enrollment.") }
        else {
            item {
                Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    val pctLabel = if (attendance.total > 0) "${number(attendance.percentage)}%" else "—"
                    val pctAccent = when {
                        attendance.total == 0 -> MaterialTheme.colorScheme.onSurfaceVariant
                        attendance.percentage < 75.0 -> FamilyRed
                        else -> FamilyGreen
                    }
                    StudentMetricCard(
                        "Year attendance",
                        pctLabel,
                        if (attendance.total > 0) "${attendance.total} sessions recorded" else "No sessions yet",
                        Icons.Outlined.CalendarMonth,
                        pctAccent,
                        Modifier.weight(1f),
                    )
                    StudentMetricCard(
                        "Attended",
                        if (attendance.total > 0) (attendance.present + attendance.late).toString() else "—",
                        if (attendance.total > 0) "${attendance.absent} absent · ${attendance.leave} leave" else "Awaiting records",
                        Icons.Default.CheckCircle,
                        if (attendance.total > 0) FamilyGreen else MaterialTheme.colorScheme.onSurfaceVariant,
                        Modifier.weight(1f),
                    )
                }
            }
            item {
                AttendanceMonthCalendar(
                    month, academicYearMonths(year), attendance.records, student.id + ":" + year?.id,
                    loadingMonth = state.requestedAttendanceMonth?.takeIf { state.detailsLoading }?.let(YearMonth::parse),
                    monthError = state.detailsError?.takeIf { state.requestedAttendanceMonth != null },
                    onRetry = onRefresh,
                ) { actions.filter("month", it.toString()) }
            }
        }
    }
}

@Composable
private fun HomeworkTab(
    dashboard: FamilyDashboard, student: FamilyStudent, state: FamilyUiState,
    onSelect: (String) -> Unit, onRefresh: () -> Unit, modifier: Modifier,
    requestedHomeworkId: String?, onHomeworkOpened: () -> Unit,
    onToggleCompletion: (String, Boolean) -> Unit = { _, _ -> },
    onDismissError: () -> Unit = {},
) {
    val actions = LocalFamilyWorkspaceActions.current
    var homeworkId by rememberSaveable(student.id) { mutableStateOf<String?>(null) }
    LaunchedEffect(requestedHomeworkId, state.workspaceView) {
        if (requestedHomeworkId != null && state.workspaceView == "HOMEWORK") {
            homeworkId = requestedHomeworkId
            actions.filter("homework", requestedHomeworkId)
            onHomeworkOpened()
        }
    }
    val closeAssignment: () -> Unit = {
        homeworkId = null
        actions.filter("homework", "")
    }
    BackHandler(enabled = homeworkId != null, onBack = closeAssignment)
    DetailList(
        modifier, dashboard, student, if (homeworkId == null) "Homework" else "Assignment",
        state, onSelect, onRefresh, onBack = closeAssignment.takeIf { homeworkId != null },
        showWorkspaceControls = homeworkId == null,
    ) { details ->
        state.homeworkActionError?.let { message ->
            item(key = "homework-action-error") {
                Surface(
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp),
                    shape = RoundedCornerShape(14.dp),
                    color = com.schooldb.mobile.ui.theme.LocalSemanticColors.current.danger.container,
                    border = BorderStroke(0.75.dp, com.schooldb.mobile.ui.theme.LocalSemanticColors.current.danger.border),
                ) {
                    Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text(message, Modifier.weight(1f), style = MaterialTheme.typography.bodySmall, color = com.schooldb.mobile.ui.theme.LocalSemanticColors.current.danger.onContainer)
                        TextButton(onClick = onDismissError) { Text("Dismiss") }
                    }
                }
            }
        }
        if (homeworkId != null) {
            val assignment = details.homework.firstOrNull { it.id == homeworkId }
            if (assignment == null) item { EmptyMessage("This assignment is unavailable for the selected student and year.") }
            else item(key = assignment.id) {
                val today = LocalDate.now(java.time.ZoneId.of("Asia/Kolkata"))
                val days = assignment.dueDate?.let(::calendarDate)?.let { ChronoUnit.DAYS.between(today, it) }
                StudentHomeworkCard(
                    item = assignment,
                    daysUntilDue = days,
                    studentId = student.id,
                    updating = assignment.id in state.homeworkUpdatingIds,
                    onToggleCompletion = { completed -> onToggleCompletion(assignment.id, completed) },
                )
            }
        } else if (details.homework.isEmpty()) {
            item { StudentEmptyState(Icons.AutoMirrored.Outlined.Assignment, "Nothing in this view", "Try another homework filter.") }
        } else {
            val today = LocalDate.now(java.time.ZoneId.of("Asia/Kolkata"))
            val assignments = details.homework.map { assignment ->
                val due = assignment.dueDate?.let(::calendarDate)
                assignment to due?.let { ChronoUnit.DAYS.between(today, it) }
            }
            val sections = listOf(
                "Overdue" to assignments.filter { (a, days) -> a.completed != true && days != null && days < 0 }.sortedByDescending { it.second },
                "Due today" to assignments.filter { (a, days) -> a.completed != true && days == 0L },
                "Upcoming" to assignments.filter { (a, days) -> a.completed != true && days != null && days > 0 }.sortedBy { it.second },
                "No due date" to assignments.filter { (a, days) -> a.completed != true && days == null },
                "Completed" to assignments.filter { (a, _) -> a.completed == true },
            )
            for ((title, section) in sections) {
                if (section.isEmpty()) continue
                item(key = "homework-section-$title") { Subheading(title) }
                items(section, key = { (assignment, _) -> assignment.id }) { (assignment, days) ->
                    StudentHomeworkCard(
                        item = assignment,
                        daysUntilDue = days,
                        studentId = student.id,
                        updating = assignment.id in state.homeworkUpdatingIds,
                        onToggleCompletion = { completed -> onToggleCompletion(assignment.id, completed) },
                    )
                }
            }
        }
    }
}

@Composable
private fun StudentHomeworkSummary(homework: List<FamilyHomeworkDetails>) {
    val today = LocalDate.now(java.time.ZoneId.of("Asia/Kolkata"))
    val dueSoon = homework.count { item ->
        calendarDate(item.dueDate.orEmpty())?.let { due ->
            !due.isBefore(today) && due.isBefore(today.plusDays(8))
        } == true
    }
    WorkspacePanel(
        Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 8.dp),
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(containerColor = FamilyIndigo.copy(alpha = .08f)),
    ) {
        Row(Modifier.fillMaxWidth().padding(17.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(42.dp).background(FamilyIndigo.copy(alpha = .12f), RoundedCornerShape(13.dp)), contentAlignment = Alignment.Center) {
                Icon(Icons.AutoMirrored.Outlined.Assignment, contentDescription = null, tint = FamilyIndigo, modifier = Modifier.size(22.dp))
            }
            Column(Modifier.weight(1f).padding(start = 13.dp)) {
                Text("${homework.size} ${if (homework.size == 1) "assignment" else "assignments"}", color = MaterialTheme.colorScheme.onSurface, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                Text("From your teachers", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp)
            }
            if (dueSoon > 0) {
                Text("$dueSoon due soon", color = FamilyIndigo, fontWeight = FontWeight.SemiBold, fontSize = 11.sp)
            }
        }
    }
}

@Composable
private fun StudentHomeworkCard(
    item: FamilyHomeworkDetails,
    daysUntilDue: Long?,
    studentId: String,
    updating: Boolean = false,
    onToggleCompletion: (Boolean) -> Unit = {},
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var openingAttachment by remember(item.id) { mutableStateOf(false) }
    var expanded by rememberSaveable(item.id) { mutableStateOf(false) }
    val isDone = item.completed == true
    val status = when {
        isDone -> "Completed"
        daysUntilDue == null -> "No due date"
        daysUntilDue < 0 -> "Overdue"
        daysUntilDue == 0L -> "Due today"
        daysUntilDue == 1L -> "Due tomorrow"
        daysUntilDue <= 7 -> "Due in $daysUntilDue days"
        else -> "Upcoming"
    }
    val statusColor = when {
        isDone -> FamilyGreen
        daysUntilDue == null -> MaterialTheme.colorScheme.onSurfaceVariant
        daysUntilDue < 0 -> FamilyRed
        daysUntilDue <= 1 -> FamilyAmber
        else -> FamilyIndigo
    }

    WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp)) {
        Column(Modifier.fillMaxWidth().padding(18.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text(
                    item.subjectName.uppercase(),
                    Modifier.weight(1f, fill = false).background(FamilyIndigo.copy(alpha = .09f), RoundedCornerShape(8.dp)).padding(horizontal = 9.dp, vertical = 5.dp),
                    color = FamilyIndigo, fontWeight = FontWeight.Bold, fontSize = 10.sp, letterSpacing = .5.sp,
                    maxLines = 1, overflow = TextOverflow.Ellipsis,
                )
                Spacer(Modifier.width(8.dp))
                Text(
                    status,
                    Modifier.background(statusColor.copy(alpha = .1f), RoundedCornerShape(8.dp)).padding(horizontal = 9.dp, vertical = 5.dp),
                    color = statusColor, fontWeight = FontWeight.SemiBold, fontSize = 10.sp,
                )
            }
            Text(item.title, Modifier.padding(top = 15.dp), color = MaterialTheme.colorScheme.onSurface, fontWeight = FontWeight.Bold, fontSize = 17.sp, lineHeight = 22.sp)
            item.description?.let {
                Text(it, Modifier.padding(top = 7.dp), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp, lineHeight = 19.sp, maxLines = if (expanded) Int.MAX_VALUE else 4, overflow = TextOverflow.Ellipsis)
                TextButton(onClick = { expanded = !expanded }) { Text(if (expanded) "Show less" else "Read full instructions") }
            }
            item.attachmentName?.let { name ->
                TextButton(
                    enabled = !openingAttachment,
                    onClick = {
                        openingAttachment = true
                        scope.launch {
                            try {
                                openFamilyFile(context, item.id, name) {
                                    FamilyRepository().downloadHomeworkAttachment(studentId, item.id)
                                }?.let { Toast.makeText(context, it, Toast.LENGTH_LONG).show() }
                            } finally {
                                openingAttachment = false
                            }
                        }
                    },
                ) { Text(if (openingAttachment) "Opening attachment…" else "Open attachment · $name") }
            }
            HorizontalDivider(Modifier.padding(top = 16.dp, bottom = 12.dp), color = MaterialTheme.colorScheme.outlineVariant)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                FlowRow(
                    modifier = Modifier.weight(1f).padding(end = 8.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Text("Assigned ${date(item.assignedDate)}", color = MaterialTheme.colorScheme.onSurfaceVariant,
                        style = MaterialTheme.typography.labelMedium)
                    item.dueDate?.let {
                        Text("Due ${date(it)}", color = if (!isDone && daysUntilDue != null && daysUntilDue < 0) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface,
                            fontWeight = FontWeight.SemiBold,
                            style = MaterialTheme.typography.labelMedium)
                    }
                }
                Surface(
                    onClick = { if (!updating) onToggleCompletion(!isDone) },
                    enabled = !updating,
                    shape = RoundedCornerShape(10.dp),
                    color = if (isDone) FamilyGreen.copy(alpha = 0.14f) else MaterialTheme.colorScheme.surfaceContainerLow,
                    border = BorderStroke(0.75.dp, if (isDone) FamilyGreen.copy(alpha = 0.4f) else MaterialTheme.colorScheme.outlineVariant),
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp),
                    ) {
                        if (updating) {
                            CircularProgressIndicator(Modifier.size(14.dp), strokeWidth = 2.dp)
                        } else if (isDone) {
                            Icon(Icons.Default.CheckCircle, contentDescription = null, tint = FamilyGreen, modifier = Modifier.size(15.dp))
                        }
                        Text(
                            text = if (isDone) "Done" else "Mark done",
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = if (isDone) FamilyGreen else MaterialTheme.colorScheme.onSurface,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun ResultsTab(
    dashboard: FamilyDashboard, student: FamilyStudent, state: FamilyUiState,
    onSelect: (String) -> Unit, onRefresh: () -> Unit, modifier: Modifier, onOpenReport: (() -> Unit)?,
    requestedResultId: String?, onResultOpened: () -> Unit,
) {
    var resultId by rememberSaveable(student.id) { mutableStateOf<String?>(null) }
    LaunchedEffect(requestedResultId) {
        if (requestedResultId != null) {
            resultId = requestedResultId
            onResultOpened()
        }
    }
    BackHandler(enabled = resultId != null) { resultId = null }
    androidx.compose.runtime.key(resultId) {
        DetailList(
            modifier, dashboard, student, if (resultId == null) "Results" else "Exam result",
            state, onSelect, onRefresh,
            onBack = if (resultId != null) { { resultId = null } } else null,
            showWorkspaceControls = resultId == null,
        ) { details ->
            if (resultId != null) {
                val result = details.results.firstOrNull { it.id == resultId }
                if (result == null) item { EmptyMessage("This result is no longer available.") }
                else item { ResultCard(result, student.fullName, dashboard.schoolName, student) }
            } else {
                if (onOpenReport != null) item {
                    WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp)) {
                        StudentMoreGroupRow(
                            icon = Icons.Outlined.Description,
                            title = "Year report card",
                            subtitle = "Annual performance and PDF summary",
                            accent = FamilyGreen,
                            onClick = onOpenReport,
                        )
                    }
                }
                if (details.results.isEmpty()) {
                    item { StudentEmptyState(Icons.Default.EmojiEvents, "Results are on the way", "Completed examination results will appear here.") }
                } else {
                    if (details.results.size > 1) item { StudentResultsSummary(details.results) }
                    item {
                        Column(
                            modifier = Modifier.padding(horizontal = 16.dp, vertical = 6.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            WorkspaceHeading("Exam results", "Tap any exam for subject-wise marks")
                            WorkspaceCard(Modifier.fillMaxWidth()) {
                                Column {
                                    details.results.forEachIndexed { index, result ->
                                        if (index > 0) {
                                            HorizontalDivider(
                                                Modifier.padding(horizontal = 14.dp),
                                                color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f),
                                            )
                                        }
                                        val grades = result.subjects.mapNotNull { it.grade?.takeIf(String::isNotBlank) }.distinct()
                                        val summary = when {
                                            result.maximum > 0 -> "${number(result.obtained)} / ${number(result.maximum)} marks"
                                            grades.isNotEmpty() -> "Grades · ${grades.joinToString(", ")}"
                                            else -> "Subject results"
                                        }
                                        val accent = statusColor(result.status)
                                        val statusLabel = result.status.takeIf(String::isNotBlank)?.let(::familyReadable)
                                        val badgeText = listOfNotNull(
                                            if (result.maximum > 0) "${number(result.percentage)}%" else null,
                                            statusLabel,
                                        ).joinToString(" · ").takeIf(String::isNotBlank)
                                        StudentMoreGroupRow(
                                            icon = Icons.Default.EmojiEvents,
                                            title = result.name,
                                            subtitle = summary,
                                            accent = accent,
                                            badge = badgeText,
                                            badgeError = result.status == "FAIL",
                                            titleColor = MaterialTheme.colorScheme.onSurface,
                                            onClick = { resultId = result.id },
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
}

@Composable
private fun AcademicWorkspaceTab(
    dashboard: FamilyDashboard, student: FamilyStudent, state: FamilyUiState,
    onSelect: (String) -> Unit, onRefresh: () -> Unit, onBack: (() -> Unit)?, modifier: Modifier, report: Boolean,
    requestedExamId: String?, onExamOpened: () -> Unit,
) {
    val actions = LocalFamilyWorkspaceActions.current
    var examId by rememberSaveable(student.id, report) { mutableStateOf<String?>(null) }
    LaunchedEffect(requestedExamId, state.workspaceView) {
        if (!report && requestedExamId != null && state.workspaceView == "EXAMS") {
            examId = requestedExamId
            actions.filter("exam", requestedExamId)
            onExamOpened()
        }
    }
    val closePage: (() -> Unit)? = when {
        examId != null -> { { examId = null } }
        else -> onBack
    }
    BackHandler(enabled = !report && examId != null) { examId = null }
    androidx.compose.runtime.key(examId) {
        DetailList(
            modifier, dashboard, student,
            if (report) "Report card" else if (examId == null) "Exams" else "Exam timetable",
            state, onSelect, onRefresh, closePage, showWorkspaceControls = examId == null,
        ) { details ->
            val workspace = details.workspace
            if (report) {
                val performance = details.yearlyPerformance
                if (performance == null) item { StudentEmptyState(Icons.Outlined.Description, "No annual report yet", "Your annual report card will appear here once published.") }
                else {
                    item { YearlyPerformanceCard(performance, student.fullName, dashboard.schoolName, student.admissionNo) }
                    if (performance.subjects.isNotEmpty()) {
                        val examNames = performance.exams.associate { it.id to it.name }
                        item { Subheading("Subject results") }
                        items(performance.subjects, key = { "report-${student.id}-${performance.academicYearId}-${it.id}" }) { subject ->
                            AnnualSubjectCard(subject, examNames)
                        }
                    }
                }
            } else if (workspace?.view == "EXAMS" && examId == null) {
                val exams = workspace.examOptions
                if (exams.isEmpty()) item { StudentEmptyState(Icons.Outlined.CalendarMonth, "No published exams", "Published exams for this academic year will appear here.") }
                items(exams, key = { it.id }) { exam ->
                    val badgeTint = when (exam.status?.uppercase()) {
                        "COMPLETED", "RESULTS_PUBLISHED", "PUBLISHED" -> FamilyGreen
                        "SCHEDULED", "UPCOMING" -> FamilyIndigo
                        else -> FamilyAmber
                    }
                    WorkspaceCard(
                        Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 5.dp)
                            .clickable {
                                examId = exam.id
                                actions.filter("exam", exam.id)
                            },
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            Surface(shape = RoundedCornerShape(11.dp), color = badgeTint.copy(alpha = 0.11f)) {
                                Box(Modifier.size(40.dp), contentAlignment = Alignment.Center) {
                                    Icon(Icons.Outlined.CalendarMonth, contentDescription = null, tint = badgeTint, modifier = Modifier.size(20.dp))
                                }
                            }
                            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text(exam.name, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, maxLines = 2, overflow = TextOverflow.Ellipsis)
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    exam.status?.takeIf(String::isNotBlank)?.let {
                                        Surface(shape = CircleShape, color = badgeTint.copy(alpha = 0.12f)) {
                                            Text(
                                                text = familyReadable(it),
                                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                                                style = MaterialTheme.typography.labelSmall,
                                                fontWeight = FontWeight.Bold,
                                                color = badgeTint,
                                            )
                                        }
                                    }
                                    exam.firstExamDate?.let {
                                        Text("First paper · ${date(it)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    }
                                }
                            }
                            Icon(com.schooldb.mobile.ui.SchoolDbNavIcons.ChevronRight, contentDescription = null, modifier = Modifier.size(16.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.7f))
                        }
                    }
                }
            } else if (workspace?.view == "EXAMS" && workspace.selectedExamId == examId) {
                workspace.examOptions.firstOrNull { it.id == examId }?.let { exam ->
                    item { Subheading(exam.name) }
                }
                if (details.examSchedules.isEmpty()) item { StudentEmptyState(Icons.Outlined.CalendarMonth, "No schedule published", "Exam paper timings will appear here once published.") }
                items(details.examSchedules, key = { it.id }) { exam ->
                    WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 5.dp)) {
                        Row(Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            Surface(shape = RoundedCornerShape(11.dp), color = FamilyIndigo.copy(alpha = 0.11f)) {
                                Box(Modifier.size(42.dp), contentAlignment = Alignment.Center) {
                                    Icon(Icons.Outlined.CalendarMonth, contentDescription = null, tint = FamilyIndigo, modifier = Modifier.size(20.dp))
                                }
                            }
                            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text(exam.subjectName, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                Text(date(exam.date) + " · " + (exam.startTime ?: "Time pending") + (exam.endTime?.let { " – $it" } ?: ""), color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodySmall)
                                Text(if (exam.assessmentType == "GRADE") "Grade assessment" else "${number(exam.maxMarks)} marks", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            StatusText(exam.status)
                        }
                    }
                }
            } else if (workspace?.view == "EXAMS") {
                item { StudentEmptyState(Icons.Outlined.CalendarMonth, "Exam unavailable", "Go back to choose another exam.") }
            }
        }
    }
}

@Composable
private fun YearlyPerformanceCard(
    item: FamilyYearlyPerformance,
    studentName: String,
    schoolName: String = "SchoolDB",
    admissionNo: String? = null,
) {
    val documentBrand = LocalSchoolDocumentPrimary.current.toArgb()
    val context = LocalContext.current
    val saveReport = rememberLauncherForActivityResult(
        ActivityResultContracts.CreateDocument("application/pdf"),
    ) { uri ->
        if (uri != null) {
            val saved = writeYearlyPerformancePdf(context, uri, schoolName, studentName, admissionNo, item, documentBrand)
            Toast.makeText(context, if (saved) "Year report saved" else "Could not save year report", Toast.LENGTH_SHORT).show()
        }
    }
    WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp)) {
        Column(Modifier.fillMaxWidth().padding(18.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    Modifier.size(48.dp).background(FamilyIndigo, RoundedCornerShape(15.dp)),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(item.grade, color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 16.sp)
                }
                Column(Modifier.weight(1f).padding(start = 13.dp)) {
                    Text("Yearly academic performance", fontWeight = FontWeight.Bold, fontSize = 17.sp)
                    Text("${item.academicYearName} · ${item.className} ${item.sectionName}", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 11.sp)
                }
                if (item.status.isNotBlank()) WorkspaceBadge(familyReadable(item.status), isError = item.status == "FAIL")
            }
            Row(
                Modifier.fillMaxWidth().padding(top = 16.dp).height(IntrinsicSize.Max),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                StudentMetricCard(
                    annualCalculationLabel(item.calculationMethod),
                    item.percentage?.let { "${number(it)}%" } ?: "—",
                    "${number(item.obtained)} / ${number(item.maximum)} marks",
                    Icons.Default.EmojiEvents,
                    FamilyIndigo,
                    Modifier.weight(1f).fillMaxHeight(),
                )
                WorkspaceMetric(
                    "Attendance",
                    item.attendancePercentage?.let { "${number(it)}%" } ?: "—",
                    Modifier.weight(1f).fillMaxHeight(),
                    description = "Annual attendance",
                    icon = Icons.Outlined.CalendarMonth,
                    accent = FamilyGreen,
                )
            }
            Text(
                "${item.passedSubjects} subjects passed · ${item.failedSubjects} failed",
                Modifier.padding(top = 12.dp), color = MaterialTheme.colorScheme.onSurfaceVariant,
                style = MaterialTheme.typography.bodySmall,
            )
            if (item.observation.isNotBlank()) {
                Text(
                    item.observation,
                    Modifier.fillMaxWidth().padding(top = 12.dp).background(FamilyAmber.copy(alpha = .09f), RoundedCornerShape(12.dp)).padding(13.dp),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    fontSize = 12.sp,
                    lineHeight = 18.sp,
                )
            }
            OutlinedButton(
                onClick = { saveReport.launch("${studentName.replace(' ', '-')}-${item.academicYearName}-year-report.pdf") },
                modifier = Modifier.fillMaxWidth().padding(top = 14.dp).heightIn(min = 46.dp),
                shape = RoundedCornerShape(12.dp),
            ) {
                Icon(Icons.Default.Download, contentDescription = null, modifier = Modifier.size(17.dp))
                Spacer(Modifier.width(8.dp))
                Text("Save report PDF", fontWeight = FontWeight.SemiBold)
            }
        }
    }
}

@Composable
private fun AnnualSubjectCard(subject: FamilyYearlySubject, examNames: Map<String, String>) {
    var expanded by rememberSaveable { mutableStateOf(false) }
    val colors = MaterialTheme.colorScheme
    val canExpand = subject.results.isNotEmpty()
    val summaryAction = if (canExpand) {
        Modifier.clickable(
            role = Role.Button,
            onClickLabel = if (expanded) "Hide assessments" else "Show assessments",
        ) { expanded = !expanded }
    } else Modifier

    WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 5.dp)) {
        Row(
            Modifier.fillMaxWidth().then(summaryAction).padding(16.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(subject.name, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                if (canExpand) {
                    val count = subject.results.size
                    Text(if (count == 1) "1 assessment" else "$count assessments",
                        style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant)
                }
            }
            Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    subject.percentage?.let { "${number(it)}%" } ?: subject.grade.ifBlank { "—" },
                    style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = "tnum"),
                    fontWeight = FontWeight.Bold,
                )
                if (subject.status.isNotBlank()) {
                    WorkspaceBadge(familyReadable(subject.status), isError = subject.status == "FAIL")
                }
            }
            if (canExpand) {
                Icon(
                    if (expanded) Icons.Default.KeyboardArrowUp else Icons.Default.KeyboardArrowDown,
                    contentDescription = null, tint = colors.onSurfaceVariant, modifier = Modifier.size(20.dp),
                )
            }
        }
        if (expanded && canExpand) {
            Column(
                Modifier.fillMaxWidth().padding(start = 12.dp, end = 12.dp, bottom = 12.dp)
                    .clip(MaterialTheme.shapes.medium).background(colors.surfaceVariant.copy(alpha = .45f)),
            ) {
                subject.results.forEachIndexed { index, result ->
                    if (index > 0) HorizontalDivider(color = colors.outlineVariant)
                    val value = when (result.status) {
                        "ABSENT", "EXEMPTED", "PENDING" -> familyReadable(result.status)
                        else -> if (result.assessmentType == "GRADE") result.grade ?: "—"
                            else result.marksObtained?.let { "${number(it)} / ${number(result.maxMarks)}" } ?: "—"
                    }
                    Row(
                        Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(examNames[result.examId] ?: "Exam", Modifier.weight(1f),
                            style = MaterialTheme.typography.bodyMedium, color = colors.onSurfaceVariant)
                        Column(horizontalAlignment = Alignment.End) {
                            Text(value, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
                            result.contributionPoints?.let { points ->
                                Text("${number(points)} pts", style = MaterialTheme.typography.labelSmall, color = colors.onSurfaceVariant)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun StudentResultsSummary(results: List<FamilyResult>) {
    val scored = results.filter { it.maximum > 0 && it.status != "PENDING" }
    if (scored.size < 2) return
    val average = scored.map { it.percentage }.average()
    val best = scored.maxBy { it.percentage }
    Row(
        Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        StudentMetricCard("Average", "${number(average)}%", "across ${scored.size} scored exams", Icons.Default.EmojiEvents, FamilyIndigo, Modifier.weight(1f))
        StudentMetricCard("Best", "${number(best.percentage)}%", best.name, Icons.Default.CheckCircle, FamilyGreen, Modifier.weight(1f))
    }
}

@Composable
private fun FeesTab(
    dashboard: FamilyDashboard,
    student: FamilyStudent,
    state: FamilyUiState,
    onSelect: (String) -> Unit,
    onRefresh: () -> Unit,
    onStartPayment: (List<String>, String) -> Unit,
    onVerifyPayment: () -> Unit,
    onClearPayment: () -> Unit,
    modifier: Modifier,
    onBack: (() -> Unit)? = null,
) {
    var selectedIds by rememberSaveable(student.id, state.attendanceAcademicYearId) { mutableStateOf<List<String>>(emptyList()) }
    var launchedOrderId by rememberSaveable(student.id) { mutableStateOf<String?>(null) }
    var showCancelPaymentDialog by rememberSaveable(student.id) { mutableStateOf(false) }
    var pendingConfirmGateway by rememberSaveable(student.id) { mutableStateOf<String?>(null) }
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val activeOrder = state.paymentOrder

    LaunchedEffect(activeOrder?.orderId) {
        val order = activeOrder ?: return@LaunchedEffect
        if (order.status == "ACTIVE" && order.publicUrl.isNotBlank() && launchedOrderId != order.orderId) {
            launchedOrderId = order.orderId
            runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, order.publicUrl.toUri())) }
        }
    }

    DisposableEffect(lifecycleOwner, activeOrder?.orderId, launchedOrderId) {
        val observer = LifecycleEventObserver { _, event ->
            if (
                event == Lifecycle.Event.ON_RESUME &&
                activeOrder?.status == "ACTIVE" &&
                launchedOrderId == activeOrder.orderId
            ) onVerifyPayment()
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    val loadedDetails = state.details
    val anyGatewayAvailable = loadedDetails?.fees?.let { it.cashfreeAvailable || it.easebuzzAvailable } == true
    val canPaySticky = loadedDetails?.workspace?.canPay == true && anyGatewayAvailable && activeOrder == null
    val stickySelected = loadedDetails?.fees?.installments
        ?.filter { it.outstanding > 0 && it.id in selectedIds }
        .orEmpty()
    val showStickyCheckout = canPaySticky && stickySelected.isNotEmpty()

    Box(modifier.fillMaxSize()) {
    DetailList(Modifier.fillMaxSize().padding(bottom = if (showStickyCheckout) 88.dp else 0.dp), dashboard, student, "Fees", state, onSelect, onRefresh, onBack) { details ->
        val gatewaysAvailable = details.fees.cashfreeAvailable || details.fees.easebuzzAvailable
        val canPay = details.workspace?.canPay == true && gatewaysAvailable
        if (details.workspace?.canPay != true) item { Text("Historical fees are read-only. Contact the school office about earlier balances.", Modifier.padding(horizontal = 16.dp, vertical = 8.dp), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp) }
        else if (!gatewaysAvailable) item { Text("Online fee payments are currently disabled for this school. Contact the school office for payment options.", Modifier.padding(horizontal = 16.dp, vertical = 8.dp), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp) }
        val outstanding = details.fees.installments.filter { it.outstanding > 0 }
        item {
            Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                StudentMetricCard(
                    label = "Paid",
                    value = currency(details.fees.paid),
                    detail = "of ${currency(details.fees.payable)}",
                    icon = Icons.Default.CheckCircle,
                    accent = FamilyGreen,
                    modifier = Modifier.weight(1f),
                )
                StudentMetricCard(
                    label = "Outstanding",
                    value = currency(details.fees.outstanding),
                    detail = if (details.fees.outstanding > 0) "remaining balance" else "all cleared",
                    icon = Icons.Outlined.Payments,
                    accent = if (details.fees.outstanding > 0) FamilyRed else FamilyGreen,
                    modifier = Modifier.weight(1f),
                )
            }
        }
        item { Subheading("Installments") }
        if (canPay && outstanding.isNotEmpty() && activeOrder == null) {
            item {
                Text(
                    "Select installments below to pay online.",
                    Modifier.padding(horizontal = 20.dp, vertical = 2.dp),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    style = MaterialTheme.typography.bodySmall,
                )
            }
        }
        if (details.fees.installments.isEmpty()) item { EmptyMessage("No fee plan is assigned.") }
        else if (outstanding.isEmpty()) item { EmptyMessage("No outstanding installments.") }
        else items(outstanding, key = { it.id }) { installment ->
            InstallmentCard(
                item = installment,
                selected = installment.id in selectedIds,
                onSelectionChange = if (canPay && activeOrder == null) {
                    { checked ->
                        selectedIds = if (checked) (selectedIds + installment.id).distinct()
                        else selectedIds - installment.id
                    }
                } else null,
            )
        }
        activeOrder?.let { order ->
            item {
                val isPaid = order.status == "PAID"
                val accent = if (isPaid) FamilyGreen else FamilyIndigo
                val statusLabel = order.status.replace('_', ' ').lowercase().replaceFirstChar(Char::uppercase)
                Surface(
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp),
                    shape = RoundedCornerShape(18.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.5.dp, accent.copy(alpha = 0.35f)),
                    shadowElevation = 0.dp,
                    tonalElevation = 0.dp,
                ) {
                    Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            Surface(shape = RoundedCornerShape(12.dp), color = accent.copy(alpha = 0.12f)) {
                                Box(Modifier.size(40.dp), contentAlignment = Alignment.Center) {
                                    Icon(
                                        imageVector = if (isPaid) Icons.Default.CheckCircle else Icons.Outlined.Payments,
                                        contentDescription = null,
                                        tint = accent,
                                        modifier = Modifier.size(20.dp),
                                    )
                                }
                            }
                            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text(
                                    if (isPaid) "Payment confirmed" else if (order.gateway == "EASEBUZZ") "Easebuzz payment" else "Cashfree payment",
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.onSurface,
                                )
                                Text(
                                    order.orderId,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            Surface(shape = CircleShape, color = accent.copy(alpha = 0.12f)) {
                                Text(
                                    text = statusLabel,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = accent,
                                )
                            }
                        }
                        Surface(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(12.dp),
                            color = accent.copy(alpha = 0.06f),
                        ) {
                            Column(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                Text(
                                    currency(order.amount),
                                    style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = "tnum"),
                                    fontWeight = FontWeight.ExtraBold,
                                    color = accent,
                                )
                                state.paymentMessage?.let {
                                    Text(
                                        it,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                            }
                        }
                        if (!isPaid) {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                OutlinedButton(
                                    onClick = onVerifyPayment,
                                    enabled = !state.paymentLoading,
                                    modifier = Modifier.weight(1f),
                                    shape = RoundedCornerShape(12.dp),
                                ) {
                                    Text(if (state.paymentLoading) "Checking…" else "Check status", fontWeight = FontWeight.SemiBold)
                                }
                                Button(
                                    onClick = {
                                        launchedOrderId = null
                                        runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, order.publicUrl.toUri())) }
                                        launchedOrderId = order.orderId
                                    },
                                    modifier = Modifier.weight(1f),
                                    shape = RoundedCornerShape(12.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = FamilyIndigo, contentColor = Color.White),
                                ) {
                                    Text("Open checkout", fontWeight = FontWeight.SemiBold)
                                }
                            }
                            TextButton(
                                onClick = { showCancelPaymentDialog = true },
                                enabled = !state.paymentLoading,
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text("Cancel payment", color = FamilyRed, fontWeight = FontWeight.SemiBold)
                            }
                        } else {
                            Button(
                                onClick = {
                                    selectedIds = emptyList()
                                    onClearPayment()
                                },
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(12.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = FamilyGreen, contentColor = Color.White),
                            ) {
                                Text("Done", fontWeight = FontWeight.SemiBold)
                            }
                        }
                    }
                }
            }
        } ?: state.paymentMessage?.let { message ->
            item {
                Text(message, Modifier.padding(horizontal = 20.dp), color = FamilyRed, fontSize = 12.sp)
            }
        }
        if (details.fees.payments.isNotEmpty()) {
            item { Subheading("Fees paid") }
            items(details.fees.payments, key = { it.id }) {
                PaymentCard(it, dashboard.schoolName, student.fullName)
            }
        }
    }
    if (showStickyCheckout) {
        val totalAmount = stickySelected.sumOf { it.outstanding }
        Surface(
            modifier = Modifier.align(Alignment.BottomCenter).fillMaxWidth(),
            color = MaterialTheme.colorScheme.surface,
            shadowElevation = 8.dp,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Column(Modifier.weight(1f)) {
                    Text(
                        "${stickySelected.size} selected",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Text(
                        currency(totalAmount),
                        style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = "tnum"),
                        fontWeight = FontWeight.Bold,
                    )
                }
                val cashfreeOn = loadedDetails.fees.cashfreeAvailable
                val easebuzzOn = loadedDetails.fees.easebuzzAvailable
                if (easebuzzOn) {
                    Button(
                        onClick = { pendingConfirmGateway = "EASEBUZZ" },
                        enabled = !state.paymentLoading,
                        shape = RoundedCornerShape(12.dp),
                    ) {
                        if (state.paymentLoading) {
                            CircularProgressIndicator(Modifier.size(16.dp), strokeWidth = 2.dp, color = MaterialTheme.colorScheme.onPrimary)
                            Spacer(Modifier.width(8.dp))
                        }
                        Text(if (cashfreeOn) "Easebuzz" else "Pay securely", fontWeight = FontWeight.SemiBold)
                    }
                }
                if (cashfreeOn) {
                    Button(
                        onClick = { pendingConfirmGateway = "CASHFREE" },
                        enabled = !state.paymentLoading,
                        shape = RoundedCornerShape(12.dp),
                    ) {
                        if (state.paymentLoading) {
                            CircularProgressIndicator(Modifier.size(16.dp), strokeWidth = 2.dp, color = MaterialTheme.colorScheme.onPrimary)
                            Spacer(Modifier.width(8.dp))
                        }
                        Text(if (easebuzzOn) "Cashfree" else "Pay securely", fontWeight = FontWeight.SemiBold)
                    }
                }
            }
        }
    }
    }
    if (pendingConfirmGateway != null && stickySelected.isNotEmpty() && activeOrder == null) {
        val gateway = pendingConfirmGateway!!
        val gatewayLabel = if (gateway == "EASEBUZZ") "Easebuzz" else "Cashfree"
        val totalAmount = stickySelected.sumOf { it.outstanding }
        SchoolDbPremiumDialog(
            onDismissRequest = { pendingConfirmGateway = null },
            title = { Text("Confirm fee payment") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        "You are about to pay ${currency(totalAmount)} for ${student.fullName} via $gatewayLabel.",
                        style = MaterialTheme.typography.bodyMedium,
                    )
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = MaterialTheme.colorScheme.surfaceContainerLow,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            stickySelected.forEach { installment ->
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                    Text(
                                        installment.name,
                                        modifier = Modifier.weight(1f).padding(end = 8.dp),
                                        style = MaterialTheme.typography.bodySmall,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    Text(
                                        currency(installment.outstanding),
                                        style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
                                        fontWeight = FontWeight.SemiBold,
                                    )
                                }
                            }
                        }
                    }
                    Text(
                        "Your receipt and balance update automatically once payment is verified.",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        pendingConfirmGateway = null
                        onStartPayment(stickySelected.map { it.id }, gateway)
                    },
                    enabled = !state.paymentLoading,
                ) { Text("Proceed to checkout") }
            },
            dismissButton = {
                TextButton(onClick = { pendingConfirmGateway = null }) { Text("Cancel") }
            },
        )
    }
    if (showCancelPaymentDialog && activeOrder != null && activeOrder.status != "PAID") {
        SchoolDbPremiumDialog(
            onDismissRequest = { showCancelPaymentDialog = false },
            title = { Text("Cancel this payment?") },
            text = {
                val gatewayLabel = if (activeOrder.gateway == "EASEBUZZ") "Easebuzz" else "Cashfree"
                Text("If you already paid in $gatewayLabel, tap Check status first so your receipt is recorded. Cancelling clears this checkout session so you can select installments again.")
            },
            confirmButton = {
                Button(
                    onClick = {
                        showCancelPaymentDialog = false
                        launchedOrderId = null
                        selectedIds = emptyList()
                        onClearPayment()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = FamilyRed, contentColor = Color.White),
                ) { Text("Cancel payment") }
            },
            dismissButton = {
                TextButton(onClick = { showCancelPaymentDialog = false }) { Text("Keep active") }
            },
        )
    }
}

@Composable
private fun MoreTab(
    dashboard: FamilyDashboard,
    student: FamilyStudent,
    state: FamilyUiState,
    onSelect: (String) -> Unit,
    onRefresh: () -> Unit,
    onOpenLms: () -> Unit,
    onOpenTimetable: () -> Unit,
    onOpenExams: () -> Unit,
    onOpenReportCard: () -> Unit,
    onOpenLeave: () -> Unit,
    onOpenCalendar: () -> Unit,
    onOpenTransport: () -> Unit,
    onOpenLibrary: () -> Unit,
    onOpenDocuments: () -> Unit,
    onOpenNotifications: () -> Unit,
    onOpenMessages: () -> Unit = {},
    onOpenFees: () -> Unit,
    onOpenProfile: () -> Unit,
    onSwitchAccount: () -> Unit,
    onSignOut: () -> Unit,
    themeMode: com.schooldb.mobile.preferences.ThemeModePreference,
    onThemeModeChange: (com.schooldb.mobile.preferences.ThemeModePreference) -> Unit,
    secureReentry: Boolean,
    onSecureReentryChange: (Boolean) -> Unit,
    modifier: Modifier,
) {
    StudentMoreTab(
        dashboard = dashboard,
        student = student,
        state = state,
        onSelect = onSelect,
        onOpenLms = onOpenLms,
        onOpenTimetable = onOpenTimetable,
        onOpenExams = onOpenExams,
        onOpenReportCard = onOpenReportCard,
        onOpenLeave = onOpenLeave,
        onOpenCalendar = onOpenCalendar,
        onOpenTransport = onOpenTransport,
        onOpenLibrary = onOpenLibrary,
        onOpenNotifications = onOpenNotifications,
        onOpenMessages = onOpenMessages,
        onOpenDocuments = onOpenDocuments,
        onOpenFees = onOpenFees,
        onOpenProfile = onOpenProfile,
        onSwitchAccount = onSwitchAccount,
        onSignOut = onSignOut,
        themeMode = themeMode,
        onThemeModeChange = onThemeModeChange,
        secureReentry = secureReentry,
        onSecureReentryChange = onSecureReentryChange,
        modifier = modifier,
    )
    return

    @Suppress("UNREACHABLE_CODE")
    DetailList(modifier, dashboard, student, "More", state, onSelect, onRefresh) { details ->
    item {
        WorkspacePanel(
            onClick = onOpenNotifications,
            modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 6.dp),
            shape = MaterialTheme.shapes.large,
        ) {
            Row(Modifier.fillMaxWidth().padding(18.dp), verticalAlignment = Alignment.CenterVertically) {
                BadgedBox(
                    badge = {
                        if (state.unreadNotificationCount > 0) {
                            Badge { Text(state.unreadNotificationCount.coerceAtMost(99).toString()) }
                        }
                    },
                ) {
                    Icon(Icons.Outlined.Notifications, contentDescription = null, tint = FamilyIndigo)
                }
                Column(Modifier.padding(start = 14.dp).weight(1f)) {
                    Text("Notifications", fontWeight = FontWeight.Bold)
                    Text(
                        if (state.unreadNotificationCount > 0) "${state.unreadNotificationCount} unread school updates"
                        else "Announcements and school updates",
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        fontSize = 12.sp,
                    )
                }
            }
        }
    }
    item {
        WorkspacePanel(
            onClick = onOpenTimetable,
            modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 6.dp),
            shape = MaterialTheme.shapes.large,
        ) {
            Row(Modifier.fillMaxWidth().padding(18.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Outlined.Schedule, contentDescription = null, tint = FamilyIndigo)
                Column(Modifier.padding(start = 14.dp).weight(1f)) {
                    Text("Class timetable", fontWeight = FontWeight.Bold)
                    Text("View today's classes and the weekly schedule", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp)
                }
            }
        }
    }
    item {
        WorkspacePanel(
            onClick = onOpenTransport,
            modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 6.dp),
            shape = MaterialTheme.shapes.large,
        ) {
            Row(Modifier.fillMaxWidth().padding(18.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Outlined.DirectionsBus, contentDescription = null, tint = FamilyIndigo)
                Column(Modifier.padding(start = 14.dp).weight(1f)) {
                    Text("School transport", fontWeight = FontWeight.Bold)
                    Text("Route, stop, vehicle and daily timings", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp)
                }
            }
        }
    }
    item {
        WorkspacePanel(
            onClick = onOpenLibrary,
            modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 6.dp),
            shape = MaterialTheme.shapes.large,
        ) {
            Row(Modifier.fillMaxWidth().padding(18.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Outlined.LocalLibrary, contentDescription = null, tint = FamilyIndigo)
                Column(Modifier.padding(start = 14.dp).weight(1f)) {
                    Text("My library", fontWeight = FontWeight.Bold)
                    Text("Borrowed books, due dates and return history", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp)
                }
            }
        }
    }
    item {
        WorkspacePanel(
            onClick = onOpenDocuments,
            modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 6.dp),
            shape = MaterialTheme.shapes.large,
        ) {
            Row(Modifier.fillMaxWidth().padding(18.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Outlined.Description, contentDescription = null, tint = FamilyIndigo)
                Column(Modifier.padding(start = 14.dp).weight(1f)) {
                    Text("Documents", fontWeight = FontWeight.Bold)
                    Text("School-shared records and certificates", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp)
                }
            }
        }
    }
    item {
        WorkspacePanel(
            onClick = onOpenCalendar,
            modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 6.dp),
            shape = MaterialTheme.shapes.large,
        ) {
            Row(Modifier.fillMaxWidth().padding(18.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Outlined.CalendarMonth, contentDescription = null, tint = FamilyIndigo)
                Column(Modifier.padding(start = 14.dp).weight(1f)) {
                    Text("School calendar", fontWeight = FontWeight.Bold)
                    Text("Holidays, exams, events and deadlines", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp)
                }
            }
        }
    }
    item {
        WorkspacePanel(
            onClick = onOpenLeave,
            modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 6.dp),
            shape = MaterialTheme.shapes.large,
        ) {
            Row(Modifier.fillMaxWidth().padding(18.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.AutoMirrored.Outlined.EventNote, contentDescription = null, tint = FamilyIndigo)
                Column(Modifier.padding(start = 14.dp).weight(1f)) {
                    Text("Leave requests", fontWeight = FontWeight.Bold)
                    Text("Request an absence and follow the school's decision", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp)
                }
            }
        }
    }
    if (dashboard.role != "STUDENT") {
        item { Subheading("Results") }
        if (details.results.isEmpty()) item { EmptyMessage("Completed examination results will appear here.") }
        else items(details.results, key = { it.id }) { ResultCard(it) }
    }
    item {
        WorkspacePanel(onClick = onSwitchAccount, modifier = Modifier.fillMaxWidth().padding(20.dp), shape = MaterialTheme.shapes.large) {
            Row(Modifier.fillMaxWidth().padding(18.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Default.SwapHoriz, contentDescription = null, tint = FamilyIndigo)
                Column(Modifier.padding(start = 14.dp)) {
                    Text("Switch account or role", fontWeight = FontWeight.Bold)
                    Text("Choose another profile without a new OTP", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp)
                }
            }
        }
    }
    }
}

@Composable
private fun StudentMoreTab(
    dashboard: FamilyDashboard,
    student: FamilyStudent,
    state: FamilyUiState,
    onSelect: (String) -> Unit,
    onOpenLms: () -> Unit,
    onOpenTimetable: () -> Unit,
    onOpenExams: () -> Unit,
    onOpenReportCard: () -> Unit,
    onOpenLeave: () -> Unit,
    onOpenCalendar: () -> Unit,
    onOpenTransport: () -> Unit,
    onOpenLibrary: () -> Unit,
    onOpenNotifications: () -> Unit,
    onOpenMessages: () -> Unit = {},
    onOpenDocuments: () -> Unit,
    onOpenFees: () -> Unit,
    onOpenProfile: () -> Unit,
    onSwitchAccount: () -> Unit,
    onSignOut: () -> Unit,
    themeMode: com.schooldb.mobile.preferences.ThemeModePreference,
    onThemeModeChange: (com.schooldb.mobile.preferences.ThemeModePreference) -> Unit,
    secureReentry: Boolean,
    onSecureReentryChange: (Boolean) -> Unit,
    modifier: Modifier,
) {
    val blue = com.schooldb.mobile.ui.theme.LocalSemanticColors.current.info.accent
    val violet = MaterialTheme.colorScheme.tertiary
    val slate = MaterialTheme.colorScheme.onSurfaceVariant
    LazyColumn(
        modifier.fillMaxSize().background(MaterialTheme.colorScheme.background),
        contentPadding = PaddingValues(top = 14.dp, bottom = 32.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        if (dashboard.students.size > 1) {
            item {
                LazyRow(
                    contentPadding = PaddingValues(horizontal = 16.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    items(dashboard.students, key = { it.id }) { item ->
                        StudentChip(item, item.id == student.id) { onSelect(item.id) }
                    }
                }
            }
        }
        item {
            Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                WorkspaceHeading("Learning", "Your classes, courses, and academic records")
                WorkspaceCard(Modifier.fillMaxWidth()) {
                    StudentMoreGroupRow(
                        icon = Icons.Default.School,
                        title = "Courses & LMS",
                        subtitle = "Video lessons, online exams, and assignments",
                        accent = FamilyIndigo,
                        onClick = onOpenLms,
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    StudentMoreGridTile(Icons.Outlined.Schedule, "Timetable", "Weekly classes", FamilyIndigo, Modifier.weight(1f), onOpenTimetable)
                    StudentMoreGridTile(Icons.Outlined.CalendarMonth, "Exams", "Exam schedules", FamilyAmber, Modifier.weight(1f), onOpenExams)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    StudentMoreGridTile(Icons.Outlined.Description, "Report card", "Annual performance", FamilyGreen, Modifier.weight(1f), onOpenReportCard)
                    StudentMoreGridTile(Icons.Outlined.CalendarMonth, "Calendar", "Events & holidays", blue, Modifier.weight(1f), onOpenCalendar)
                }
            }
        }
        item {
            Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                WorkspaceHeading("School life", "Updates and daily essentials")
                WorkspaceCard(Modifier.fillMaxWidth()) {
                    Column {
                        StudentMoreGroupRow(
                            icon = Icons.Outlined.Notifications,
                            title = "Announcements",
                            subtitle = "School notices and updates",
                            accent = FamilyIndigo,
                            badge = if (state.unreadNotificationCount > 0) "${state.unreadNotificationCount} new" else null,
                            badgeError = state.unreadNotificationCount > 0,
                            onClick = onOpenNotifications,
                        )
                        if (dashboard.role != "STUDENT") {
                            HorizontalDivider(Modifier.padding(horizontal = 14.dp), color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f))
                            StudentMoreGroupRow(
                                icon = com.composables.icons.lucide.Lucide.MessageSquareText,
                                title = "Teacher messages",
                                subtitle = "Direct conversations with class teachers",
                                accent = violet,
                                badge = if (state.unreadTeacherMessageCount > 0) "${state.unreadTeacherMessageCount} new" else null,
                                badgeError = state.unreadTeacherMessageCount > 0,
                                onClick = onOpenMessages,
                            )
                        }
                        HorizontalDivider(Modifier.padding(horizontal = 14.dp), color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f))
                        StudentMoreGroupRow(Icons.Outlined.DirectionsBus, "School transport", "Route, stop and pickup time", blue, onClick = onOpenTransport)
                        HorizontalDivider(Modifier.padding(horizontal = 14.dp), color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f))
                        StudentMoreGroupRow(Icons.Outlined.LocalLibrary, "My library", "Loans, due dates and history", violet, onClick = onOpenLibrary)
                        HorizontalDivider(Modifier.padding(horizontal = 14.dp), color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f))
                        StudentMoreGroupRow(Icons.Outlined.Description, "Documents", "School-shared records and files", slate, onClick = onOpenDocuments)
                        HorizontalDivider(Modifier.padding(horizontal = 14.dp), color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f))
                        StudentMoreGroupRow(Icons.AutoMirrored.Outlined.EventNote, "Leave requests", "Request leave and track status", FamilyAmber, onClick = onOpenLeave)
                    }
                }
            }
        }
        item {
            Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                WorkspaceHeading("Appearance", "Theme & display")
                com.schooldb.mobile.ui.ThemeModeSelectorCard(
                    selected = themeMode,
                    onSelect = onThemeModeChange,
                )
            }
        }
        item {
            Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                WorkspaceHeading("Account", "Profile, fees and security")
                WorkspaceCard(Modifier.fillMaxWidth()) {
                    Column {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable(role = Role.Button, onClick = onOpenProfile)
                                .padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            StudentAvatar(student.fullName, student.imageUrl, size = 42.dp)
                            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text(student.fullName, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text(
                                    listOfNotNull(student.className?.let { "Class $it" }, student.sectionName?.let { "Section $it" }, student.academicYearName)
                                        .joinToString(" · ").ifBlank { dashboard.role.lowercase().replaceFirstChar(Char::uppercase) },
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            Icon(com.schooldb.mobile.ui.SchoolDbNavIcons.ChevronRight, contentDescription = "View student profile", tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.7f), modifier = Modifier.size(16.dp))
                        }
                        HorizontalDivider(Modifier.padding(horizontal = 14.dp), color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f))
                        StudentMoreGroupRow(
                            icon = Icons.Outlined.Payments,
                            title = "Fees",
                            subtitle = "Installments, receipts and online payments",
                            accent = blue,
                            badge = if (student.outstandingFee > 0) currency(student.outstandingFee) else null,
                            badgeError = student.outstandingFee > 0,
                            onClick = onOpenFees,
                        )
                        HorizontalDivider(Modifier.padding(horizontal = 14.dp), color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f))
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 11.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            Box(Modifier.size(36.dp).background(FamilyGreen.copy(alpha = 0.11f), RoundedCornerShape(10.dp)), contentAlignment = Alignment.Center) {
                                Icon(Icons.Default.CheckCircle, contentDescription = null, tint = FamilyGreen, modifier = Modifier.size(19.dp))
                            }
                            Column(Modifier.weight(1f)) {
                                Text("Secure app re-entry", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
                                Text("Use device lock after leaving SchoolDB", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            Switch(checked = secureReentry, onCheckedChange = onSecureReentryChange)
                        }
                        HorizontalDivider(Modifier.padding(horizontal = 14.dp), color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f))
                        StudentMoreGroupRow(Icons.Default.SwapHoriz, "Switch account or role", "Choose another linked profile", FamilyIndigo, onClick = onSwitchAccount)
                        HorizontalDivider(Modifier.padding(horizontal = 14.dp), color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f))
                        StudentMoreGroupRow(Icons.AutoMirrored.Filled.Logout, "Sign out", "Sign out completely on this device", FamilyRed, onClick = onSignOut)
                    }
                }
            }
        }
    }
}

@Composable
private fun StudentMoreGridTile(
    icon: ImageVector,
    title: String,
    subtitle: String,
    accent: Color,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    Surface(
        onClick = onClick,
        modifier = modifier,
        shape = MaterialTheme.shapes.large,
        color = colors.surface,
        border = BorderStroke(1.dp, colors.outlineVariant),
    ) {
        Column(
            modifier = Modifier.fillMaxWidth().heightIn(min = 102.dp).padding(13.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                com.schooldb.mobile.ui.PremiumIconBadge(
                    icon = icon,
                    accent = accent,
                    size = 36.dp,
                    iconSize = 19.dp,
                    cornerRadius = 10.dp,
                )
                Icon(
                    com.schooldb.mobile.ui.SchoolDbNavIcons.ChevronRight,
                    contentDescription = null,
                    tint = colors.onSurfaceVariant.copy(alpha = 0.65f),
                    modifier = Modifier.size(16.dp),
                )
            }
            Text(title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(subtitle, style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
private fun StudentMoreGroupRow(
    icon: ImageVector,
    title: String,
    subtitle: String,
    accent: Color,
    badge: String? = null,
    badgeError: Boolean = false,
    titleColor: Color = if (accent == FamilyRed) FamilyRed else MaterialTheme.colorScheme.onSurface,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        com.schooldb.mobile.ui.PremiumIconBadge(
            icon = icon,
            accent = accent,
            size = 36.dp,
            iconSize = 19.dp,
            cornerRadius = 10.dp,
        )
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(1.dp)) {
            Text(title, color = titleColor, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(subtitle, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodySmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        if (badge != null) {
            val pillTint = if (badgeError) FamilyRed else accent
            Surface(
                shape = CircleShape,
                color = androidx.compose.ui.graphics.lerp(MaterialTheme.colorScheme.surface, pillTint, 0.12f),
                border = BorderStroke(1.dp, androidx.compose.ui.graphics.lerp(MaterialTheme.colorScheme.surface, pillTint, 0.24f)),
            ) {
                Text(
                    text = badge,
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                    color = pillTint,
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = FontWeight.Bold,
                )
            }
        }
        Icon(com.schooldb.mobile.ui.SchoolDbNavIcons.ChevronRight, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.7f), modifier = Modifier.size(16.dp))
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun NotificationsTab(
    state: FamilyUiState,
    onOpen: (String) -> Unit,
    onFilter: (String) -> Unit,
    onPage: (Int) -> Unit,
    onRefresh: () -> Unit,
    onBack: () -> Unit,
    modifier: Modifier,
) {
    val filter = NotificationFilter.entries.firstOrNull { it.name == state.notificationFilter } ?: NotificationFilter.ALL
    var expandedId by rememberSaveable { mutableStateOf<String?>(null) }
    val visible = state.notifications.filter { notification ->
        PremiumNotificationData(
            notification.id, notification.title, notification.body, notification.category,
            notification.priority, notification.targetLabel, notification.publishedAt, notification.read,
        ).matches(filter)
    }
    PullToRefreshBox(
        isRefreshing = state.notificationsLoading && state.notifications.isNotEmpty(),
        onRefresh = onRefresh,
        modifier = modifier.fillMaxSize(),
    ) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(bottom = 34.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        item {
            Box(Modifier.padding(top = 12.dp, bottom = 2.dp)) {
                StudentPageHeader(
                    title = "Announcements",
                    subtitle = if (state.unreadNotificationCount > 0) "${state.unreadNotificationCount} unread announcements & teacher updates"
                        else "Announcements & teacher updates",
                    onBack = onBack,
                    action = {
                        SchoolDbHeaderAction(onClick = onRefresh, enabled = !state.notificationsLoading) {
                            Icon(Icons.Default.Refresh, contentDescription = "Refresh announcements", modifier = Modifier.size(20.dp))
                        }
                    },
                )
            }
        }
        item {
            PremiumNotificationFilters(
                selected = filter,
                unreadCount = state.unreadNotificationCount,
                onSelect = { onFilter(it.name) },
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp),
            )
        }
        when {
            state.notificationsLoading && state.notifications.isEmpty() -> item { LoadingBlock() }
            state.notificationsError != null && state.notifications.isEmpty() -> item {
                InlineError(state.notificationsError, onRefresh)
            }
            visible.isEmpty() -> item {
                PremiumNotificationEmpty(filter, Modifier.padding(horizontal = 20.dp))
            }
            else -> {
                var previousDay: String? = null
                visible.forEach { notification ->
                    val day = notificationDay(notification.publishedAt)
                    if (day != previousDay) {
                        item(key = "day-$day") {
                            StudentInboxDay(day, Modifier.padding(horizontal = 16.dp, vertical = 2.dp))
                        }
                        previousDay = day
                    }
                    item(key = notification.id) {
                        StudentInboxRow(
                            item = PremiumNotificationData(
                                notification.id, notification.title, notification.body, notification.category,
                                notification.priority, notification.targetLabel, notification.publishedAt, notification.read,
                            ),
                            expanded = expandedId == notification.id,
                            onClick = {
                                expandedId = if (expandedId == notification.id) null else notification.id
                                onOpen(notification.id)
                            },
                            modifier = Modifier.padding(horizontal = 16.dp),
                        )
                    }
                }
            }
        }
        if (state.notificationPage > 1 || state.notificationsHasNext) item {
            Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                OutlinedButton(onClick = { onPage(state.notificationPage - 1) }, enabled = state.notificationPage > 1 && !state.notificationsLoading) { Text("Previous") }
                Text("Page " + state.notificationPage)
                OutlinedButton(onClick = { onPage(state.notificationPage + 1) }, enabled = state.notificationsHasNext && !state.notificationsLoading) { Text("Next") }
            }
        }
    }
    }
}

@Composable
private fun TimetableTab(
    dashboard: FamilyDashboard,
    student: FamilyStudent,
    state: FamilyUiState,
    onSelect: (String) -> Unit,
    onRefresh: () -> Unit,
    onBack: (() -> Unit)?,
    modifier: Modifier,
) {
    val schoolDays = listOf("MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY")
    val today = LocalDate.now(java.time.ZoneId.of("Asia/Kolkata")).dayOfWeek.name
    val initialDay = today.takeIf { it in schoolDays } ?: "MONDAY"
    var selectedDay by rememberSaveable(student.id, state.attendanceAcademicYearId) { mutableStateOf(initialDay) }

    DetailList(modifier, dashboard, student, if (onBack == null) "Timetable" else "Class timetable", state, onSelect, onRefresh, onBack) { details ->
        item {
            LazyRow(
                contentPadding = PaddingValues(horizontal = 16.dp, vertical = 6.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                items(schoolDays) { day ->
                    WorkspaceFilterChip(
                        selected = selectedDay == day,
                        onClick = { selectedDay = day },
                        modifier = Modifier.heightIn(min = 44.dp),
                        label = { Text(day.take(3).lowercase().replaceFirstChar(Char::uppercase)) },
                    )
                }
            }
        }

        val entries = details.timetable
            .filter { it.day == selectedDay }
            .sortedBy { it.displayOrder }
        if (dashboard.role == "STUDENT") {
            item {
                StudentTimetableSummary(
                    selectedDay.lowercase().replaceFirstChar(Char::uppercase),
                    entries.size,
                    selectedDay == today,
                )
            }
        }
        if (entries.isEmpty()) {
            item {
                StudentEmptyState(
                    Icons.Outlined.Schedule,
                    "No classes scheduled",
                    "Your timetable has no classes for ${selectedDay.lowercase().replaceFirstChar(Char::uppercase)}.",
                )
            }
        } else {
            items(entries, key = { it.id }) { entry ->
                if (dashboard.role == "STUDENT") StudentTimetableCard(entry)
                else TimetableCard(entry)
            }
        }
    }
}

@Composable
private fun StudentTimetableSummary(day: String, count: Int, isToday: Boolean) {
    val colors = MaterialTheme.colorScheme
    Surface(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp),
        shape = RoundedCornerShape(16.dp),
        color = colors.surface,
        border = BorderStroke(0.5.dp, colors.outlineVariant),
        shadowElevation = 0.dp,
        tonalElevation = 0.dp,
    ) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Surface(shape = RoundedCornerShape(11.dp), color = colors.primaryContainer) {
                Box(Modifier.size(40.dp), contentAlignment = Alignment.Center) {
                    Icon(Icons.Outlined.Schedule, contentDescription = null, tint = colors.primary, modifier = Modifier.size(20.dp))
                }
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(day, color = colors.onSurface, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Text("$count ${if (count == 1) "class" else "classes"} scheduled", color = colors.onSurfaceVariant, style = MaterialTheme.typography.bodySmall)
            }
            if (isToday) {
                Surface(shape = CircleShape, color = colors.primary) {
                    Text(
                        "TODAY",
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                        color = colors.onPrimary,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 0.6.sp,
                    )
                }
            }
        }
    }
}

@Composable
private fun StudentTimetableCard(entry: FamilyTimetableEntry) {
    val timeRange = listOf(entry.startTime.take(5), entry.endTime.take(5)).filter(String::isNotBlank).joinToString(" – ")
    WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 5.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Column(
                modifier = Modifier.width(82.dp).background(FamilyIndigo.copy(alpha = .09f), RoundedCornerShape(12.dp)).padding(horizontal = 8.dp, vertical = 11.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(2.dp),
            ) {
                Text(entry.periodName, color = FamilyIndigo, fontWeight = FontWeight.Bold, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(entry.startTime.take(5), color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"))
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(entry.subjectName, color = MaterialTheme.colorScheme.onSurface, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                if (entry.teacherName.isNotBlank()) Text(entry.teacherName, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodySmall)
                if (timeRange.isNotBlank()) Text(timeRange, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"))
            }
        }
    }
}

@Composable
private fun TimetableCard(entry: FamilyTimetableEntry) {
    RowCard {
        Column(Modifier.width(82.dp)) {
            Text(entry.periodName, color = FamilyIndigo, fontWeight = FontWeight.Bold, fontSize = 12.sp)
            Text(
                listOf(entry.startTime, entry.endTime).filter(String::isNotBlank).joinToString(" – "),
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontSize = 10.sp,
            )
        }
        Column(Modifier.weight(1f).padding(start = 12.dp)) {
            Text(entry.subjectName, fontWeight = FontWeight.Bold, fontSize = 16.sp)
            Text(entry.teacherName, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp)
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun LeaveRequestsTab(
    dashboard: FamilyDashboard,
    student: FamilyStudent,
    state: FamilyUiState,
    onSelect: (String) -> Unit,
    onRefresh: () -> Unit,
    onSubmit: (String, String, String) -> Unit,
    onCancel: (String) -> Unit,
    onBack: () -> Unit,
    modifier: Modifier,
) {
    var startDate by rememberSaveable(student.id) { mutableStateOf("") }
    var endDate by rememberSaveable(student.id) { mutableStateOf("") }
    var reason by rememberSaveable(student.id) { mutableStateOf("") }
    var pickerTarget by rememberSaveable { mutableStateOf<String?>(null) }

    LaunchedEffect(state.leaveMessage) {
        if (state.leaveMessage == "Leave request submitted for review.") {
            startDate = ""
            endDate = ""
            reason = ""
        }
    }

    pickerTarget?.let { target ->
        val current = if (target == "START") startDate else endDate
        val initialMillis = runCatching {
            LocalDate.parse(current).atStartOfDay().toInstant(ZoneOffset.UTC).toEpochMilli()
        }.getOrDefault(Instant.now().toEpochMilli())
        val pickerState = rememberDatePickerState(initialSelectedDateMillis = initialMillis)
        DatePickerDialog(
            onDismissRequest = { pickerTarget = null },
            confirmButton = {
                TextButton(onClick = {
                    pickerState.selectedDateMillis?.let { millis ->
                        val value = Instant.ofEpochMilli(millis).atZone(ZoneOffset.UTC).toLocalDate().toString()
                        if (target == "START") {
                            startDate = value
                            if (endDate.isBlank() || endDate < value) endDate = value
                        } else {
                            endDate = value
                        }
                    }
                    pickerTarget = null
                }) { Text("Done") }
            },
            dismissButton = { TextButton(onClick = { pickerTarget = null }) { Text("Cancel") } },
        ) { DatePicker(state = pickerState) }
    }

    DetailList(modifier, dashboard, student, "Leave requests", state, onSelect, onRefresh, onBack) { details ->
        item {
            WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp)) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Surface(shape = RoundedCornerShape(12.dp), color = FamilyIndigo.copy(alpha = .10f)) {
                            Icon(Icons.AutoMirrored.Outlined.EventNote, contentDescription = null, tint = FamilyIndigo,
                                modifier = Modifier.padding(10.dp).size(20.dp))
                        }
                        Column(Modifier.padding(start = 12.dp)) {
                            Text("Request leave", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                            Text("Send an absence request to your school", color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodySmall)
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        DateField("From", startDate, Modifier.weight(1f)) { pickerTarget = "START" }
                        DateField("To", endDate, Modifier.weight(1f)) { pickerTarget = "END" }
                    }
                    OutlinedTextField(
                        value = reason,
                        onValueChange = { reason = it.take(2000) },
                        label = { Text("Reason") },
                        placeholder = { Text("Medical appointment, family function…") },
                        minLines = 3,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(14.dp),
                    )
                    state.leaveMessage?.let {
                        Text(
                            it,
                            color = if (it in setOf("Leave request submitted for review.", "Leave request cancelled.")) FamilyGreen else MaterialTheme.colorScheme.error,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                    Button(
                        onClick = { onSubmit(startDate, endDate, reason.trim()) },
                        enabled = !state.leaveSaving && startDate.isNotBlank() && endDate.isNotBlank() && endDate >= startDate && reason.trim().length >= 5,
                        modifier = Modifier.fillMaxWidth().height(48.dp),
                        shape = RoundedCornerShape(12.dp),
                    ) {
                        if (state.leaveSaving) CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp)
                        else Text("Submit request", fontWeight = FontWeight.SemiBold)
                    }
                }
            }
        }
        item { Subheading("Leave history") }
        if (details.leaveRequests.isEmpty()) {
            item { StudentEmptyState(Icons.AutoMirrored.Outlined.EventNote, "No leave requests yet", "Requests you submit will appear here with their approval status.") }
        } else {
            items(details.leaveRequests, key = { it.id }) { request ->
                LeaveRequestCard(request, state.leaveSaving, onCancel)
            }
        }
    }
}

@Composable
private fun DateField(label: String, value: String, modifier: Modifier, onClick: () -> Unit) {
    Surface(
        onClick = onClick,
        modifier = modifier.height(62.dp),
        shape = RoundedCornerShape(17.dp),
        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = .58f),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Row(Modifier.fillMaxSize().padding(horizontal = 13.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Outlined.CalendarMonth, contentDescription = null, tint = FamilyIndigo, modifier = Modifier.size(18.dp))
            Column(Modifier.padding(start = 9.dp)) {
                Text(label.uppercase(), fontSize = 9.sp, fontWeight = FontWeight.Bold,
                    letterSpacing = .5.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text(value.takeIf(String::isNotBlank)?.let(::date) ?: "Choose date",
                    fontSize = 12.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
            }
        }
    }
}

@Composable
private fun LeaveRequestCard(request: FamilyLeaveRequest, saving: Boolean, onCancel: (String) -> Unit) {
    val start = runCatching { LocalDate.parse(request.startDate.take(10)) }.getOrNull()
    val end = runCatching { LocalDate.parse(request.endDate.take(10)) }.getOrNull()
    val duration = if (start != null && end != null) ChronoUnit.DAYS.between(start, end) + 1 else null
    ColumnCard {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(
                    if (request.startDate.take(10) == request.endDate.take(10)) date(request.startDate)
                    else "${date(request.startDate)} – ${date(request.endDate)}",
                    fontWeight = FontWeight.Bold,
                )
                duration?.let { Text("$it ${if (it == 1L) "day" else "days"} leave", color = FamilyIndigo, fontSize = 12.sp) }
            }
            StatusText(request.status)
        }
        Text(request.reason, Modifier.padding(top = 12.dp), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp)
        request.decisionNote?.let {
            Text("School note: $it", Modifier.padding(top = 10.dp), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
        }
        if (request.status == "PENDING") {
            TextButton(onClick = { onCancel(request.id) }, enabled = !saving, modifier = Modifier.align(Alignment.End)) {
                Text("Cancel request", color = FamilyRed)
            }
        }
    }
}

@Composable
private fun CalendarTab(
    dashboard: FamilyDashboard,
    student: FamilyStudent,
    state: FamilyUiState,
    onSelect: (String) -> Unit,
    onRefresh: () -> Unit,
    onBack: () -> Unit,
    modifier: Modifier,
) {


    DetailList(modifier, dashboard, student, "School calendar", state, onSelect, onRefresh, onBack) { details ->
        if (details.calendarEvents.isEmpty()) item { StudentEmptyState(Icons.Outlined.CalendarMonth, "No matching school events", "Holidays, exams, and school events will appear here.") }
        else items(details.calendarEvents, key = { it.id }) { CalendarEventCard(it) }
    }
}

@Composable
private fun CalendarEventCard(event: FamilyCalendarEvent) {
    val semantics = com.schooldb.mobile.ui.theme.LocalSemanticColors.current
    val tone = when (event.category) {
        "HOLIDAY" -> semantics.success
        "EXAM" -> semantics.info
        "FEE_DEADLINE" -> semantics.warning
        "PARENT_MEETING" -> semantics.danger
        else -> semantics.info
    }
    val color = tone.accent
    val startLocal = event.startDate.take(10).let(::calendarDate)
    val endLocal = event.endDate.take(10).let(::calendarDate)
    val categoryLabel = com.schooldb.mobile.ui.formatEnumLabel(event.category)
    val dateLine = if (startLocal != null && (endLocal == null || startLocal == endLocal)) {
        com.schooldb.mobile.ui.formatShortDateWithWeekday(event.startDate)
    } else if (event.startDate.take(10) == event.endDate.take(10)) {
        date(event.startDate)
    } else {
        "${date(event.startDate)} – ${date(event.endDate)}"
    }
    WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 5.dp)) {
        Row(
            Modifier.fillMaxWidth().padding(14.dp),
            verticalAlignment = Alignment.Top,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = tone.container,
                border = BorderStroke(1.dp, tone.border),
            ) {
                Column(
                    Modifier.width(54.dp).padding(vertical = 8.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(
                        startLocal?.format(DateTimeFormatter.ofPattern("MMM", Locale.ENGLISH))?.uppercase(Locale.ENGLISH) ?: "DATE",
                        color = tone.onContainer,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 0.4.sp,
                    )
                    Text(
                        startLocal?.dayOfMonth?.toString() ?: "—",
                        color = color,
                        fontSize = 20.sp,
                        fontWeight = FontWeight.ExtraBold,
                    )
                }
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                com.schooldb.mobile.ui.WorkspaceStatusBadge(label = categoryLabel, tone = tone)
                Text(
                    event.title,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface,
                )
                Text(
                    dateLine,
                    color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.72f),
                    style = MaterialTheme.typography.bodySmall,
                    fontWeight = FontWeight.Medium,
                )
                event.description?.let {
                    Text(
                        it,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        style = MaterialTheme.typography.bodySmall,
                        maxLines = 3,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
    }
}

@Composable
private fun LibraryTab(
    dashboard: FamilyDashboard,
    student: FamilyStudent,
    state: FamilyUiState,
    onSelect: (String) -> Unit,
    onRefresh: () -> Unit,
    onBack: () -> Unit,
    modifier: Modifier,
) {
    val libraryViolet = MaterialTheme.colorScheme.primary
    return DetailList(modifier, dashboard, student, "My library", state, onSelect, onRefresh, onBack) { details ->
    val active = details.libraryLoans.filter { it.returnedAt == null }
    val history = details.libraryLoans.filter { it.returnedAt != null }
    item {
        WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                Surface(shape = RoundedCornerShape(12.dp), color = libraryViolet.copy(alpha = 0.11f)) {
                    Box(Modifier.size(44.dp), contentAlignment = Alignment.Center) {
                        Icon(Icons.Outlined.LocalLibrary, contentDescription = null, tint = libraryViolet, modifier = Modifier.size(22.dp))
                    }
                }
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text("Your reading shelf", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Text("Borrowed books and return history", color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodySmall)
                }
                if (active.isNotEmpty()) {
                    Surface(shape = CircleShape, color = libraryViolet.copy(alpha = 0.12f)) {
                        Text(
                            "${active.size} active",
                            modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                            color = libraryViolet,
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                        )
                    }
                }
            }
        }
    }
    if (details.libraryLoans.isEmpty()) {
        item { StudentEmptyState(Icons.Outlined.LocalLibrary, "No books issued yet", "Books issued by the school library will appear here.") }
    } else {
        if (state.workspaceStatus != "RETURNED") {
            item { Subheading("Currently borrowed") }
            if (active.isEmpty()) item { StudentEmptyState(Icons.Outlined.LocalLibrary, "Nothing currently borrowed", "No books on this page are currently borrowed.") }
            else items(active, key = { it.id }) { LibraryLoanCard(it) }
        }
        if (history.isNotEmpty()) {
            item { Subheading("Return history") }
            items(history, key = { it.id }) { LibraryLoanCard(it) }
        }
    }
}
}

@Composable
private fun LibraryLoanCard(loan: FamilyLibraryLoan) {
    ColumnCard {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.Top) {
            Surface(shape = RoundedCornerShape(14.dp), color = FamilyIndigo.copy(alpha = .10f)) {
                Icon(Icons.Outlined.LocalLibrary, contentDescription = null, tint = FamilyIndigo,
                    modifier = Modifier.padding(11.dp).size(21.dp))
            }
            Column(Modifier.weight(1f).padding(start = 12.dp)) {
                Text(loan.title, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                Text(loan.author, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp)
            }
            StatusText(loan.status)
        }
        HorizontalDivider(Modifier.padding(vertical = 13.dp), color = MaterialTheme.colorScheme.outlineVariant)
        Text("Due ${date(loan.dueAt)}", fontWeight = FontWeight.SemiBold, fontSize = 13.sp,
            color = if (loan.status == "OVERDUE") FamilyRed else MaterialTheme.colorScheme.onSurface)
        Text(
            buildList {
                add("Copy ${loan.barcode}")
                loan.shelf?.takeIf(String::isNotBlank)?.let { add("Shelf $it") }
                if (loan.renewedCount > 0) add("Renewed ${loan.renewedCount}×")
            }.joinToString(" · "),
            Modifier.padding(top = 5.dp), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 11.sp,
        )
        if (loan.fineAmount > 0) {
            Text("Fine ${currency(loan.fineAmount)}", Modifier.padding(top = 8.dp),
                color = FamilyRed, fontWeight = FontWeight.Bold, fontSize = 12.sp)
        }
    }
}

@Composable
private fun DocumentsTab(
    dashboard: FamilyDashboard,
    student: FamilyStudent,
    state: FamilyUiState,
    onSelect: (String) -> Unit,
    onRefresh: () -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var openingId by remember { mutableStateOf<String?>(null) }

    DetailList(modifier, dashboard, student, "Documents", state, onSelect, onRefresh, onBack) { details ->
    if (details.documents.isEmpty()) {
        item {
            StudentEmptyState(
                Icons.Outlined.Description,
                "No documents shared yet",
                "Certificates, circulars, and records shared by your school will appear here.",
            )
        }
    } else {
        items(details.documents, key = { it.id }) { document ->
            WorkspaceCard(
                Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 5.dp).clickable {
                    if (openingId == null) {
                        openingId = document.id
                        scope.launch {
                            openFamilyDocument(context, student.id, document)?.let { message ->
                                Toast.makeText(context, message, Toast.LENGTH_LONG).show()
                            }
                            openingId = null
                        }
                    }
                },
            ) {
                Row(Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Surface(shape = RoundedCornerShape(12.dp), color = FamilyIndigo.copy(alpha = 0.10f)) {
                        Box(Modifier.size(42.dp), contentAlignment = Alignment.Center) {
                            Icon(Icons.Outlined.Description, contentDescription = null, tint = FamilyIndigo, modifier = Modifier.size(20.dp))
                        }
                    }
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(document.name, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, maxLines = 2, overflow = TextOverflow.Ellipsis)
                        Text(
                            "${document.type.replace('_', ' ').lowercase().replaceFirstChar(Char::uppercase)} · ${formatFileSize(document.sizeBytes)}",
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            style = MaterialTheme.typography.bodySmall,
                        )
                        document.notes?.let {
                            Text(it, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodySmall, maxLines = 2, overflow = TextOverflow.Ellipsis)
                        }
                    }
                    if (openingId == document.id) {
                        CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp)
                    } else {
                        Icon(Icons.AutoMirrored.Filled.ArrowForward, contentDescription = "Open ${document.name}", modifier = Modifier.size(16.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        }
    }
}
}

private fun formatFileSize(bytes: Int): String = when {
    bytes >= 1_048_576 -> String.format(Locale.US, "%.1f MB", bytes / 1_048_576.0)
    bytes >= 1_024 -> String.format(Locale.US, "%.1f KB", bytes / 1_024.0)
    else -> "$bytes B"
}

@Composable
private fun TransportTab(
    dashboard: FamilyDashboard,
    student: FamilyStudent,
    state: FamilyUiState,
    onSelect: (String) -> Unit,
    onRefresh: () -> Unit,
    onBack: () -> Unit,
    modifier: Modifier,
) = DetailList(modifier, dashboard, student, "School transport", state, onSelect, onRefresh, onBack) { details ->
    val transport = details.transport
    if (transport == null) {
        item { StudentEmptyState(Icons.Outlined.DirectionsBus, "No transport assigned", "Route, stop, and bus timings will appear here once assigned.") }
    } else {
        item { TransportHero(transport) }
        item {
            Row(
                Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                TransportMetric("Pickup", transport.stop.pickupTime ?: "To confirm", FamilyIndigo, Modifier.weight(1f))
                TransportMetric("Drop", transport.stop.dropTime ?: "To confirm", FamilyAmber, Modifier.weight(1f))
            }
        }
        item { TransportVehicleCard(transport) }
        if (transport.stops.isNotEmpty()) {
            item { Subheading("Route stops") }
            items(transport.stops, key = { it.id }) { stop ->
                TransportStopCard(stop, stop.id == transport.stop.id)
            }
        }
        transport.notes?.let { note ->
            item {
                WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 5.dp)) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text("Transport note", color = FamilyIndigo, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
                        Text(note, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        }
    }
}

@Composable
private fun TransportHero(transport: FamilyTransportAssignment) {
    val colors = MaterialTheme.colorScheme
    Surface(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp),
        shape = RoundedCornerShape(16.dp),
        color = colors.surface,
        border = BorderStroke(0.5.dp, colors.outlineVariant),
        shadowElevation = 0.dp,
        tonalElevation = 0.dp,
    ) {
        Column(Modifier.padding(16.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Surface(shape = RoundedCornerShape(9.dp), color = colors.primaryContainer) {
                    Box(Modifier.size(30.dp), contentAlignment = Alignment.Center) {
                        Icon(Icons.Outlined.Route, contentDescription = null, tint = colors.primary, modifier = Modifier.size(17.dp))
                    }
                }
                Text("YOUR DAILY JOURNEY", color = colors.primary, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, letterSpacing = 0.6.sp)
            }
            Text(transport.routeName, Modifier.padding(top = 12.dp), color = colors.onSurface, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
            Text(
                listOf(
                    transport.routeCode,
                    when {
                        transport.pickupEnabled && transport.dropEnabled -> "Pickup & drop"
                        transport.pickupEnabled -> "Pickup only"
                        transport.dropEnabled -> "Drop only"
                        else -> "Transport assigned"
                    },
                ).filter(String::isNotBlank).joinToString(" · "),
                Modifier.padding(top = 3.dp),
                color = colors.onSurfaceVariant,
                style = MaterialTheme.typography.bodySmall,
            )
            Surface(
                modifier = Modifier.fillMaxWidth().padding(top = 14.dp),
                shape = RoundedCornerShape(12.dp),
                color = colors.surfaceContainerLow,
                shadowElevation = 0.dp,
                tonalElevation = 0.dp,
            ) {
                Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Surface(shape = RoundedCornerShape(9.dp), color = colors.primaryContainer) {
                        Box(Modifier.size(34.dp), contentAlignment = Alignment.Center) {
                            Icon(Icons.Outlined.LocationOn, contentDescription = null, tint = colors.primary, modifier = Modifier.size(18.dp))
                        }
                    }
                    Column(verticalArrangement = Arrangement.spacedBy(1.dp)) {
                        Text("Boarding stop", color = colors.onSurfaceVariant, style = MaterialTheme.typography.labelSmall)
                        Text(transport.stop.name, color = colors.onSurface, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@Composable
private fun TransportMetric(label: String, value: String, accent: Color, modifier: Modifier) {
    WorkspaceCard(modifier) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Surface(shape = RoundedCornerShape(10.dp), color = accent.copy(alpha = 0.11f)) {
                Box(Modifier.size(36.dp), contentAlignment = Alignment.Center) {
                    Icon(Icons.Outlined.Schedule, contentDescription = null, tint = accent, modifier = Modifier.size(18.dp))
                }
            }
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(label, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.labelSmall)
                Text(value, style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = "tnum"), fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
private fun TransportVehicleCard(transport: FamilyTransportAssignment) {
    val vehicle = transport.vehicle
    WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 5.dp)) {
        Column(Modifier.padding(16.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Surface(shape = RoundedCornerShape(12.dp), color = FamilyIndigo.copy(alpha = 0.11f)) {
                    Box(Modifier.size(42.dp), contentAlignment = Alignment.Center) {
                        Icon(Icons.Outlined.DirectionsBus, contentDescription = null, tint = FamilyIndigo, modifier = Modifier.size(21.dp))
                    }
                }
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text("Assigned vehicle", color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.labelSmall)
                    Text(vehicle?.name ?: vehicle?.registrationNo ?: "Vehicle to be assigned", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    vehicle?.let { Text("${it.registrationNo} · ${it.type.replace('_', ' ')}", color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodySmall) }
                }
            }
            vehicle?.let {
                HorizontalDivider(Modifier.padding(vertical = 14.dp), color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f))
                TransportContact("Driver", it.driverName, it.driverPhone)
                if (!it.attendantName.isNullOrBlank()) {
                    Spacer(Modifier.height(12.dp))
                    TransportContact("Attendant", it.attendantName, it.attendantPhone)
                }
            }
            transport.stop.monthlyFee?.let {
                Spacer(Modifier.height(14.dp))
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(10.dp),
                    color = FamilyIndigo.copy(alpha = 0.08f),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Text("Monthly transport fee", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(currency(it), style = MaterialTheme.typography.titleSmall.copy(fontFeatureSettings = "tnum"), color = FamilyIndigo, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@Composable
private fun TransportContact(label: String, name: String, phone: String?) {
    val context = LocalContext.current
    Row(verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(label, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.labelSmall)
            Text(name, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
        }
        if (!phone.isNullOrBlank()) {
            OutlinedButton(
                onClick = { context.startActivity(Intent(Intent.ACTION_DIAL, "tel:+91$phone".toUri())) },
                shape = RoundedCornerShape(10.dp),
            ) {
                Icon(Icons.Outlined.Phone, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(Modifier.width(6.dp))
                Text("Call", fontWeight = FontWeight.SemiBold)
            }
        }
    }
}

@Composable
private fun TransportStopCard(stop: FamilyTransportStop, selected: Boolean) {
    Surface(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 4.dp),
        shape = RoundedCornerShape(14.dp),
        color = if (selected) FamilyIndigo.copy(alpha = 0.09f) else MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, if (selected) FamilyIndigo.copy(alpha = 0.5f) else MaterialTheme.colorScheme.outlineVariant),
        shadowElevation = 0.dp,
        tonalElevation = 0.dp,
    ) {
        Row(Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
            Surface(shape = CircleShape, color = if (selected) FamilyIndigo else MaterialTheme.colorScheme.surfaceVariant) {
                Text(stop.sequence?.toString() ?: "•", Modifier.padding(horizontal = 9.dp, vertical = 5.dp), color = if (selected) Color.White else MaterialTheme.colorScheme.onSurfaceVariant, fontWeight = FontWeight.Bold, fontSize = 12.sp)
            }
            Column(Modifier.weight(1f).padding(start = 12.dp)) {
                Text(stop.name, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold, color = if (selected) FamilyIndigo else MaterialTheme.colorScheme.onSurface)
                if (selected) Text("Your stop", color = FamilyIndigo, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.SemiBold)
            }
            Text(stop.pickupTime ?: "—", color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.labelMedium.copy(fontFeatureSettings = "tnum"))
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun DetailList(
    modifier: Modifier,
    dashboard: FamilyDashboard,
    student: FamilyStudent,
    title: String,
    state: FamilyUiState,
    onSelect: (String) -> Unit,
    onRefresh: () -> Unit,
    onBack: (() -> Unit)? = null,
    showWorkspaceControls: Boolean = true,
    content: LazyListScope.(FamilyStudentDetails) -> Unit,
) {
    PullToRefreshBox(
        isRefreshing = state.detailsLoading && state.details != null,
        onRefresh = onRefresh,
        modifier = modifier.fillMaxSize(),
    ) {
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 34.dp)) {
        item {
            FamilyPageIntro(dashboard, student, title, onSelect, onBack, action = {
                SchoolDbHeaderAction(onClick = onRefresh, enabled = !state.detailsLoading) {
                    Icon(Icons.Default.Refresh, contentDescription = "Refresh $title", modifier = Modifier.size(20.dp))
                }
            })
        }
        when {
            state.detailsLoading && state.details == null -> item { LoadingBlock() }
            state.detailsError != null && state.details == null -> item { InlineError(state.detailsError, onRefresh) }
            state.details != null -> {
                val details = state.details
                if (showWorkspaceControls) item { FamilyWorkspaceControls(state, details) }
                if (state.requestedAttendanceMonth == null) {
                    if (state.detailsLoading) item { LinearProgressIndicator(Modifier.fillMaxWidth().padding(horizontal = 20.dp)) }
                    if (state.detailsError != null) item { InlineError(state.detailsError, onRefresh) }
                }
                content(details)
                details.workspace?.let { meta -> item { FamilyWorkspacePagination(meta) } }
            }
        }
    }
    }
}

@Composable
private fun FamilyPageIntro(
    dashboard: FamilyDashboard,
    student: FamilyStudent,
    title: String,
    onSelect: (String) -> Unit,
    onBack: (() -> Unit)? = null,
    action: (@Composable () -> Unit)? = null,
) {
    Column(Modifier.padding(top = 12.dp, bottom = 14.dp)) {
        StudentPageHeader(
            title = title,
            subtitle = listOfNotNull(student.className, student.sectionName?.let { "Section $it" })
                .joinToString("  ·  ").ifBlank { student.fullName },
            onBack = onBack,
            action = action,
        )
        if (dashboard.students.size > 1) {
            Spacer(Modifier.height(14.dp))
            LazyRow(contentPadding = PaddingValues(horizontal = 20.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                items(dashboard.students, key = { it.id }) { item -> StudentChip(item, item.id == student.id) { onSelect(item.id) } }
            }
        }
    }
}

@Composable
private fun StudentPageHeader(
    title: String,
    subtitle: String,
    onBack: (() -> Unit)? = null,
    action: (@Composable () -> Unit)? = null,
) {
    val duplicatesTopBar = title.equals(LocalFamilyTopBarTitle.current, ignoreCase = true)
    val showBack = onBack != null && !LocalFamilyTopBarHasBack.current
    if (duplicatesTopBar && !showBack) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 18.dp, vertical = 2.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            if (subtitle.isNotBlank()) {
                Text(
                    subtitle,
                    modifier = Modifier.weight(1f),
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = FontWeight.Medium,
                    color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.80f),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            } else {
                Spacer(Modifier.weight(1f))
            }
            if (action != null) action()
        }
        return
    }
    WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            if (showBack) {
                SchoolDbHeaderAction(onClick = onBack, modifier = Modifier.size(40.dp)) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", modifier = Modifier.size(19.dp))
                }
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(1.dp)) {
                Text(
                    title,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                if (subtitle.isNotBlank()) {
                    Text(
                        subtitle,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
            if (action != null) action()
        }
    }
}

@Composable
private fun StudentChip(student: FamilyStudent, selected: Boolean, onClick: () -> Unit) {
    WorkspacePanel(
        onClick = onClick,
        shape = MaterialTheme.shapes.large,
        border = BorderStroke(1.dp, if (selected) FamilyIndigo else MaterialTheme.colorScheme.outlineVariant),
        colors = CardDefaults.cardColors(containerColor = if (selected) FamilyIndigo.copy(alpha = .1f) else MaterialTheme.colorScheme.surface),
    ) {
        Row(Modifier.padding(horizontal = 14.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            StudentAvatar(
                name = student.fullName,
                imageUrl = student.imageUrl,
                size = 32.dp,
            )
            Column(Modifier.padding(start = 8.dp)) {
                Text(student.fullName, fontWeight = FontWeight.SemiBold, maxLines = 1)
                Text(listOfNotNull(student.className, student.sectionName?.let { "Sec $it" }).joinToString(" · "), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 11.sp)
            }
        }
    }
}

@Composable
private fun StudentSummary(student: FamilyStudent) {
    val colors = MaterialTheme.colorScheme
    Surface(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp),
        shape = RoundedCornerShape(16.dp),
        color = colors.surface,
        border = BorderStroke(0.5.dp, colors.outlineVariant),
        shadowElevation = 0.dp,
    ) {
        Column(
            Modifier.fillMaxWidth().padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            Surface(shape = CircleShape, color = colors.primaryContainer) {
                Text(
                    student.relationship,
                    Modifier.padding(horizontal = 9.dp, vertical = 2.dp),
                    color = colors.primary,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 11.sp,
                )
            }
            Text(student.fullName, color = colors.onSurface, fontWeight = FontWeight.Bold, fontSize = 22.sp)
            Text(
                listOfNotNull(student.className, student.sectionName?.let { "Section $it" }, student.rollNo?.let { "Roll $it" }).joinToString(" · ").ifBlank { "Enrollment details unavailable" },
                Modifier.padding(top = 2.dp), color = colors.onSurfaceVariant, fontSize = 14.sp,
            )
            if (student.admissionNo.isNotBlank()) Text("Admission no. ${student.admissionNo}", color = colors.onSurfaceVariant, fontSize = 12.sp)
        }
    }
}

@Composable
private fun Metrics(student: FamilyStudent, isStudent: Boolean) {
    Column(Modifier.fillMaxWidth().padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            MetricCard("Attendance", student.attendancePercentage?.let { "${number(it)}%" } ?: "—", "${student.attendanceAttended} of ${student.attendanceTotal} sessions", Modifier.weight(1f))
            MetricCard("Homework", student.pendingHomeworkCount.toString(), "active assignments", Modifier.weight(1f))
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            if (isStudent) {
                MetricCard("Results", student.completedResultCount.toString(), "completed exams", Modifier.weight(1f))
                MetricCard("Fees due", currency(student.outstandingFee), if (student.outstandingFee > 0) "outstanding" else "nothing pending", Modifier.weight(1f))
            } else {
                MetricCard("Fees due", currency(student.outstandingFee), if (student.outstandingFee > 0) "outstanding" else "nothing pending", Modifier.weight(1f))
                MetricCard("Results", student.completedResultCount.toString(), "completed exams", Modifier.weight(1f))
            }
        }
    }
}

@Composable
private fun MetricCard(label: String, value: String, detail: String, modifier: Modifier = Modifier) {
    WorkspacePanel(modifier, shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = .72f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)) {
        Column(Modifier.padding(16.dp)) {
            Text(label, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp)
            Text(value, fontWeight = FontWeight.Bold, fontSize = 21.sp)
            Text(detail, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 11.sp)
        }
    }
}

@Composable
private fun AttendanceCard(record: FamilyAttendanceRecord) {
    val recordDate = calendarDate(record.date)
    WorkspacePanel(
        Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 5.dp),
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = .68f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
    ) {
        Row(Modifier.fillMaxWidth().padding(15.dp), verticalAlignment = Alignment.CenterVertically) {
            Surface(shape = RoundedCornerShape(14.dp), color = FamilyIndigo.copy(alpha = .10f)) {
                Column(Modifier.width(48.dp).padding(vertical = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(recordDate?.format(DateTimeFormatter.ofPattern("MMM"))?.uppercase() ?: "DATE",
                        color = FamilyIndigo, fontSize = 9.sp, fontWeight = FontWeight.Bold)
                    Text(recordDate?.dayOfMonth?.toString() ?: "—", color = FamilyIndigo,
                        fontSize = 19.sp, fontWeight = FontWeight.ExtraBold)
                }
            }
            Column(Modifier.weight(1f).padding(start = 13.dp)) {
                Text(record.subjectName ?: record.sessionType.lowercase().replaceFirstChar(Char::uppercase),
                    fontWeight = FontWeight.Bold, fontSize = 14.sp)
                Text(record.sessionType.lowercase().replaceFirstChar(Char::uppercase),
                    color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 11.sp)
                record.remarks?.let { Text(it, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 11.sp) }
            }
            StatusText(record.status)
        }
    }
}

@Composable
private fun HomeworkCard(item: FamilyHomeworkDetails) {
    ColumnCard {
        Text(item.subjectName, color = FamilyIndigo, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
        Text(item.title, fontWeight = FontWeight.Bold, fontSize = 16.sp)
        item.description?.let { Text(it, Modifier.padding(top = 6.dp), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp) }
        Text(item.dueDate?.let { "Assigned ${date(item.assignedDate)} · Due ${date(it)}" } ?: "Assigned ${date(item.assignedDate)}", Modifier.padding(top = 10.dp), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 11.sp)
    }
}

@Composable
private fun InstallmentCard(
    item: FamilyFeeInstallment,
    selected: Boolean = false,
    onSelectionChange: ((Boolean) -> Unit)? = null,
) {
    val dueDay = runCatching { LocalDate.parse(item.dueDate.take(10)) }.getOrNull()
    val daysUntilDue = dueDay?.let { ChronoUnit.DAYS.between(LocalDate.now(java.time.ZoneId.of("Asia/Kolkata")), it) }
    val reminder = when {
        item.outstanding <= 0 -> "Paid"
        daysUntilDue == null -> "Upcoming"
        daysUntilDue < 0 -> "Overdue by ${-daysUntilDue} day${if (daysUntilDue == -1L) "" else "s"}"
        daysUntilDue == 0L -> "Due today"
        daysUntilDue <= 7 -> "Due in $daysUntilDue day${if (daysUntilDue == 1L) "" else "s"}"
        else -> "Upcoming"
    }
    val reminderTint = when {
        item.outstanding <= 0 -> FamilyGreen
        daysUntilDue != null && daysUntilDue < 0 -> FamilyRed
        daysUntilDue != null && daysUntilDue <= 7 -> FamilyAmber
        else -> FamilyIndigo
    }
    val progress = if (item.payableAmount > 0) (item.paidAmount / item.payableAmount).toFloat().coerceIn(0f, 1f) else 0f
    WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 5.dp)) {
        Column(Modifier.fillMaxWidth().padding(16.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                if (onSelectionChange != null) {
                    Checkbox(
                        checked = selected,
                        onCheckedChange = onSelectionChange,
                        modifier = Modifier.padding(end = 6.dp),
                    )
                }
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(item.name, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                    Text(
                        listOf(item.planName, item.categoryName).filter(String::isNotBlank).joinToString(" · "),
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        style = MaterialTheme.typography.bodySmall,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                Text(
                    currency(item.outstanding),
                    style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = "tnum"),
                    color = if (item.outstanding > 0) FamilyRed else FamilyGreen,
                    fontWeight = FontWeight.ExtraBold,
                )
            }
            LinearProgressIndicator(
                progress = { progress },
                modifier = Modifier.fillMaxWidth().padding(top = 12.dp).height(6.dp).clip(CircleShape),
                color = if (item.outstanding > 0) FamilyIndigo else FamilyGreen,
                trackColor = MaterialTheme.colorScheme.surfaceVariant,
                drawStopIndicator = {},
            )
            Row(
                modifier = Modifier.fillMaxWidth().padding(top = 10.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    "Due ${date(item.dueDate)} · Paid ${currency(item.paidAmount)} of ${currency(item.payableAmount)}",
                    modifier = Modifier.weight(1f, fill = false).padding(end = 8.dp),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Surface(shape = CircleShape, color = reminderTint.copy(alpha = 0.12f)) {
                    Text(
                        text = reminder,
                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp),
                        color = reminderTint,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                    )
                }
            }
        }
    }
}

@Composable
private fun PaymentCard(item: FamilyFeePayment, schoolName: String, studentName: String) {
    val documentBrand = LocalSchoolDocumentPrimary.current.toArgb()
    val context = LocalContext.current
    val filename = "${item.receiptNo ?: "SchoolDB-receipt"}.pdf"
    val saveReceipt = rememberLauncherForActivityResult(
        ActivityResultContracts.CreateDocument("application/pdf"),
    ) { uri ->
        if (uri != null) {
            val saved = writeReceiptPdf(context, uri, schoolName, studentName, item, documentBrand)
            Toast.makeText(context, if (saved) "Receipt saved" else "Could not save receipt", Toast.LENGTH_SHORT).show()
        }
    }
    WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 5.dp)) {
        Column(Modifier.fillMaxWidth().padding(15.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Surface(shape = RoundedCornerShape(12.dp), color = FamilyGreen.copy(alpha = 0.11f)) {
                    Box(Modifier.size(40.dp), contentAlignment = Alignment.Center) {
                        Icon(Icons.Default.CheckCircle, contentDescription = null, tint = FamilyGreen, modifier = Modifier.size(20.dp))
                    }
                }
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text(
                        item.receiptNo ?: "Payment",
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Text(
                            date(item.paymentDate),
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            style = MaterialTheme.typography.labelSmall,
                        )
                        Surface(shape = RoundedCornerShape(6.dp), color = FamilyIndigo.copy(alpha = 0.10f)) {
                            Text(
                                text = item.paymentMode.replace('_', ' '),
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.SemiBold,
                                color = FamilyIndigo,
                            )
                        }
                    }
                }
                Text(
                    currency(item.amount),
                    style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = "tnum"),
                    color = FamilyGreen,
                    fontWeight = FontWeight.ExtraBold,
                )
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(
                    onClick = { saveReceipt.launch(filename) },
                    modifier = Modifier.weight(1f).height(38.dp),
                    shape = RoundedCornerShape(10.dp),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 0.dp),
                ) {
                    Icon(Icons.Default.Download, contentDescription = null, modifier = Modifier.size(15.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Save PDF", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                }
                OutlinedButton(
                    onClick = { shareReceipt(context, schoolName, studentName, item, documentBrand) },
                    modifier = Modifier.weight(1f).height(38.dp),
                    shape = RoundedCornerShape(10.dp),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 0.dp),
                ) {
                    Text("Share", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}


private fun shareReceipt(context: Context, schoolName: String, studentName: String, payment: FamilyFeePayment, documentBrand: Int) {
    runCatching {
        val directory = File(context.cacheDir, "receipt-shares").apply { mkdirs() }
        val file = File(directory, "${payment.receiptNo ?: payment.id}.pdf")
        val uri = FileProvider.getUriForFile(context, "${context.packageName}.files", file)
        check(writeReceiptPdf(context, uri, schoolName, studentName, payment, documentBrand))
        context.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).apply {
            type = "application/pdf"
            putExtra(Intent.EXTRA_STREAM, uri)
            putExtra(Intent.EXTRA_SUBJECT, "SchoolDB fee receipt ${payment.receiptNo ?: payment.id}")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }, "Share receipt"))
    }.onFailure {
        Toast.makeText(context, "Could not share receipt", Toast.LENGTH_SHORT).show()
    }
}

@Composable
private fun ResultCard(
    item: FamilyResult,
    studentName: String? = null,
    schoolName: String = "SchoolDB",
    student: FamilyStudent? = null,
) {
    val documentBrand = LocalSchoolDocumentPrimary.current.toArgb()
    val context = LocalContext.current
    val colors = MaterialTheme.colorScheme
    val isLight = colors.surface.luminance() > 0.5f
    val accent = statusColor(item.status)
    val saveReport = rememberLauncherForActivityResult(
        ActivityResultContracts.CreateDocument("application/pdf"),
    ) { uri ->
        if (uri != null && studentName != null) {
            val saved = writeResultPdf(context, uri, schoolName, student, studentName, item, documentBrand)
            Toast.makeText(context, if (saved) "Report card saved" else "Could not save report card", Toast.LENGTH_SHORT).show()
        }
    }

    Column(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(20.dp),
            color = colors.surface,
            border = BorderStroke(0.75.dp, colors.outlineVariant.copy(alpha = if (isLight) 0.85f else 0.9f)),
            shadowElevation = if (isLight) 1.dp else 0.dp,
        ) {
            Column(Modifier.fillMaxWidth()) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Box(
                            modifier = Modifier
                                .size(40.dp)
                                .background(accent.copy(alpha = 0.12f), RoundedCornerShape(12.dp)),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                Icons.Default.EmojiEvents,
                                contentDescription = null,
                                tint = accent,
                                modifier = Modifier.size(20.dp),
                            )
                        }
                        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                item.name,
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                                color = colors.onSurface,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                "${date(item.startDate)} – ${date(item.endDate)}",
                                style = MaterialTheme.typography.bodySmall,
                                color = colors.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                        Column(
                            horizontalAlignment = Alignment.End,
                            verticalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            Text(
                                "${number(item.percentage)}%",
                                style = MaterialTheme.typography.headlineSmall.copy(fontFeatureSettings = "tnum"),
                                fontWeight = FontWeight.ExtraBold,
                                color = accent,
                            )
                            if (item.status.isNotBlank()) {
                                Surface(shape = CircleShape, color = accent.copy(alpha = 0.12f)) {
                                    Text(
                                        text = familyReadable(item.status),
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                                        color = accent,
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = FontWeight.Bold,
                                    )
                                }
                            }
                        }
                    }
                    Spacer(Modifier.height(14.dp))
                    LinearProgressIndicator(
                        progress = { (item.percentage / 100.0).coerceIn(0.0, 1.0).toFloat() },
                        modifier = Modifier.fillMaxWidth().height(6.dp).clip(CircleShape),
                        color = accent,
                        trackColor = colors.surfaceVariant,
                        drawStopIndicator = {},
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(top = 8.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            "${number(item.obtained)} of ${number(item.maximum)} marks",
                            style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                            color = colors.onSurfaceVariant,
                        )
                        if (item.subjects.isNotEmpty()) {
                            Text(
                                "${item.subjects.size} ${if (item.subjects.size == 1) "subject" else "subjects"}",
                                style = MaterialTheme.typography.labelSmall,
                                color = colors.onSurfaceVariant,
                            )
                        }
                    }
                }
            }
        }

        if (item.subjects.isNotEmpty()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                WorkspaceHeading(
                    "Subject marks",
                    "${item.subjects.size} ${if (item.subjects.size == 1) "subject" else "subjects"} · marks and performance",
                )
                WorkspaceCard(Modifier.fillMaxWidth()) {
                    Column {
                        item.subjects.forEachIndexed { index, subject ->
                            if (index > 0) {
                                HorizontalDivider(
                                    Modifier.padding(horizontal = 14.dp),
                                    color = colors.outlineVariant.copy(alpha = 0.7f),
                                )
                            }
                            val scoreLabel = when {
                                subject.assessmentType == "GRADE" -> subject.grade ?: familyReadable(subject.status)
                                subject.marksObtained == null -> subject.status.lowercase().replaceFirstChar(Char::uppercase)
                                else -> "${number(subject.marksObtained)} / ${number(subject.maxMarks)}"
                            }
                            val pct = if (subject.marksObtained != null && subject.maxMarks > 0) (subject.marksObtained / subject.maxMarks) * 100.0 else null
                            val pillTint = when {
                                subject.status == "FAIL" || subject.status == "ABSENT" -> FamilyRed
                                pct != null && pct >= 75.0 -> FamilyGreen
                                pct != null && pct >= 50.0 -> FamilyIndigo
                                pct != null -> FamilyAmber
                                else -> FamilyIndigo
                            }
                            val monogram = com.schooldb.mobile.ui.subjectMonogram(subject.subjectName)
                            val subtitleText = listOfNotNull(
                                pct?.let { "${number(it)}%" },
                                subject.status.takeIf(String::isNotBlank)?.let(::familyReadable),
                            ).joinToString(" · ").ifBlank {
                                if (subject.assessmentType == "GRADE") "Grade assessment" else "Marks recorded"
                            }
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 14.dp, vertical = 12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(36.dp)
                                        .background(pillTint.copy(alpha = 0.11f), RoundedCornerShape(10.dp)),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Text(
                                        text = monogram,
                                        color = pillTint,
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.Bold,
                                        maxLines = 1,
                                    )
                                }
                                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(1.dp)) {
                                    Text(
                                        subject.subjectName,
                                        color = colors.onSurface,
                                        style = MaterialTheme.typography.titleSmall,
                                        fontWeight = FontWeight.SemiBold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    Text(
                                        subtitleText,
                                        color = colors.onSurfaceVariant,
                                        style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                                Surface(shape = CircleShape, color = pillTint.copy(alpha = 0.12f)) {
                                    Text(
                                        text = scoreLabel,
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                        style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                                        fontWeight = FontWeight.Bold,
                                        color = pillTint,
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        if (studentName != null) {
            WorkspaceCard(Modifier.fillMaxWidth()) {
                StudentMoreGroupRow(
                    icon = Icons.Default.Download,
                    title = "Save report card",
                    subtitle = "Download PDF copy to your device",
                    accent = FamilyIndigo,
                    onClick = { saveReport.launch("${item.name.replace(' ', '-')}-report-card.pdf") },
                )
            }
        }
    }
}

private fun annualCalculationLabel(method: String?) = when (method) {
    "WEIGHTED_EXAMS" -> "Annual score"
    "TOTAL_MARKS" -> "Annual score"
    else -> "Annual average"
}


@Composable
private fun HomeworkSummaryCard(item: FamilyHomework) = ColumnCard {
    Text(item.subjectName, color = FamilyIndigo, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
    Text(item.title, fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis)
    if (item.dueDate.isNotBlank()) Text("Due ${date(item.dueDate)}", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp)
}

@Composable
private fun RowCard(content: @Composable RowScope.() -> Unit) {
    WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 5.dp)) {
        Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically, content = content)
    }
}

@Composable
private fun ColumnCard(content: @Composable ColumnScope.() -> Unit) {
    WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 5.dp)) {
        Column(Modifier.padding(16.dp), content = content)
    }
}

@Composable
private fun StatusText(status: String) = Text(
    com.schooldb.mobile.ui.formatEnumLabel(status),
    color = statusColor(status),
    fontWeight = FontWeight.Bold,
    fontSize = 12.sp,
)

@Composable
private fun SectionHeader(title: String, onRefresh: () -> Unit) {
    Row(Modifier.fillMaxWidth().padding(start = 20.dp, end = 12.dp, top = 18.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(title, Modifier.weight(1f), style = MaterialTheme.typography.titleLarge)
        IconButton(onClick = onRefresh) { Icon(Icons.Default.Refresh, contentDescription = "Refresh") }
    }
}

@Composable
private fun Subheading(title: String) = Text(title, Modifier.padding(start = 20.dp, top = 22.dp, bottom = 9.dp),
    fontWeight = FontWeight.ExtraBold, fontSize = 19.sp, letterSpacing = (-.2).sp)

@Composable
private fun EmptyMessage(message: String) {
    WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp)) {
        Text(message, Modifier.padding(16.dp), color = MaterialTheme.colorScheme.onSurfaceVariant,
            style = MaterialTheme.typography.bodyMedium)
    }
}

@Composable
private fun LoadingBlock() {
    Column(
        Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        com.schooldb.mobile.ui.WorkspaceListSkeletonCard(rows = 4)
    }
}

@Composable
private fun InlineError(message: String, onRefresh: () -> Unit) {
    Column(Modifier.fillMaxWidth().padding(20.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text(message, color = MaterialTheme.colorScheme.error)
        TextButton(onClick = onRefresh) { Text("Try again") }
    }
}

@Composable
private fun LoadingPage(modifier: Modifier) = Column(
    modifier.fillMaxSize().padding(horizontal = 20.dp, vertical = 24.dp),
    verticalArrangement = Arrangement.spacedBy(14.dp),
) {
    com.schooldb.mobile.ui.WorkspaceMetricSkeletonRow()
    com.schooldb.mobile.ui.WorkspaceMetricSkeletonRow()
    com.schooldb.mobile.ui.WorkspaceListSkeletonCard(rows = 4)
}

@Composable
private fun SkeletonPulse(modifier: Modifier) {
    val transition = rememberInfiniteTransition(label = "student-loading")
    val alpha by transition.animateFloat(
        initialValue = .38f,
        targetValue = .82f,
        animationSpec = infiniteRepeatable(tween(750), RepeatMode.Reverse),
        label = "student-loading-alpha",
    )
    Box(
        modifier
            .alpha(alpha)
            .clip(RoundedCornerShape(16.dp))
            .background(MaterialTheme.colorScheme.surfaceVariant),
    )
}

@Composable
private fun FamilyError(message: String, onRefresh: () -> Unit, modifier: Modifier) {
    ConnectionStateScreen(message = message, onRetry = onRefresh, modifier = modifier)
}

@Composable
private fun statusColor(status: String): Color {
    val semantics = com.schooldb.mobile.ui.theme.LocalSemanticColors.current
    return when (status.trim().uppercase(Locale.ENGLISH)) {
        "PRESENT", "PASS", "PAID", "RETURNED", "APPROVED", "COMPLETED" -> semantics.success.accent
        "ABSENT", "FAIL", "OVERDUE", "REJECTED" -> semantics.danger.accent
        "BORROWED" -> semantics.info.accent
        "CANCELLED" -> semantics.neutral.accent
        else -> semantics.warning.accent
    }
}

@Composable
private fun calendarColor(category: String) = when (category) {
    "HOLIDAY" -> MaterialTheme.colorScheme.tertiary
    "EXAM" -> androidx.compose.material3.MaterialTheme.colorScheme.primary
    "FEE_DEADLINE" -> FamilyAmber
    "PARENT_MEETING" -> MaterialTheme.colorScheme.tertiary
    "HOMEWORK" -> FamilyIndigo
    else -> MaterialTheme.colorScheme.primary
}

private fun calendarDate(value: String) = runCatching { LocalDate.parse(value.take(10)) }.getOrNull()

internal fun attendanceRecordsForRole(
    role: String,
    records: List<FamilyAttendanceRecord>,
    selectedMonth: String,
): List<FamilyAttendanceRecord> = records.filter { record ->
    calendarDate(record.date)?.let(YearMonth::from)?.toString() == selectedMonth
}

internal fun academicYearMonths(year: FamilyAcademicYear?): List<YearMonth> {
    val start = year?.startDate?.let(::calendarDate)?.let(YearMonth::from)
        ?: return listOf(familySchoolMonth())
    val end = year.endDate.let(::calendarDate)?.let(YearMonth::from) ?: start
    return generateSequence(start) { current ->
        current.plusMonths(1).takeIf { !it.isAfter(end) }
    }.take(24).toList()
}

internal fun defaultAttendanceMonth(year: FamilyAcademicYear?): YearMonth {
    val months = academicYearMonths(year)
    val current = familySchoolMonth()
    return current.coerceIn(months.first(), months.last())
}

private fun number(value: Double) = com.schooldb.mobile.ui.formatMarks(value)
private fun currency(value: Double) = com.schooldb.mobile.ui.formatRupee(value)
private fun date(value: String) = com.schooldb.mobile.ui.formatShortDate(value)

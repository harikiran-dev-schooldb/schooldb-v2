package com.schooldb.mobile.teacher
import com.schooldb.mobile.ui.SchoolDbPremiumDialog

import com.schooldb.mobile.ui.WorkspaceFilterChip
import com.schooldb.mobile.ui.WorkspacePanel
import androidx.activity.compose.BackHandler
import com.schooldb.mobile.ui.WorkspaceActionRow
import com.schooldb.mobile.ui.WorkspaceCard
import com.schooldb.mobile.ui.WorkspaceHeading
import com.schooldb.mobile.ui.WorkspaceMetric
import com.schooldb.mobile.ui.WorkspaceNavigation
import com.schooldb.mobile.ui.WorkspaceDestination
import com.schooldb.mobile.ui.WorkspacePageHeader

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.School
import androidx.compose.material.icons.outlined.GridView
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Schedule
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.School
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Button
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.SelectableDates
import androidx.compose.material3.rememberDatePickerState
import com.composables.icons.lucide.ArrowLeft
import com.composables.icons.lucide.Bell
import com.composables.icons.lucide.BookOpenCheck
import com.composables.icons.lucide.Calendar
import com.composables.icons.lucide.CalendarCheck
import com.composables.icons.lucide.CalendarClock
import com.composables.icons.lucide.Check
import com.composables.icons.lucide.ChevronLeft
import com.composables.icons.lucide.ChevronRight
import com.composables.icons.lucide.ClipboardCheck
import com.composables.icons.lucide.Clock
import com.composables.icons.lucide.Clock3
import com.composables.icons.lucide.GraduationCap
import com.composables.icons.lucide.House
import com.composables.icons.lucide.LayoutGrid
import com.composables.icons.lucide.LifeBuoy
import com.composables.icons.lucide.Lock
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.RefreshCw
import com.composables.icons.lucide.Search
import com.composables.icons.lucide.TrendingUp
import com.composables.icons.lucide.Users
import com.composables.icons.lucide.X
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import com.schooldb.mobile.ui.theme.WebTopAppBar as TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.StrokeCap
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
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlinx.coroutines.delay
import androidx.compose.material.icons.automirrored.outlined.Assignment
import androidx.compose.material.icons.automirrored.outlined.FactCheck
import com.schooldb.mobile.preferences.AppPreferences
import com.schooldb.mobile.admin.AdminDashboardScreen
import com.schooldb.mobile.preferences.StartTabPreference
import com.schooldb.mobile.family.FamilyDashboardScreen
import com.schooldb.mobile.ui.ConnectionStateScreen
import com.schooldb.mobile.ui.OfflineDataBanner
import com.schooldb.mobile.ui.PendingSyncBanner
import com.schooldb.mobile.ui.SchoolDbHeaderAction
import com.schooldb.mobile.ui.SchoolDbRoleHeader
import com.schooldb.mobile.ui.StudentAvatar


private val SchoolDbIndigo: Color
    @Composable get() = MaterialTheme.colorScheme.primary
private val SchoolDbIndigoSoft: Color
    @Composable get() = MaterialTheme.colorScheme.primaryContainer
private val SchoolDbSlate900: Color
    @Composable get() = MaterialTheme.colorScheme.onSurface
private val SchoolDbSlate800: Color
    @Composable get() = MaterialTheme.colorScheme.onSurface
private val SchoolDbSlate500: Color
    @Composable get() = MaterialTheme.colorScheme.onSurfaceVariant
private val SchoolDbSlate400: Color
    @Composable get() = MaterialTheme.colorScheme.onSurfaceVariant
private val SchoolDbSlate300: Color
    @Composable get() = MaterialTheme.colorScheme.outline
private val SchoolDbSlate200: Color
    @Composable get() = MaterialTheme.colorScheme.outlineVariant
private val SchoolDbSlate100: Color
    @Composable get() = MaterialTheme.colorScheme.surfaceContainer
private val SchoolDbBackground: Color
    @Composable get() = MaterialTheme.colorScheme.background
private val SchoolDbDanger: Color
    @Composable get() = MaterialTheme.colorScheme.error
private val SchoolDbDangerBadge: Color
    @Composable get() = MaterialTheme.colorScheme.error

private enum class TeacherTab {
    HOME,
    ATTENDANCE,
    HOMEWORK,
    NOTICES,
    MORE,
}

private data class TeacherNavItem(
    val tab: TeacherTab,
    val label: String,
    val icon: ImageVector,
)

@Composable
fun TeacherDashboardScreen(
    refreshKey: Int = 0,
    onAccountChangeFinished: () -> Unit = {},
    onSwitchAccount: (() -> Unit)? = null,
    onSignOut: (() -> Unit)? = null,
    openNotificationId: String? = null,
    openNotificationDestination: String? = null,
    onNotificationOpened: () -> Unit = {},
    viewModel: TeacherViewModel = viewModel(),
    allowSupportNotification: Boolean = true,
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val snackbar = remember { SnackbarHostState() }

    LaunchedEffect(state.message) {
        state.message?.let {
            snackbar.showSnackbar(it)
            viewModel.clearMessage()
        }
    }

    LaunchedEffect(refreshKey) {
        if (refreshKey == 0) {
            withFrameNanos { }
            delay(50)
        }
        if (refreshKey > 0) {
            viewModel.refreshForAccountChange(onAccountChangeFinished)
        } else {
            viewModel.load()
        }
    }

    if (state.context == null) {
        if (state.error != null) {
            ConnectionStateScreen(
                message = state.error.orEmpty(),
                onRetry = viewModel::refresh,
                destinationLabel = "your teacher dashboard",
            )
        } else {
            LoadingPage()
        }
        return
    }

    val supportNotification = openNotificationDestination?.startsWith("SUPPORT_TICKET|") == true
    val supportLaunchContext = androidx.compose.ui.platform.LocalContext.current
    val loadedSchool = state.context
    LaunchedEffect(openNotificationId, openNotificationDestination, allowSupportNotification, loadedSchool) {
        if (!supportNotification || !allowSupportNotification || loadedSchool == null) return@LaunchedEffect
        val parts = openNotificationDestination.orEmpty().split('|')
        if (parts.size == 3 && parts[1] == loadedSchool.schoolSlug &&
            parts[2] == com.clerk.api.Clerk.activeUser?.id &&
            "SUPPORT" in loadedSchool.staffModules && !openNotificationId.isNullOrBlank()) {
            com.schooldb.support.EmbeddedSupportActivity.open(supportLaunchContext, loadedSchool.schoolSlug, openNotificationId)
        }
        onNotificationOpened()
    }

    if (state.context?.role in setOf("PARENT", "STUDENT")) {
        FamilyDashboardScreen(
            refreshKey = refreshKey,
            onSwitchAccount = onSwitchAccount ?: viewModel::signOut,
            onSignOut = onSignOut ?: viewModel::signOut,
            openNotificationId = openNotificationId.takeUnless { supportNotification },
            openNotificationDestination = openNotificationDestination.takeUnless { supportNotification },
            onNotificationOpened = onNotificationOpened,
        )
        return
    }

    val adminContext = state.context
    if (
        adminContext != null &&
        adminContext.role in setOf("SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT", "RECEPTIONIST")
    ) {
        AdminDashboardScreen(
            school = adminContext,
            refreshKey = refreshKey,
            onSwitchAccount = onSwitchAccount ?: viewModel::signOut,
            onSignOut = onSignOut ?: viewModel::signOut,
            openNotificationId = openNotificationId.takeUnless { supportNotification },
            openNotificationDestination = openNotificationDestination.takeUnless { supportNotification },
            onNotificationOpened = onNotificationOpened,
        )
        return
    }

    if (
        state.context?.role == "TEACHER" &&
        state.dashboard != null
    ) {
        TeacherShell(
            state = state,
            snackbar = snackbar,
            teacherViewModel = viewModel,
            onSwitchAccount = onSwitchAccount ?: viewModel::signOut,
            openNotificationId = openNotificationId.takeUnless { supportNotification },
            openNotificationDestination = openNotificationDestination.takeUnless { supportNotification },
            onNotificationOpened = onNotificationOpened,
        )
    } else {
        state.attendanceSheet?.let { sheet ->
            AttendanceScreen(
                sheet = sheet,
                saving = state.saving,
                onStatusChange = viewModel::setStatus,
                onSave = viewModel::saveAttendance,
                onLock = viewModel::saveAndLockAttendance,
                onRequestUnlock = viewModel::requestUnlock,
                onBack = viewModel::closeAttendance,
                snackbar = snackbar,
            )
            return
        }
        TeacherHome(
            state = state,
            snackbar = snackbar,
            studentsEnabled = false,
            onRefresh = viewModel::refresh,
            onOpenAttendance = viewModel::openAttendance,
            onOpenDailyAttendance = viewModel::openDailyAttendance,
            onOpenStudents = {},
            onSwitchAccount = onSwitchAccount ?: viewModel::signOut,
        )
    }
}

@Composable
private fun TeacherShell(
    state: TeacherUiState,
    snackbar: SnackbarHostState,
    teacherViewModel: TeacherViewModel,
    onSwitchAccount: () -> Unit,
    openNotificationId: String?,
    openNotificationDestination: String?,
    onNotificationOpened: () -> Unit,
    noticeViewModel: NoticeViewModel = viewModel(),
) {
    val dashboard = state.dashboard ?: return
    val supportContext = androidx.compose.ui.platform.LocalContext.current
    val access = state.context?.teacherAccess ?: TeacherAccess()
    val canUseResults = access.exams && (access.results || access.marksEntry)
    val preferences by AppPreferences.state.collectAsStateWithLifecycle()
    var tab by rememberSaveable {
        mutableStateOf(
            if (preferences.startTab == StartTabPreference.ATTENDANCE && access.attendance) {
                TeacherTab.ATTENDANCE
            } else {
                TeacherTab.HOME
            },
        )
    }

    var moreScreen by rememberSaveable {
        mutableStateOf("MENU")
    }

    LaunchedEffect(access) {
        if (tab == TeacherTab.ATTENDANCE && !access.attendance) tab = TeacherTab.HOME
        if (tab == TeacherTab.HOMEWORK && !access.homework) tab = TeacherTab.HOME
        if (
            (moreScreen == "TIMETABLE" && !access.timetable) ||
            (moreScreen == "STUDENTS" && !access.students) ||
            (moreScreen == "RESULTS" && !canUseResults) ||
            (moreScreen == "IMPROVEMENT" && !access.results)
        ) {
            moreScreen = "MENU"
        }
    }
    val activeMoreScreen = when {
        moreScreen == "TIMETABLE" && !access.timetable -> "MENU"
        moreScreen == "STUDENTS" && !access.students -> "MENU"
        moreScreen == "RESULTS" && !canUseResults -> "MENU"
        moreScreen == "IMPROVEMENT" && !access.results -> "MENU"
        else -> moreScreen
    }

    BackHandler(enabled = tab != TeacherTab.HOME || activeMoreScreen != "MENU") {
        if (tab == TeacherTab.MORE && activeMoreScreen != "MENU") {
            moreScreen = "MENU"
        } else {
            tab = TeacherTab.HOME
            moreScreen = "MENU"
        }
    }

    val noticeState by noticeViewModel.uiState.collectAsStateWithLifecycle()

    LaunchedEffect(Unit) {
        if (openNotificationId.isNullOrBlank()) {
            withFrameNanos { }
            delay(100)
            noticeViewModel.refresh()
        }
    }

    LaunchedEffect(openNotificationId, openNotificationDestination) {
        if (!openNotificationId.isNullOrBlank()) {
            when (openNotificationDestination?.substringBefore('|')?.uppercase()) {
                "ATTENDANCE", "ATTENDANCE_SUMMARY" -> if (access.attendance) tab = TeacherTab.ATTENDANCE
                "HOMEWORK" -> if (access.homework) tab = TeacherTab.HOMEWORK
                "EXAM", "RESULTS" -> if (canUseResults) {
                    tab = TeacherTab.MORE
                    moreScreen = "RESULTS"
                }
                else -> {
                    tab = TeacherTab.NOTICES
                    noticeViewModel.refresh()
                }
            }
            onNotificationOpened()
        }
    }

    state.attendanceSheet?.let { sheet ->
        AttendanceScreen(
            sheet = sheet,
            saving = state.saving,
            onStatusChange = teacherViewModel::setStatus,
            onSave = teacherViewModel::saveAttendance,
            onLock = teacherViewModel::saveAndLockAttendance,
            onRequestUnlock = teacherViewModel::requestUnlock,
            onBack = teacherViewModel::closeAttendance,
            snackbar = snackbar,
        )
        return
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        snackbarHost = {
            SnackbarHost(hostState = snackbar)
        },
        bottomBar = {
            SchoolDbBottomBar(
                selectedTab = tab,
                access = access,
                unreadNotices = if (preferences.showNoticeBadges) noticeState.unreadCount else 0,
                onTabSelected = {
                    tab = it
                    moreScreen = "MENU"
                },
            )
        },
    ) { padding ->

        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(bottom = padding.calculateBottomPadding()),
        ) {
            OfflineDataBanner()
            PendingSyncBanner()
            Box(Modifier.fillMaxWidth().weight(1f)) {
            when (tab) {
                TeacherTab.HOME -> {
                    TeacherHome(
                        state = state,
                        snackbar = snackbar,
                        showSnackbar = false,
                        studentsEnabled = access.students,
                        onRefresh = teacherViewModel::refresh,
                        onOpenAttendance = teacherViewModel::openAttendance,
                        onOpenDailyAttendance = teacherViewModel::openDailyAttendance,
                        onOpenStudents = {
                            tab = TeacherTab.MORE
                            moreScreen = "STUDENTS"
                        },
                        onSwitchAccount = onSwitchAccount,
                        quickActions = buildList {
                            if (access.attendance) add("Mark attendance" to { tab = TeacherTab.ATTENDANCE })
                            if (access.homework) add("Manage homework" to { tab = TeacherTab.HOMEWORK })
                            if (access.timetable) add("My timetable" to { tab = TeacherTab.MORE; moreScreen = "TIMETABLE" })
                            if (canUseResults) add("Exams & results" to { tab = TeacherTab.MORE; moreScreen = "RESULTS" })
                            if (access.students) add("My students" to { tab = TeacherTab.MORE; moreScreen = "STUDENTS" })
                            add("School notices" to { tab = TeacherTab.NOTICES })
                        },
                    )
                }

                TeacherTab.ATTENDANCE -> {
                    if (access.attendance) AttendanceHub(
                        dashboard = dashboard,
                        selectedDate = state.selectedAttendanceDate ?: dashboard.date,
                        historyItems = state.historyItems,
                        historyLoading = state.historyLoading,
                        historyError = state.historyError,
                        loading = state.loading,
                        onRefresh = {
                            val selected = state.selectedAttendanceDate
                            if (selected != null && selected != dashboard.date) {
                                teacherViewModel.selectAttendanceDate(selected)
                            } else {
                                teacherViewModel.refresh()
                            }
                        },
                        onSelectDate = teacherViewModel::selectAttendanceDate,
                        onOpenAttendance = teacherViewModel::openAttendance,
                        onOpenDailyAttendance = teacherViewModel::openDailyAttendance,
                        onOpenHistorySession = teacherViewModel::openHistorySession,
                    )
                }

                TeacherTab.HOMEWORK -> {
                    if (access.homework) HomeworkScreen(
                        showBack = false,
                        onBack = {
                            tab = TeacherTab.HOME
                        },
                    )
                }

                TeacherTab.NOTICES -> {
                    NoticeScreen(
                        noticeState,
                        noticeViewModel,
                    )
                }

                TeacherTab.MORE -> {
                    when (activeMoreScreen) {
                        "TIMETABLE" -> {
                            TeacherTimetableScreen(
                                dashboard = dashboard,
                                onBack = { moreScreen = "MENU" },
                            )
                        }

                        "STUDENTS" -> {
                            TeacherStudentsScreen(
                                dashboard = dashboard,
                                onBack = { moreScreen = "MENU" },
                            )
                        }

                        "RESULTS" -> {
                            ResultsScreen(
                                onBack = { moreScreen = "MENU" },
                                canEnterMarks = access.marksEntry,
                            )
                        }

                        "IMPROVEMENT" -> {
                            TeacherImprovementScreen(schoolSlug = state.context?.schoolSlug.orEmpty(), onBack = { moreScreen = "MENU" })
                        }

                        "PROFILE" -> {
                            ProfileScreen(
                                onBack = { moreScreen = "MENU" },
                            )
                        }

                        "SETTINGS" -> {
                            SettingsScreen(
                                onBack = { moreScreen = "MENU" },
                                onSignOut = teacherViewModel::signOut,
                            )
                        }

                        else -> {
                            TeacherMoreScreen(
                                access = access,
                                onOpenTimetable = { moreScreen = "TIMETABLE" },
                                onOpenStudents = { moreScreen = "STUDENTS" },
                                onOpenResults = { moreScreen = "RESULTS" },
                                onOpenImprovement = { moreScreen = "IMPROVEMENT" },
                                onOpenProfile = { moreScreen = "PROFILE" },
                                onOpenSettings = { moreScreen = "SETTINGS" },
                                onSwitchAccount = onSwitchAccount,
                                onOpenSupport = state.context?.takeIf { "SUPPORT" in it.staffModules }?.let { school ->
                                    { com.schooldb.support.EmbeddedSupportActivity.open(supportContext, school.schoolSlug) }
                                },
                            )
                        }
                    }
                }
            }
            }
        }
    }
}

/* ==========================================================================
   PREMIUM BOTTOM NAVIGATION
   ========================================================================== */

@Composable
private fun SchoolDbBottomBar(
    selectedTab: TeacherTab,
    access: TeacherAccess,
    unreadNotices: Int,
    onTabSelected: (TeacherTab) -> Unit,
) {
    val items = buildList {
        add(TeacherNavItem(TeacherTab.HOME, "Home", Lucide.House))
        if (access.attendance) {
            add(TeacherNavItem(TeacherTab.ATTENDANCE, "Attendance", Lucide.CalendarCheck))
        }
        if (access.homework) {
            add(TeacherNavItem(TeacherTab.HOMEWORK, "Homework", Lucide.ClipboardCheck))
        }
        add(TeacherNavItem(TeacherTab.NOTICES, "Notices", Lucide.Bell))
        add(TeacherNavItem(TeacherTab.MORE, "More", Lucide.LayoutGrid))
    }

    WorkspaceNavigation(
        destinations = items.map {
            WorkspaceDestination(
                key = it.tab,
                label = it.label,
                icon = it.icon,
                badge = if (it.tab == TeacherTab.NOTICES) unreadNotices else 0,
                activeIcon = com.schooldb.mobile.ui.SchoolDbNavIcons.filledFor(it.label, it.icon),
            )
        },
        selected = selectedTab, onSelect = onTabSelected,
    )
}

/* ==========================================================================
   MORE
   ========================================================================== */

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun TeacherMoreScreen(
    access: TeacherAccess,
    onOpenTimetable: () -> Unit,
    onOpenStudents: () -> Unit,
    onOpenResults: () -> Unit,
    onOpenImprovement: () -> Unit,
    onOpenProfile: () -> Unit,
    onOpenSettings: () -> Unit,
    onSwitchAccount: () -> Unit,
    onOpenSupport: (() -> Unit)? = null,
) {
    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            WorkspacePageHeader(
                title = {
                    Column {
                        Text("More", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurface)
                        Text("Teaching tools & account", style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                },
                navigationIcon = {},
            )
        },
    ) { padding ->

        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            contentPadding = PaddingValues(
                horizontal = 16.dp,
                vertical = 12.dp,
            ),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {

            item {
                MoreSectionTitle("TEACHING")
            }

            item {
                MoreMenuCard {
                    if (access.timetable) {
                        MoreMenuItem(
                            icon = Icons.Outlined.Schedule,
                            title = "My Timetable",
                            subtitle = "View your teaching schedule",
                            onClick = onOpenTimetable,
                        )
                    }
                    val canUseResults = access.exams && (access.results || access.marksEntry)
                    if (access.timetable && (access.students || canUseResults)) SchoolDbMenuDivider()

                    if (access.students) {
                        MoreMenuItem(
                            icon = Icons.Outlined.School,
                            title = "My Students",
                            subtitle = "Students from your classes",
                            onClick = onOpenStudents,
                        )
                    }
                    if (access.students && canUseResults) SchoolDbMenuDivider()

                    if (canUseResults) {
                        MoreMenuItem(
                            icon = Icons.AutoMirrored.Outlined.FactCheck,
                            title = if (access.marksEntry) "Results & Marks" else "Results",
                            subtitle = if (access.marksEntry) "Enter and review student marks" else "Review assigned student results",
                            onClick = onOpenResults,
                        )
                    }
                    if (access.results) {
                        SchoolDbMenuDivider()
                        MoreMenuItem(icon = Lucide.TrendingUp, title = "Academic improvement", subtitle = "Assigned learning plans and parent contact", onClick = onOpenImprovement)
                    }
                    if (onOpenSupport != null) {
                        SchoolDbMenuDivider()
                        MoreMenuItem(icon = Lucide.LifeBuoy, title = "Support Desk", subtitle = "School support tickets and updates", onClick = onOpenSupport)
                    }
                    if (!access.timetable && !access.students && !canUseResults && !access.results && onOpenSupport == null) {
                        Text(
                            text = "No additional teaching tools are enabled for this account.",
                            modifier = Modifier.fillMaxWidth().padding(18.dp),
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            fontSize = 12.sp,
                        )
                    }
                }
            }

            item {
                MoreSectionTitle("ACCOUNT")
            }

            item {
                MoreMenuCard {
                    MoreMenuItem(
                        icon = Icons.Default.Groups,
                        title = "Switch account or role",
                        subtitle = "Choose another profile linked to your number",
                        onClick = onSwitchAccount,
                    )

                    SchoolDbMenuDivider()

                    MoreMenuItem(
                        icon = Icons.Outlined.Person,
                        title = "My Profile",
                        subtitle = "Personal and teacher information",
                        onClick = onOpenProfile,
                    )

                    SchoolDbMenuDivider()

                    MoreMenuItem(
                        icon = Icons.Outlined.Settings,
                        title = "Settings",
                        subtitle = "App preferences",
                        onClick = onOpenSettings,
                    )
                }
            }

            item {
                Spacer(
                    modifier = Modifier.height(8.dp),
                )
            }
        }
    }
}

@Composable
private fun TeacherTimetableScreen(
    dashboard: TeacherDashboard,
    onBack: () -> Unit,
) {
    val indigo = androidx.compose.material3.MaterialTheme.colorScheme.primary
    Scaffold(
        containerColor = SchoolDbBackground,
        topBar = {
            WorkspacePageHeader(
                title = {
                    Column {
                        Text("My Timetable", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = SchoolDbSlate900)
                        Text(dashboard.schoolName, style = MaterialTheme.typography.labelMedium, color = SchoolDbSlate500, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                },
                navigationIcon = {
                    SchoolDbHeaderAction(onClick = onBack, modifier = Modifier.size(40.dp)) {
                        Icon(Lucide.ArrowLeft, contentDescription = "Back", tint = SchoolDbSlate900, modifier = Modifier.size(20.dp))
                    }
                },
            )
        },
    ) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    color = indigo.copy(alpha = 0.08f),
                    border = BorderStroke(1.dp, indigo.copy(alpha = 0.22f)),
                    shadowElevation = 0.dp,
                    tonalElevation = 0.dp,
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Surface(
                            modifier = Modifier.size(40.dp),
                            shape = RoundedCornerShape(12.dp),
                            color = indigo.copy(alpha = 0.14f),
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(Lucide.Clock, contentDescription = null, tint = indigo, modifier = Modifier.size(20.dp))
                            }
                        }
                        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                text = "${dashboard.day.lowercase().replaceFirstChar(Char::uppercase)} · ${dashboard.date}",
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                                color = SchoolDbSlate900,
                            )
                            Text(
                                text = "${dashboard.periods.size} ${if (dashboard.periods.size == 1) "class" else "classes"} scheduled",
                                style = MaterialTheme.typography.bodySmall,
                                color = SchoolDbSlate500,
                            )
                        }
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = indigo.copy(alpha = 0.14f),
                        ) {
                            Text(
                                text = "TODAY",
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                color = indigo,
                                maxLines = 1,
                                softWrap = false,
                            )
                        }
                    }
                }
            }

            if (dashboard.periods.isEmpty()) {
                item {
                    WorkspaceCard(Modifier.fillMaxWidth()) {
                        Column(
                            modifier = Modifier.fillMaxWidth().padding(28.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Surface(
                                modifier = Modifier.size(48.dp),
                                shape = RoundedCornerShape(14.dp),
                                color = indigo.copy(alpha = 0.10f),
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(Lucide.CalendarClock, contentDescription = null, tint = indigo, modifier = Modifier.size(22.dp))
                                }
                            }
                            Text("No classes assigned for today", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = SchoolDbSlate900)
                            Text("Your assigned teaching periods will appear here.", style = MaterialTheme.typography.bodySmall, color = SchoolDbSlate500, textAlign = TextAlign.Center)
                        }
                    }
                }
            } else {
                items(items = dashboard.periods, key = { it.timetableId }) { period ->
                    WorkspaceCard(Modifier.fillMaxWidth()) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(14.dp),
                        ) {
                            Surface(
                                modifier = Modifier.width(82.dp),
                                shape = RoundedCornerShape(12.dp),
                                color = indigo.copy(alpha = 0.10f),
                            ) {
                                Column(
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 10.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    verticalArrangement = Arrangement.spacedBy(2.dp),
                                ) {
                                    Text(
                                        text = period.periodName,
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.Bold,
                                        color = indigo,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    Text(
                                        text = period.startTime,
                                        style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                                        color = SchoolDbSlate500,
                                        maxLines = 1,
                                    )
                                }
                            }
                            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                Text(
                                    text = period.subjectName,
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = SchoolDbSlate900,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Text(
                                    text = "${period.className} · Section ${period.sectionName}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = SchoolDbSlate500,
                                )
                                Text(
                                    text = "Until ${period.endTime}",
                                    style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                                    color = SchoolDbSlate400,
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
private fun MoreSectionTitle(title: String) = WorkspaceHeading(title, divider = true)

@Composable
private fun MoreMenuCard(content: @Composable ColumnScope.() -> Unit) =
    WorkspaceCard(Modifier.fillMaxWidth(), content)

@Composable
private fun MoreMenuItem(icon: ImageVector, title: String, subtitle: String, onClick: () -> Unit) =
    WorkspaceActionRow(icon, title, subtitle, onClick)

@Composable
private fun SchoolDbMenuDivider() {
    HorizontalDivider(
        color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.65f),
    )
}

/* ==========================================================================
   ATTENDANCE HUB
   ========================================================================== */

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun AttendanceHub(
    dashboard: TeacherDashboard,
    selectedDate: String,
    historyItems: List<AttendanceHistoryItem>,
    historyLoading: Boolean,
    historyError: String?,
    loading: Boolean,
    onRefresh: () -> Unit,
    onSelectDate: (String) -> Unit,
    onOpenAttendance: (TeachingPeriod) -> Unit,
    onOpenDailyAttendance: (DailyAttendanceTarget) -> Unit,
    onOpenHistorySession: (AttendanceHistoryItem) -> Unit,
) {
    val today = remember(dashboard.date) { runCatching { java.time.LocalDate.parse(dashboard.date) }.getOrNull() }
    val activeDate = remember(selectedDate) { runCatching { java.time.LocalDate.parse(selectedDate) }.getOrNull() ?: today }
    val isToday = selectedDate == dashboard.date
    val isLight = MaterialTheme.colorScheme.background.luminance() > 0.5f
    val surface = MaterialTheme.colorScheme.surface
    val cobalt = if (isLight) androidx.compose.material3.MaterialTheme.colorScheme.primary else androidx.compose.material3.MaterialTheme.colorScheme.primary
    val emerald = if (isLight) Color(0xFF059669) else Color(0xFF34D399)
    val rose = if (isLight) Color(0xFFDC2626) else Color(0xFFF87171)
    val amber = if (isLight) Color(0xFFD97706) else Color(0xFFFBBF24)
    var showDatePicker by rememberSaveable { mutableStateOf(false) }

    if (showDatePicker && today != null) {
        val initialMillis = (activeDate ?: today).atStartOfDay(java.time.ZoneOffset.UTC).toInstant().toEpochMilli()
        val maxMillis = today.atStartOfDay(java.time.ZoneOffset.UTC).toInstant().toEpochMilli()
        val datePickerState = rememberDatePickerState(
            initialSelectedDateMillis = initialMillis,
            selectableDates = object : SelectableDates {
                override fun isSelectableDate(utcTimeMillis: Long): Boolean = utcTimeMillis <= maxMillis
            },
        )
        DatePickerDialog(
            onDismissRequest = { showDatePicker = false },
            confirmButton = {
                TextButton(
                    onClick = {
                        datePickerState.selectedDateMillis?.let { millis ->
                            val picked = java.time.Instant.ofEpochMilli(millis)
                                .atZone(java.time.ZoneOffset.UTC)
                                .toLocalDate()
                                .toString()
                            onSelectDate(picked)
                        }
                        showDatePicker = false
                    },
                ) {
                    Text("View date", fontWeight = FontWeight.SemiBold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showDatePicker = false }) { Text("Cancel") }
            },
        ) {
            DatePicker(state = datePickerState)
        }
    }

    val daySubtitle = remember(activeDate, dashboard.day) {
        activeDate?.let {
            val dayName = it.dayOfWeek.name.lowercase().replaceFirstChar(Char::uppercase)
            "$dayName · $it"
        } ?: "${dashboard.day.lowercase().replaceFirstChar(Char::uppercase)} · $selectedDate"
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            WorkspacePageHeader(
                title = {
                    Column {
                        Text("Attendance", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = SchoolDbSlate900)
                        Text(
                            daySubtitle,
                            style = MaterialTheme.typography.labelMedium,
                            color = SchoolDbSlate500,
                        )
                    }
                },
                navigationIcon = {},
                actions = {
                    SchoolDbHeaderAction(
                        onClick = { showDatePicker = true },
                        modifier = Modifier.size(40.dp),
                    ) {
                        Icon(
                            Lucide.Calendar,
                            contentDescription = "Pick date",
                            tint = cobalt,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                    SchoolDbHeaderAction(onClick = onRefresh, enabled = !loading && !historyLoading, modifier = Modifier.size(40.dp)) {
                        Icon(
                            Lucide.RefreshCw,
                            contentDescription = "Refresh",
                            tint = if (loading || historyLoading) SchoolDbSlate400 else SchoolDbSlate900,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                },
            )
        },
    ) { padding ->
        PullToRefreshBox(
            isRefreshing = loading || historyLoading,
            onRefresh = onRefresh,
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
        ) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    color = surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        IconButton(
                            onClick = { activeDate?.minusDays(1)?.let { onSelectDate(it.toString()) } },
                            enabled = activeDate != null,
                        ) {
                            Icon(Lucide.ChevronLeft, contentDescription = "Previous day", tint = SchoolDbSlate900, modifier = Modifier.size(19.dp))
                        }

                        Surface(
                            onClick = { showDatePicker = true },
                            shape = RoundedCornerShape(10.dp),
                            color = androidx.compose.ui.graphics.lerp(surface, cobalt, if (isLight) 0.08f else 0.18f),
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(7.dp),
                            ) {
                                Icon(Lucide.Calendar, contentDescription = null, tint = cobalt, modifier = Modifier.size(15.dp))
                                Text(
                                    text = if (isToday) "Today · $selectedDate" else selectedDate,
                                    style = MaterialTheme.typography.labelLarge.copy(fontFeatureSettings = "tnum"),
                                    fontWeight = FontWeight.Bold,
                                    color = cobalt,
                                )
                            }
                        }

                        IconButton(
                            onClick = {
                                if (activeDate != null && today != null && activeDate.isBefore(today)) {
                                    onSelectDate(activeDate.plusDays(1).toString())
                                }
                            },
                            enabled = activeDate != null && today != null && activeDate.isBefore(today),
                        ) {
                            Icon(
                                Lucide.ChevronRight,
                                contentDescription = "Next day",
                                tint = if (activeDate != null && today != null && activeDate.isBefore(today)) SchoolDbSlate900 else SchoolDbSlate400.copy(alpha = 0.45f),
                                modifier = Modifier.size(19.dp),
                            )
                        }
                    }
                }
            }

            if (!isToday) {
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = "Records for $selectedDate",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                        )
                        TextButton(onClick = { onSelectDate(dashboard.date) }) {
                            Text("Back to today", fontWeight = FontWeight.SemiBold)
                        }
                    }
                }

                when {
                    historyLoading -> {
                        item {
                            WorkspaceCard(Modifier.fillMaxWidth()) {
                                com.schooldb.mobile.ui.WorkspaceListSkeletonCard(rows = 3)
                            }
                        }
                    }

                    historyError != null -> {
                        item {
                            WorkspaceCard(Modifier.fillMaxWidth()) {
                                Column(
                                    modifier = Modifier.fillMaxWidth().padding(22.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    verticalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    Text(historyError, color = rose, style = MaterialTheme.typography.bodyMedium, textAlign = TextAlign.Center)
                                    OutlinedButton(onClick = onRefresh) { Text("Try again") }
                                }
                            }
                        }
                    }

                    historyItems.isEmpty() -> {
                        item {
                            AttendanceInfoCard(
                                "No attendance was recorded for your assigned classes on $selectedDate.",
                            )
                        }
                    }

                    else -> {
                        items(items = historyItems, key = { "hist-${it.sessionId}" }) { item ->
                            val pct = if (item.totalStudents > 0) (item.present * 100) / item.totalStudents else 0
                            val pctTone = when {
                                pct >= 85 -> emerald
                                pct >= 70 -> amber
                                else -> rose
                            }
                            val title = when (item.sessionType) {
                                "PERIOD" -> item.subjectName ?: item.periodName ?: "Period attendance"
                                "MORNING" -> "Morning register"
                                "AFTERNOON" -> "Afternoon register"
                                else -> "Daily register"
                            }
                            WorkspaceCard(Modifier.fillMaxWidth()) {
                                Column(
                                    modifier = Modifier.fillMaxWidth().padding(16.dp),
                                    verticalArrangement = Arrangement.spacedBy(12.dp),
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                                    ) {
                                        com.schooldb.mobile.ui.PremiumIconBadge(
                                            icon = if (item.locked) Lucide.Lock else Lucide.CalendarCheck,
                                            accent = if (item.locked) emerald else amber,
                                            size = 40.dp,
                                            iconSize = 18.dp,
                                            cornerRadius = 11.dp,
                                        )
                                        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                            Text(
                                                text = title,
                                                style = MaterialTheme.typography.labelMedium,
                                                color = cobalt,
                                                fontWeight = FontWeight.SemiBold,
                                            )
                                            Text(
                                                text = "${item.className} · Section ${item.sectionName}" +
                                                    (item.periodName?.let { " · $it" } ?: ""),
                                                style = MaterialTheme.typography.titleMedium,
                                                fontWeight = FontWeight.Bold,
                                                color = SchoolDbSlate900,
                                            )
                                        }
                                        Surface(
                                            shape = RoundedCornerShape(999.dp),
                                            color = androidx.compose.ui.graphics.lerp(surface, if (item.locked) emerald else amber, if (isLight) 0.12f else 0.22f),
                                        ) {
                                            Text(
                                                text = if (item.locked) "Locked" else "Unlocked",
                                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                                style = MaterialTheme.typography.labelSmall,
                                                fontWeight = FontWeight.Bold,
                                                color = if (item.locked) emerald else amber,
                                            )
                                        }
                                    }

                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Text(
                                            text = buildString {
                                                append("${item.totalStudents} total · ${item.present} present · ${item.absent} absent")
                                                if (item.late > 0) append(" · ${item.late} late")
                                                if (item.leave > 0) append(" · ${item.leave} leave")
                                            },
                                            style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                                            color = SchoolDbSlate500,
                                            modifier = Modifier.weight(1f),
                                        )
                                        Surface(
                                            shape = RoundedCornerShape(999.dp),
                                            color = androidx.compose.ui.graphics.lerp(surface, pctTone, if (isLight) 0.11f else 0.22f),
                                        ) {
                                            Text(
                                                text = "$pct%",
                                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                                                style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                                                fontWeight = FontWeight.Bold,
                                                color = pctTone,
                                            )
                                        }
                                    }

                                    OutlinedButton(
                                        onClick = { onOpenHistorySession(item) },
                                        modifier = Modifier.fillMaxWidth().height(44.dp),
                                        shape = RoundedCornerShape(11.dp),
                                        border = BorderStroke(1.dp, cobalt.copy(alpha = 0.35f)),
                                    ) {
                                        Icon(
                                            if (item.locked) Lucide.Lock else Lucide.Users,
                                            contentDescription = null,
                                            tint = cobalt,
                                            modifier = Modifier.size(16.dp),
                                        )
                                        Spacer(Modifier.width(7.dp))
                                        Text(
                                            text = if (item.locked) "View attendance" else "Open attendance",
                                            color = cobalt,
                                            fontWeight = FontWeight.SemiBold,
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            } else when (dashboard.attendanceMode) {

                "ONCE_DAILY" -> {
                    item {
                        Text(
                            text = "Daily attendance",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold,
                        )
                    }

                    if (dashboard.dailyTargets.isEmpty()) {
                        item {
                            AttendanceInfoCard(
                                "No class or section is assigned to your teacher account.",
                            )
                        }
                    } else {
                        items(
                            items = dashboard.dailyTargets,
                            key = {
                                "attendance-${it.classId}-${it.sectionId}-${it.sessionType}"
                            },
                        ) { target ->
                            DailyAttendanceCard(
                                target = target,
                                onOpenAttendance = onOpenDailyAttendance,
                            )
                        }
                    }
                }

                "EVERY_PERIOD" -> {
                    item {
                        Text(
                            text = "Period attendance",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold,
                        )
                    }

                    if (dashboard.periods.isEmpty()) {
                        item {
                            AttendanceInfoCard(
                                "There are no timetable periods assigned today.",
                            )
                        }
                    } else {
                        items(
                            items = dashboard.periods,
                            key = {
                                "attendance-${it.timetableId}"
                            },
                        ) { period ->
                            PeriodCard(
                                period = period,
                                attendanceEnabled = true,
                                onOpenAttendance = onOpenAttendance,
                            )
                        }
                    }
                }

                "MORNING_AFTERNOON" -> {
                    item {
                        Text(
                            text = "Morning & afternoon attendance",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold,
                        )
                    }

                    if (dashboard.dailyTargets.isEmpty()) {
                        item {
                            AttendanceInfoCard(
                                "No class or section is assigned to your teacher account.",
                            )
                        }
                    } else {
                        items(
                            items = dashboard.dailyTargets,
                            key = {
                                "attendance-${it.classId}-${it.sectionId}-${it.sessionType}"
                            },
                        ) { target ->
                            DailyAttendanceCard(
                                target = target,
                                onOpenAttendance = onOpenDailyAttendance,
                            )
                        }
                    }
                }

                else -> {
                    item {
                        AttendanceInfoCard(
                            "No active attendance mode is configured.",
                        )
                    }
                }
            }
        }
        }
    }
}

@Composable
private fun AttendanceInfoCard(
    message: String,
) {
    val indigo = androidx.compose.material3.MaterialTheme.colorScheme.primary
    WorkspaceCard(Modifier.fillMaxWidth()) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Surface(
                modifier = Modifier.size(44.dp),
                shape = RoundedCornerShape(12.dp),
                color = indigo.copy(alpha = 0.10f),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(Lucide.CalendarCheck, contentDescription = null, tint = indigo, modifier = Modifier.size(20.dp))
                }
            }
            Text(
                text = message,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
            )
        }
    }
}

/* ==========================================================================
   TEACHER HOME
   ========================================================================== */

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun TeacherHome(
    state: TeacherUiState,
    snackbar: SnackbarHostState,
    studentsEnabled: Boolean,
    onRefresh: () -> Unit,
    onOpenAttendance: (TeachingPeriod) -> Unit,
    onOpenDailyAttendance: (DailyAttendanceTarget) -> Unit,
    onOpenStudents: () -> Unit,
    onSwitchAccount: () -> Unit,
    quickActions: List<Pair<String, () -> Unit>> = emptyList(),
    showSnackbar: Boolean = true,
) {
    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        snackbarHost = {
            if (showSnackbar) {
                SnackbarHost(
                    hostState = snackbar,
                )
            }
        },
        topBar = {
            SchoolDbRoleHeader(
                schoolName = state.dashboard?.schoolName ?: state.context?.schoolName ?: "SchoolDB",
                schoolLogoUrl = state.context?.schoolLogoUrl,
                title = when {
                    state.error != null && state.dashboard == null -> "Dashboard unavailable"
                    state.loading && state.dashboard == null -> "Loading your dashboard"
                    state.dashboard != null -> "Today’s teaching overview"
                    else -> "Teaching dashboard"
                },
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    SchoolDbHeaderAction(onClick = onRefresh) {
                        Icon(Icons.Default.Refresh, contentDescription = "Refresh",
                            tint = if (state.loading) SchoolDbSlate400 else SchoolDbSlate900,
                            modifier = Modifier.size(20.dp))
                    }
                    Spacer(Modifier.width(9.dp))
                    Surface(onClick = onSwitchAccount, modifier = Modifier.size(42.dp),
                        shape = CircleShape, color = Color.Transparent) {
                        StudentAvatar(
                            name = state.context?.userName ?: state.dashboard?.teacherName.orEmpty(),
                            imageUrl = state.context?.imageUrl,
                            size = 42.dp,
                            backgroundColor = SchoolDbIndigo,
                            contentColor = Color.White,
                        )
                    }
                }
            }
        },
    ) { padding ->

        when {
            state.loading && state.dashboard == null -> {
                LoadingPage(
                    modifier = Modifier.padding(padding),
                )
            }

            state.error != null && state.dashboard == null -> {
                ErrorPage(
                    message = state.error,
                    onRetry = onRefresh,
                    modifier = Modifier.padding(padding),
                )
            }

            state.context != null &&
                state.context.role != "TEACHER" -> {
                RoleHome(
                    context = state.context,
                    modifier = Modifier.padding(padding),
                )
            }

            state.dashboard == null -> {
                ErrorPage(
                    message = "Your teacher profile could not be loaded.",
                    onRetry = onRefresh,
                    modifier = Modifier.padding(padding),
                )
            }

            else -> {
                PullToRefreshBox(
                    isRefreshing = state.loading,
                    onRefresh = onRefresh,
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding),
                ) {
                    DashboardContent(
                        dashboard = state.dashboard,
                        attendanceEnabled = state.context?.teacherAccess?.attendance == true,
                        studentsEnabled = studentsEnabled,
                        loading = state.loading,
                        onOpenAttendance = onOpenAttendance,
                        onOpenDailyAttendance = onOpenDailyAttendance,
                        onOpenStudents = onOpenStudents,
                        quickActions = quickActions,
                        modifier = Modifier.fillMaxSize(),
                    )
                }
            }
        }
    }
}

/* ==========================================================================
   NON-TEACHER PLACEHOLDER
   ========================================================================== */

@Composable
private fun RoleHome(
    context: MobileContext,
    modifier: Modifier = Modifier,
) {
    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(18.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {

        item {
            val colors = MaterialTheme.colorScheme
            val isLight = colors.surface.luminance() > 0.5f
            val heroGradient = Brush.linearGradient(
                if (isLight) {
                    listOf(colors.primary, androidx.compose.ui.graphics.lerp(colors.primary, colors.tertiary, 0.42f))
                } else {
                    listOf(
                        androidx.compose.ui.graphics.lerp(colors.surfaceContainerHigh, colors.primary, 0.28f),
                        androidx.compose.ui.graphics.lerp(colors.surfaceContainerHigh, colors.tertiary, 0.22f),
                    )
                },
            )
            val heroFg = if (isLight) colors.onPrimary else colors.onSurface
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(24.dp),
                color = Color.Transparent,
                shadowElevation = if (isLight) 4.dp else 0.dp,
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(heroGradient)
                        .padding(22.dp),
                ) {
                    Text(
                        text = "Welcome back,",
                        color = heroFg.copy(alpha = 0.8f),
                    )

                    Text(
                        text = context.userName,
                        color = heroFg,
                        style = MaterialTheme.typography.headlineSmall,
                        fontWeight = FontWeight.ExtraBold,
                    )

                    Spacer(
                        modifier = Modifier.height(12.dp),
                    )

                    Surface(
                        shape = CircleShape,
                        color = heroFg.copy(alpha = 0.16f),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Icon(
                                imageVector = Icons.Default.Person,
                                contentDescription = null,
                                modifier = Modifier.size(16.dp),
                                tint = heroFg,
                            )

                            Spacer(
                                modifier = Modifier.width(6.dp),
                            )

                            Text(
                                text = context.role.displayRole,
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                color = heroFg,
                            )
                        }
                    }
                }
            }
        }

        item {
            WorkspacePanel(
                colors = CardDefaults.cardColors(
                    containerColor = MaterialTheme.colorScheme.surface,
                ),
                shape = MaterialTheme.shapes.large,
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(20.dp),
                ) {
                    Text(
                        text = "Mobile access is ready",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                    )

                    Spacer(
                        modifier = Modifier.height(8.dp),
                    )

                    Text(
                        text =
                            "This first mobile workspace is built for teachers to view classes and record attendance.",
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )

                    Spacer(
                        modifier = Modifier.height(12.dp),
                    )

                    Text(
                        text =
                            "To test attendance, sign in with a phone number linked to an active Teacher account in ${context.schoolName}.",
                        color = MaterialTheme.colorScheme.primary,
                        fontWeight = FontWeight.SemiBold,
                    )
                }
            }
        }
    }
}

private val String.displayRole: String
    get() =
        lowercase()
            .split("_")
            .joinToString(" ") { word ->
                word.replaceFirstChar(Char::uppercase)
            }

/* ==========================================================================
   DASHBOARD
   ========================================================================== */

@Composable
private fun DashboardContent(
    dashboard: TeacherDashboard,
    attendanceEnabled: Boolean,
    studentsEnabled: Boolean,
    loading: Boolean,
    onOpenAttendance: (TeachingPeriod) -> Unit,
    onOpenDailyAttendance: (DailyAttendanceTarget) -> Unit,
    onOpenStudents: () -> Unit,
    quickActions: List<Pair<String, () -> Unit>> = emptyList(),
    modifier: Modifier = Modifier,
) {
    val dailyMode = attendanceEnabled &&
        (dashboard.attendanceMode == "ONCE_DAILY" ||
            dashboard.attendanceMode == "MORNING_AFTERNOON"
        )

    val assignedClassCount = dashboard.studentGroups.size
    val itemCount =
        if (dailyMode) {
            dashboard.dailyTargets.size
        } else if (dashboard.periods.isNotEmpty()) {
            dashboard.periods.size
        } else {
            assignedClassCount
        }

    val completed =
        if (dailyMode) {
            dashboard.dailyTargets.count {
                it.attendanceCount > 0 ||
                    it.attendanceLocked
            }
        } else {
            dashboard.periods.count {
                it.attendanceCount > 0 ||
                    it.attendanceLocked
            }
        }

    val totalRegisters = if (dailyMode) dashboard.dailyTargets.size else dashboard.periods.size
    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {

        item {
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
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(24.dp),
                color = Color.Transparent,
                border = BorderStroke(1.dp, heroFg.copy(alpha = if (isLight) 0.20f else 0.12f)),
                shadowElevation = if (isLight) 5.dp else 0.dp,
            ) {
                Box(Modifier.fillMaxWidth().background(heroGradient)) {
                    androidx.compose.foundation.Canvas(Modifier.matchParentSize()) {
                        drawCircle(
                            brush = Brush.radialGradient(
                                colors = listOf(Color.White.copy(alpha = if (isLight) 0.18f else 0.08f), Color.Transparent),
                                center = androidx.compose.ui.geometry.Offset(size.width * 0.90f, size.height * 0.15f),
                                radius = size.width * 0.55f,
                            ),
                            radius = size.width * 0.55f,
                            center = androidx.compose.ui.geometry.Offset(size.width * 0.90f, size.height * 0.15f),
                        )
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(18.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(14.dp),
                    ) {
                        Surface(
                            shape = CircleShape,
                            color = heroFg.copy(alpha = 0.16f),
                            border = BorderStroke(1.5.dp, heroFg.copy(alpha = 0.35f)),
                        ) {
                            StudentAvatar(
                                name = dashboard.teacherName,
                                imageUrl = null,
                                size = 50.dp,
                                backgroundColor = heroFg.copy(alpha = 0.16f),
                                contentColor = heroFg,
                            )
                        }
                        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                            Text(
                                text = "${dashboard.day.lowercase().replaceFirstChar(Char::uppercase)} · ${dashboard.date}",
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.SemiBold,
                                color = heroSubtle,
                            )
                            Text(
                                text = dashboard.teacherName,
                                style = MaterialTheme.typography.titleLarge,
                                fontWeight = FontWeight.ExtraBold,
                                color = heroFg,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            dashboard.academicYearName?.takeIf { it.isNotBlank() }?.let { year ->
                                Surface(
                                    shape = CircleShape,
                                    color = heroFg.copy(alpha = 0.16f),
                                    modifier = Modifier.padding(top = 2.dp),
                                ) {
                                    Text(
                                        text = year,
                                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 2.dp),
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = FontWeight.Bold,
                                        color = heroFg,
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
        item {
            Row(
                Modifier.fillMaxWidth().height(IntrinsicSize.Max),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                val classLabel = when {
                    dashboard.attendanceMode == "MORNING_AFTERNOON" -> "Registers"
                    dailyMode -> if (itemCount == 1) "Daily register" else "Daily registers"
                    dashboard.periods.isEmpty() && assignedClassCount > 0 -> "Assigned classes"
                    else -> "Classes"
                }
                val classDetail = if (dailyMode) {
                    dashboard.dailyTargets.singleOrNull()?.let { "${it.className} · ${it.sectionName}" }
                        ?: if (assignedClassCount > 0) "$assignedClassCount assigned classes" else null
                } else null
                WorkspaceMetric(
                    label = classLabel,
                    value = itemCount.toString(),
                    modifier = Modifier.weight(1f).fillMaxHeight(),
                    description = classDetail,
                    icon = Lucide.CalendarClock,
                )
                if (attendanceEnabled) {
                    val remaining = (totalRegisters - completed).coerceAtLeast(0)
                    WorkspaceMetric(
                        label = "Marked today",
                        value = "$completed/$totalRegisters",
                        modifier = Modifier.weight(1f).fillMaxHeight(),
                        description = if (totalRegisters == 0) "No registers" else if (remaining == 0) "All done" else "$remaining pending",
                        icon = Lucide.CalendarCheck,
                    )
                } else {
                    WorkspaceMetric("Academic year", dashboard.academicYearName ?: "—", Modifier.weight(1f).fillMaxHeight(), icon = Lucide.GraduationCap)
                }
            }
        }
        if (attendanceEnabled && totalRegisters > 0) {
            item {
                val progress = (completed.toFloat() / totalRegisters.toFloat()).coerceIn(0f, 1f)
                val remaining = (totalRegisters - completed).coerceAtLeast(0)
                val progressColor = if (remaining == 0) Color(0xFF059669) else androidx.compose.material3.MaterialTheme.colorScheme.primary
                WorkspaceCard(Modifier.fillMaxWidth()) {
                    Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Text("Today’s attendance progress", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurface)
                            Surface(
                                shape = RoundedCornerShape(999.dp),
                                color = androidx.compose.ui.graphics.lerp(MaterialTheme.colorScheme.surface, progressColor, 0.12f),
                                border = BorderStroke(1.dp, androidx.compose.ui.graphics.lerp(MaterialTheme.colorScheme.surface, progressColor, 0.24f)),
                            ) {
                                Text(
                                    if (remaining == 0) "All done" else "$remaining pending",
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 3.dp),
                                    style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                                    fontWeight = FontWeight.Bold,
                                    color = progressColor,
                                )
                            }
                        }
                        LinearProgressIndicator(
                            progress = { progress },
                            modifier = Modifier.fillMaxWidth().height(7.dp).clip(RoundedCornerShape(4.dp)),
                            color = progressColor,
                            trackColor = progressColor.copy(alpha = 0.14f),
                            strokeCap = StrokeCap.Round,
                            drawStopIndicator = {},
                        )
                    }
                }
            }
        }

        if (quickActions.isNotEmpty()) item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("Quick actions", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                quickActions.chunked(2).forEach { actions ->
                    Row(Modifier.fillMaxWidth().height(IntrinsicSize.Max), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        actions.forEach { (label, action) ->
                            val tileAccent = androidx.compose.material3.MaterialTheme.colorScheme.primary
                            val tileIcon = when {
                                label.contains("attendance", true) -> Lucide.CalendarCheck
                                label.contains("homework", true) -> Lucide.ClipboardCheck
                                label.contains("timetable", true) -> Lucide.CalendarClock
                                label.contains("exam", true) || label.contains("result", true) -> Lucide.BookOpenCheck
                                label.contains("student", true) -> Lucide.Users
                                else -> Lucide.Bell
                            }
                            Surface(
                                onClick = action,
                                modifier = Modifier.weight(1f).fillMaxHeight(),
                                shape = RoundedCornerShape(14.dp),
                                color = MaterialTheme.colorScheme.surface,
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 12.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                ) {
                                    com.schooldb.mobile.ui.PremiumIconBadge(
                                        icon = tileIcon,
                                        accent = tileAccent,
                                        size = 32.dp,
                                        iconSize = 16.dp,
                                        cornerRadius = 9.dp,
                                    )
                                    Text(label, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                }
                            }
                        }
                        if (actions.size == 1) Spacer(Modifier.weight(1f))
                    }
                }
            }
        }

        if (studentsEnabled) {
            item {
                StudentDirectoryCard(
                    classCount = assignedClassCount,
                    studentCount = dashboard.studentGroups.sumOf { it.students.size },
                    onClick = onOpenStudents,
                )
            }
        }

        if (dailyMode) {
            item {
                Column(
                    modifier = Modifier.padding(
                        top = 2.dp,
                    ),
                ) {
                    Text(
                        text = if (dashboard.attendanceMode == "MORNING_AFTERNOON") {
                            "Morning & afternoon attendance"
                        } else {
                            "Daily attendance"
                        },
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                    )

                    Text(
                        text = if (dashboard.attendanceMode == "MORNING_AFTERNOON") {
                            "Complete each register separately"
                        } else {
                            "Mark attendance once for the whole day"
                        },
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }

            if (dashboard.dailyTargets.isEmpty()) {
                item {
                    AttendanceInfoCard(
                        "No class or section is assigned to your teacher account.",
                    )
                }
            } else {
                items(
                    items = dashboard.dailyTargets,
                    key = {
                        "daily-${it.classId}-${it.sectionId}-${it.sessionType}"
                    },
                ) { target ->
                    DailyAttendanceCard(
                        target = target,
                        onOpenAttendance = onOpenDailyAttendance,
                    )
                }
            }
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Bottom,
            ) {

                Column {
                    Text(
                        text = "Today’s classes",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                    )

                    Text(
                        text =
                            "${dashboard.day.lowercase().replaceFirstChar(Char::uppercase)} · ${dashboard.date}",
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }


            }
        }

        if (dashboard.periods.isEmpty()) {
            item {
                EmptySchedule()
            }
        } else {
            items(
                items = dashboard.periods,
                key = {
                    it.timetableId
                },
            ) { period ->
                PeriodCard(
                    period = period,
                    attendanceEnabled = attendanceEnabled,
                    onOpenAttendance = onOpenAttendance,
                )
            }
        }

        item {
            Column(
                modifier = Modifier.padding(
                    top = 6.dp,
                ),
            ) {
                Text(
                    text = "Upcoming classes",
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold,
                )

                dashboard.upcoming?.let { upcoming ->
                    Text(
                        text =
                            "${upcoming.day.lowercase().replaceFirstChar(Char::uppercase)} · ${upcoming.date}",
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }

        dashboard.upcoming?.let { upcoming ->
            items(
                items = upcoming.periods,
                key = {
                    "upcoming-${it.timetableId}"
                },
            ) { period ->
                UpcomingPeriodCard(
                    period = period,
                )
            }
        } ?: item {
            WorkspaceCard(Modifier.fillMaxWidth()) {
                Text(
                    text = "No upcoming classes are assigned to your timetable.",
                    modifier = Modifier.fillMaxWidth().padding(20.dp),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = TextAlign.Center,
                )
            }
        }

        item {
            Spacer(modifier = Modifier.height(12.dp))
        }
    }
}

@Composable
private fun StudentDirectoryCard(
    classCount: Int,
    studentCount: Int,
    onClick: () -> Unit,
) {
    val indigo = androidx.compose.material3.MaterialTheme.colorScheme.primary
    WorkspaceCard(Modifier.fillMaxWidth().clickable(onClick = onClick)) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Surface(
                modifier = Modifier.size(44.dp),
                shape = RoundedCornerShape(12.dp),
                color = indigo.copy(alpha = 0.10f),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(Lucide.Users, contentDescription = null, tint = indigo, modifier = Modifier.size(20.dp))
                }
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    text = "My Students",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    color = SchoolDbSlate900,
                )
                Text(
                    text = "$studentCount students across $classCount assigned class${if (classCount == 1) "" else "es"}",
                    style = MaterialTheme.typography.bodySmall,
                    color = SchoolDbSlate500,
                )
            }
            Icon(Lucide.ChevronRight, contentDescription = null, tint = SchoolDbSlate400, modifier = Modifier.size(18.dp))
        }
    }
}

/* ==========================================================================
   DAILY ATTENDANCE CARD
   ========================================================================== */

@Composable
private fun DailyAttendanceCard(
    target: DailyAttendanceTarget,
    onOpenAttendance: (DailyAttendanceTarget) -> Unit,
) {
    val indigo = androidx.compose.material3.MaterialTheme.colorScheme.primary
    val green = Color(0xFF059669)
    val amber = Color(0xFFD97706)
    val (statusLabel, statusTone) = when {
        target.attendanceLocked -> "Locked" to green
        target.attendanceCount > 0 -> "Marked" to green
        else -> "Pending" to amber
    }
    WorkspaceCard(Modifier.fillMaxWidth()) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Surface(
                    modifier = Modifier.size(40.dp),
                    shape = RoundedCornerShape(12.dp),
                    color = indigo.copy(alpha = 0.10f),
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(Lucide.CalendarCheck, contentDescription = null, tint = indigo, modifier = Modifier.size(19.dp))
                    }
                }
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = when (target.sessionType) {
                            "MORNING" -> "Morning register"
                            "AFTERNOON" -> "Afternoon register"
                            else -> "Daily register"
                        },
                        style = MaterialTheme.typography.labelMedium,
                        color = indigo,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        text = "${target.className} · Section ${target.sectionName}",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = SchoolDbSlate900,
                    )
                }
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = statusTone.copy(alpha = 0.12f),
                ) {
                    Text(
                        text = statusLabel,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = statusTone,
                    )
                }
            }

            if (target.attendanceLocked) {
                OutlinedButton(
                    onClick = { onOpenAttendance(target) },
                    modifier = Modifier.fillMaxWidth().height(46.dp),
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                ) {
                    Icon(Lucide.Lock, contentDescription = null, tint = SchoolDbSlate900, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "View attendance",
                        color = SchoolDbSlate900,
                        fontWeight = FontWeight.SemiBold,
                    )
                }
            } else {
                Button(
                    onClick = { onOpenAttendance(target) },
                    modifier = Modifier.fillMaxWidth().height(46.dp),
                    shape = RoundedCornerShape(12.dp),
                ) {
                    Icon(Lucide.Users, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = if (target.attendanceCount > 0) {
                            "Edit ${target.sessionType.lowercase()} attendance"
                        } else {
                            "Take ${target.sessionType.lowercase()} attendance"
                        },
                        fontWeight = FontWeight.SemiBold,
                    )
                }
            }
        }
    }
}

/* ==========================================================================
   PERIOD CARDS
   ========================================================================== */

@Composable
private fun UpcomingPeriodCard(
    period: TeachingPeriod,
) {
    val indigo = androidx.compose.material3.MaterialTheme.colorScheme.primary
    WorkspaceCard(Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(14.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Surface(
                modifier = Modifier.width(78.dp),
                shape = RoundedCornerShape(12.dp),
                color = indigo.copy(alpha = 0.10f),
            ) {
                Column(
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 9.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(2.dp),
                ) {
                    Text(
                        text = period.periodName,
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        color = indigo,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        text = period.startTime,
                        style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                        color = SchoolDbSlate500,
                        maxLines = 1,
                    )
                }
            }
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    text = period.subjectName,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    color = SchoolDbSlate900,
                )
                Text(
                    text = "${period.className} · Section ${period.sectionName}",
                    style = MaterialTheme.typography.bodySmall,
                    color = SchoolDbSlate500,
                )
                Text(
                    text = "${period.startTime} – ${period.endTime}",
                    style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                    color = SchoolDbSlate400,
                )
            }
        }
    }
}

@Composable
private fun PeriodCard(
    period: TeachingPeriod,
    attendanceEnabled: Boolean,
    onOpenAttendance: (TeachingPeriod) -> Unit,
) {
    val indigo = androidx.compose.material3.MaterialTheme.colorScheme.primary
    val green = Color(0xFF059669)
    WorkspaceCard(Modifier.fillMaxWidth()) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top,
            ) {
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = period.subjectName,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = SchoolDbSlate900,
                    )
                    Text(
                        text = "${period.className} · Section ${period.sectionName}",
                        style = MaterialTheme.typography.bodySmall,
                        color = SchoolDbSlate500,
                    )
                    Row(
                        modifier = Modifier.padding(top = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp),
                    ) {
                        Icon(Lucide.Clock, contentDescription = null, tint = SchoolDbSlate400, modifier = Modifier.size(13.dp))
                        Text(
                            text = "${period.startTime} – ${period.endTime}",
                            style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                            color = SchoolDbSlate500,
                        )
                    }
                }
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = indigo.copy(alpha = 0.10f),
                ) {
                    Text(
                        text = period.periodName,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = indigo,
                    )
                }
            }

            if (!attendanceEnabled) {
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = indigo.copy(alpha = 0.10f),
                ) {
                    Text(
                        text = "Scheduled class",
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                        style = MaterialTheme.typography.labelSmall,
                        color = indigo,
                        fontWeight = FontWeight.SemiBold,
                    )
                }
            } else if (period.attendanceLocked) {
                OutlinedButton(
                    onClick = { onOpenAttendance(period) },
                    modifier = Modifier.fillMaxWidth().height(46.dp),
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                ) {
                    Icon(Lucide.Lock, contentDescription = null, tint = SchoolDbSlate900, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "View attendance",
                        color = SchoolDbSlate900,
                        fontWeight = FontWeight.SemiBold,
                    )
                }
            } else {
                Button(
                    onClick = { onOpenAttendance(period) },
                    modifier = Modifier.fillMaxWidth().height(46.dp),
                    shape = RoundedCornerShape(12.dp),
                ) {
                    Icon(Lucide.Users, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = if (period.attendanceCount > 0) "Edit attendance" else "Take attendance",
                        fontWeight = FontWeight.SemiBold,
                    )
                }
            }
        }
    }
}

/* ==========================================================================
   ATTENDANCE SCREEN
   ========================================================================== */

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun AttendanceScreen(
    sheet: AttendanceSheet,
    saving: Boolean,
    onStatusChange: (String, AttendanceStatus) -> Unit,
    onSave: () -> Unit,
    onLock: () -> Unit,
    onRequestUnlock: (String) -> Unit,
    onBack: () -> Unit,
    snackbar: SnackbarHostState,
) {
    var confirmLock by rememberSaveable(sheet.sessionId) { mutableStateOf(false) }
    var requestUnlockOpen by rememberSaveable(sheet.sessionId) { mutableStateOf(false) }
    var unlockReason by rememberSaveable(sheet.sessionId) { mutableStateOf("") }
    var confirmMarkAllAbsent by rememberSaveable(sheet.sessionId) { mutableStateOf(false) }
    var confirmDiscard by rememberSaveable(sheet.sessionId) { mutableStateOf(false) }
    var edited by rememberSaveable(sheet.sessionId) { mutableStateOf(false) }
    var search by rememberSaveable(sheet.sessionId) { mutableStateOf("") }
    var filter by rememberSaveable(sheet.sessionId) { mutableStateOf("ALL") }

    val isLight = MaterialTheme.colorScheme.background.luminance() > 0.5f
    val surface = MaterialTheme.colorScheme.surface
    val cobalt = if (isLight) androidx.compose.material3.MaterialTheme.colorScheme.primary else androidx.compose.material3.MaterialTheme.colorScheme.primary
    val emerald = if (isLight) Color(0xFF059669) else Color(0xFF34D399)
    val rose = if (isLight) Color(0xFFDC2626) else Color(0xFFF87171)
    val amber = if (isLight) Color(0xFFD97706) else Color(0xFFFBBF24)
    val sky = if (isLight) androidx.compose.material3.MaterialTheme.colorScheme.tertiary else Color(0xFF38BDF8)

    val totalCount = sheet.students.size
    val presentCount = sheet.students.count { it.status == AttendanceStatus.PRESENT }
    val absentCount = sheet.students.count { it.status == AttendanceStatus.ABSENT }
    val lateCount = sheet.students.count { it.status == AttendanceStatus.LATE }
    val leaveCount = sheet.students.count { it.status == AttendanceStatus.LEAVE }
    val exceptionCount = totalCount - presentCount
    val presentPct = if (totalCount > 0) (presentCount * 100) / totalCount else 0
    val pctTone = when {
        presentPct >= 85 -> emerald
        presentPct >= 70 -> amber
        else -> rose
    }

    val visible = filterAttendanceStudents(sheet.students, search, filter)
    val isLocked = sheet.locked
    val requestBack: () -> Unit = { if (!saving) { if (!isLocked && edited) confirmDiscard = true else onBack() } }
    BackHandler(enabled = true, onBack = requestBack)

    if (confirmDiscard) {
        SchoolDbPremiumDialog(
            onDismissRequest = { confirmDiscard = false },
            title = { Text("Leave without saving?") },
            text = { Text("Your unsaved attendance changes will be lost.") },
            confirmButton = {
                TextButton(onClick = { confirmDiscard = false; onBack() }) {
                    Text("Discard changes", color = rose, fontWeight = FontWeight.SemiBold)
                }
            },
            dismissButton = {
                TextButton(onClick = { confirmDiscard = false }) { Text("Keep editing") }
            },
        )
    }

    if (confirmMarkAllAbsent) {
        SchoolDbPremiumDialog(
            onDismissRequest = { confirmMarkAllAbsent = false },
            title = { Text("Mark all students absent?") },
            text = {
                Text("This will mark all $totalCount students in ${sheet.subtitle} as Absent until you save or change them.")
            },
            confirmButton = {
                Button(
                    onClick = {
                        confirmMarkAllAbsent = false
                        edited = true
                        sheet.students.forEach { student ->
                            if (student.status != AttendanceStatus.ABSENT) {
                                onStatusChange(student.studentId, AttendanceStatus.ABSENT)
                            }
                        }
                    },
                    colors = androidx.compose.material3.ButtonDefaults.buttonColors(containerColor = Color(0xFFDC2626), contentColor = Color.White),
                ) {
                    Text("Mark all absent")
                }
            },
            dismissButton = {
                TextButton(onClick = { confirmMarkAllAbsent = false }) { Text("Cancel") }
            },
        )
    }

    if (requestUnlockOpen) {
        SchoolDbPremiumDialog(
            onDismissRequest = { if (!saving) requestUnlockOpen = false },
            title = { Text("Request Principal approval") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Explain why this locked attendance register needs updating. The Principal or Super Admin will review and unlock it for correction.")
                    OutlinedTextField(
                        value = unlockReason,
                        onValueChange = { unlockReason = it.take(500) },
                        placeholder = { Text("Example: Student arrived late after assembly.") },
                        minLines = 3,
                        maxLines = 5,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val note = unlockReason.trim()
                        if (note.length >= 5) {
                            requestUnlockOpen = false
                            unlockReason = ""
                            onRequestUnlock(note)
                        }
                    },
                    enabled = !saving && unlockReason.trim().length >= 5,
                ) {
                    Text("Submit request")
                }
            },
            dismissButton = {
                TextButton(
                    onClick = { requestUnlockOpen = false },
                    enabled = !saving,
                ) {
                    Text("Cancel")
                }
            },
        )
    }

    if (confirmLock) {
        SchoolDbPremiumDialog(
            onDismissRequest = { if (!saving) confirmLock = false },
            title = { Text("Lock attendance and notify families?") },
            text = {
                Text(
                    "This saves and finalizes the register ($presentCount present · $absentCount absent" +
                        (if (lateCount > 0) " · $lateCount late" else "") +
                        (if (leaveCount > 0) " · $leaveCount leave" else "") +
                        "). Eligible families of $absentCount absent student${if (absentCount == 1) "" else "s"} will be notified. " +
                        "After locking, only a Super Admin or Principal can unlock it."
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        confirmLock = false
                        onLock()
                    },
                    enabled = !saving,
                ) {
                    Text("Lock & send alerts")
                }
            },
            dismissButton = {
                TextButton(
                    onClick = { confirmLock = false },
                    enabled = !saving,
                ) {
                    Text("Review")
                }
            },
        )
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        snackbarHost = {
            SnackbarHost(hostState = snackbar)
        },
        topBar = {
            WorkspacePageHeader(
                title = {
                    Column {
                        Text(
                            sheet.title,
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold,
                            color = SchoolDbSlate900,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Text(
                            sheet.subtitle,
                            style = MaterialTheme.typography.labelMedium,
                            color = SchoolDbSlate500,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                },
                navigationIcon = {
                    SchoolDbHeaderAction(onClick = requestBack, enabled = !saving, modifier = Modifier.size(40.dp)) {
                        Icon(
                            Lucide.ArrowLeft,
                            contentDescription = "Back",
                            tint = if (saving) SchoolDbSlate400 else SchoolDbSlate900,
                            modifier = Modifier.size(20.dp),
                        )
                    }
                },
                actions = {
                    if (totalCount > 0) {
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = MaterialTheme.colorScheme.surfaceContainer,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                        ) {
                            Text(
                                text = "$presentPct% present",
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                                style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                                fontWeight = FontWeight.SemiBold,
                                color = MaterialTheme.colorScheme.onSurface,
                                maxLines = 1,
                            )
                        }
                    }
                },
            )
        },
        bottomBar = {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                color = surface,
                shadowElevation = 4.dp,
            ) {
                Column(Modifier.fillMaxWidth().navigationBarsPadding()) {
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    if (totalCount > 0) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp, vertical = 8.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = buildString {
                                    append("$totalCount students · $presentCount present · $absentCount absent")
                                    if (lateCount > 0) append(" · $lateCount late")
                                    if (leaveCount > 0) append(" · $leaveCount leave")
                                },
                                style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f),
                            )
                            if (edited) {
                                Surface(
                                    shape = RoundedCornerShape(999.dp),
                                    color = androidx.compose.ui.graphics.lerp(surface, amber, if (isLight) 0.12f else 0.24f),
                                    modifier = Modifier.padding(start = 8.dp),
                                ) {
                                    Text(
                                        text = "Unsaved",
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = FontWeight.Bold,
                                        color = amber,
                                    )
                                }
                            }
                        }
                        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        if (isLocked) {
                            OutlinedButton(
                                onClick = requestBack,
                                enabled = !saving,
                                modifier = Modifier.weight(if (sheet.unlockRequest == null) 0.42f else 1f).height(46.dp),
                                shape = RoundedCornerShape(12.dp),
                            ) {
                                Text(text = if (sheet.unlockRequest == null) "Close" else "Locked · Close", fontWeight = FontWeight.SemiBold)
                            }
                            if (sheet.unlockRequest == null) {
                                Button(
                                    onClick = { requestUnlockOpen = true },
                                    enabled = !saving,
                                    modifier = Modifier.weight(0.58f).height(46.dp),
                                    shape = RoundedCornerShape(12.dp),
                                ) {
                                    if (saving) {
                                        CircularProgressIndicator(
                                            modifier = Modifier.size(18.dp),
                                            color = MaterialTheme.colorScheme.onPrimary,
                                            strokeWidth = 2.dp,
                                        )
                                    } else {
                                        Text(text = "Request approval", fontWeight = FontWeight.SemiBold)
                                    }
                                }
                            }
                        } else {
                            OutlinedButton(
                                onClick = onSave,
                                enabled = !saving && totalCount > 0,
                                modifier = Modifier.weight(1f).height(46.dp),
                                shape = RoundedCornerShape(12.dp),
                            ) {
                                Text(text = "Save", fontWeight = FontWeight.SemiBold)
                            }

                            Button(
                                onClick = { confirmLock = true },
                                enabled = !saving && totalCount > 0,
                                modifier = Modifier.weight(1f).height(46.dp),
                                shape = RoundedCornerShape(12.dp),
                            ) {
                                if (saving) {
                                    CircularProgressIndicator(
                                        modifier = Modifier.size(18.dp),
                                        color = MaterialTheme.colorScheme.onPrimary,
                                        strokeWidth = 2.dp,
                                    )
                                } else {
                                    Icon(Lucide.Lock, contentDescription = null, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text(text = "Save & lock", fontWeight = FontWeight.SemiBold)
                                }
                            }
                        }
                    }
                }
            }
        },
    ) { padding ->

        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {

            if (isLocked) {
                item {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                        color = MaterialTheme.colorScheme.surfaceContainerLow,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                    ) {
                        Column(
                            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Icon(
                                    Lucide.Lock,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.size(15.dp),
                                )
                                Text(
                                    text = if (sheet.unlockRequest != null) {
                                        "Pending Principal approval"
                                    } else {
                                        "Locked · View only. Changes require Principal approval."
                                    },
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onSurface,
                                    fontWeight = FontWeight.SemiBold,
                                )
                            }
                            sheet.unlockRequest?.requestNote?.takeIf { it.isNotBlank() }?.let { note ->
                                Text(
                                    text = "Reason: $note",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }
                    }
                }
            }

            item {
                AttendanceSummary(
                    total = totalCount,
                    present = presentCount,
                    absent = absentCount,
                    late = lateCount,
                    leave = leaveCount,
                    isLight = isLight,
                    onMarkAllPresent = if (!isLocked && !saving && exceptionCount > 0) {
                        {
                            edited = true
                            sheet.students.forEach { student ->
                                if (student.status != AttendanceStatus.PRESENT) {
                                    onStatusChange(student.studentId, AttendanceStatus.PRESENT)
                                }
                            }
                        }
                    } else null,
                    onMarkAllAbsent = if (!isLocked && !saving && sheet.students.any { it.status != AttendanceStatus.ABSENT }) {
                        { confirmMarkAllAbsent = true }
                    } else null,
                )
            }

            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = search,
                        onValueChange = { search = it.take(100) },
                        placeholder = {
                            Text(
                                "Search name, roll or admission no.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        },
                        leadingIcon = {
                            Icon(
                                Lucide.Search,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.size(17.dp),
                            )
                        },
                        trailingIcon = if (search.isNotEmpty()) {
                            {
                                IconButton(onClick = { search = "" }, modifier = Modifier.size(32.dp)) {
                                    Icon(
                                        Lucide.X,
                                        contentDescription = "Clear search",
                                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                        modifier = Modifier.size(16.dp),
                                    )
                                }
                            }
                        } else null,
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = surface,
                            unfocusedContainerColor = surface,
                            focusedBorderColor = cobalt,
                            unfocusedBorderColor = MaterialTheme.colorScheme.outlineVariant,
                        ),
                        modifier = Modifier.fillMaxWidth(),
                    )

                    val filterChips = listOf(
                        Triple("ALL", "All", totalCount),
                        Triple("EXCEPTIONS", "Exceptions", exceptionCount),
                        Triple("PRESENT", "Present", presentCount),
                        Triple("ABSENT", "Absent", absentCount),
                        Triple("LATE", "Late", lateCount),
                        Triple("LEAVE", "Leave", leaveCount),
                    )
                    val activeChipBg = if (isLight) androidx.compose.material3.MaterialTheme.colorScheme.primary else androidx.compose.material3.MaterialTheme.colorScheme.primary
                    val activeChipFg = if (isLight) Color.White else Color(0xFF0F172A)
                    Row(
                        Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(7.dp),
                    ) {
                        filterChips.forEach { (key, label, count) ->
                            val selected = filter == key
                            Surface(
                                onClick = { filter = key },
                                shape = RoundedCornerShape(10.dp),
                                color = if (selected) activeChipBg else surface,
                                border = BorderStroke(
                                    1.dp,
                                    if (selected) activeChipBg else MaterialTheme.colorScheme.outlineVariant,
                                ),
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 11.dp, vertical = 7.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                ) {
                                    Text(
                                        text = label,
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                        color = if (selected) activeChipFg else MaterialTheme.colorScheme.onSurface,
                                    )
                                    Surface(
                                        shape = RoundedCornerShape(6.dp),
                                        color = if (selected) {
                                            activeChipFg.copy(alpha = 0.18f)
                                        } else {
                                            MaterialTheme.colorScheme.surfaceContainer
                                        },
                                    ) {
                                        Text(
                                            text = "$count",
                                            modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp),
                                            style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                                            fontWeight = FontWeight.SemiBold,
                                            color = if (selected) activeChipFg else MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                    }
                                }
                            }
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 2.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            "Showing ${visible.size} of $totalCount students",
                            style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        Text(
                            if (isLocked) "View only" else "Tap card to toggle P ↔ A",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }

                    if (visible.isEmpty()) {
                        WorkspaceCard(Modifier.fillMaxWidth()) {
                            Column(
                                modifier = Modifier.fillMaxWidth().padding(24.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                com.schooldb.mobile.ui.PremiumIconBadge(
                                    icon = Lucide.Search,
                                    accent = cobalt,
                                    size = 42.dp,
                                    iconSize = 19.dp,
                                    cornerRadius = 12.dp,
                                )
                                Text(
                                    "No matching students",
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.Bold,
                                )
                                Text(
                                    "Try another name, roll number, or filter.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    textAlign = TextAlign.Center,
                                )
                                TextButton(onClick = { search = ""; filter = "ALL" }) {
                                    Text("Clear filters", fontWeight = FontWeight.SemiBold)
                                }
                            }
                        }
                    }
                }
            }
            items(
                items = visible,
                key = { it.studentId },
            ) { student ->
                StudentAttendanceCard(
                    student = student,
                    isLight = isLight,
                    readOnly = isLocked,
                    onToggle = {
                        if (!isLocked && !saving) {
                            edited = true
                            val next = if (student.status == AttendanceStatus.PRESENT) {
                                AttendanceStatus.ABSENT
                            } else {
                                AttendanceStatus.PRESENT
                            }
                            onStatusChange(student.studentId, next)
                        }
                    },
                    onStatusChange = { studentId, status ->
                        if (!isLocked && !saving) {
                            edited = true
                            onStatusChange(studentId, status)
                        }
                    },
                )
            }
            item { Spacer(Modifier.height(6.dp)) }
        }
    }
}

/* ==========================================================================
   ATTENDANCE SUMMARY
   ========================================================================== */

@Composable
private fun AttendanceSummary(
    total: Int,
    present: Int,
    absent: Int,
    late: Int,
    leave: Int,
    isLight: Boolean,
    onMarkAllPresent: (() -> Unit)? = null,
    onMarkAllAbsent: (() -> Unit)? = null,
) {
    val surface = MaterialTheme.colorScheme.surface
    val other = late + leave
    val onSurface = MaterialTheme.colorScheme.onSurface
    val muted = MaterialTheme.colorScheme.onSurfaceVariant

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Max),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            AttendanceMetricTile("Total", total, Modifier.weight(1f).fillMaxHeight())
            AttendanceMetricTile("Present", present, Modifier.weight(1f).fillMaxHeight())
            AttendanceMetricTile("Absent", absent, Modifier.weight(1f).fillMaxHeight())
            AttendanceMetricTile(
                label = if (leave > 0 && late == 0) "Leave" else if (late > 0 && leave == 0) "Late" else "Late/Lv",
                count = other,
                modifier = Modifier.weight(1f).fillMaxHeight(),
            )
        }
        if (onMarkAllPresent != null || onMarkAllAbsent != null) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Surface(
                    onClick = { onMarkAllPresent?.invoke() },
                    enabled = onMarkAllPresent != null,
                    modifier = Modifier.weight(1f).height(40.dp),
                    shape = RoundedCornerShape(10.dp),
                    color = if (onMarkAllPresent != null) surface else MaterialTheme.colorScheme.surfaceContainerLow,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center,
                    ) {
                        Icon(
                            Lucide.Check,
                            contentDescription = null,
                            tint = if (onMarkAllPresent != null) onSurface else muted,
                            modifier = Modifier.size(15.dp),
                        )
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = "All present",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.SemiBold,
                            color = if (onMarkAllPresent != null) onSurface else muted,
                        )
                    }
                }
                Surface(
                    onClick = { onMarkAllAbsent?.invoke() },
                    enabled = onMarkAllAbsent != null,
                    modifier = Modifier.weight(1f).height(40.dp),
                    shape = RoundedCornerShape(10.dp),
                    color = if (onMarkAllAbsent != null) surface else MaterialTheme.colorScheme.surfaceContainerLow,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center,
                    ) {
                        Icon(
                            Lucide.X,
                            contentDescription = null,
                            tint = if (onMarkAllAbsent != null) onSurface else muted,
                            modifier = Modifier.size(15.dp),
                        )
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = "All absent",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.SemiBold,
                            color = if (onMarkAllAbsent != null) onSurface else muted,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun AttendanceMetricTile(
    label: String,
    count: Int,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(12.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        shadowElevation = 0.dp,
    ) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 10.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            Text(
                text = "$count",
                style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = "tnum"),
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onSurface,
                maxLines = 1,
            )
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

/* ==========================================================================
   STUDENT ATTENDANCE CARD
   ========================================================================== */

@Composable
private fun StudentAttendanceCard(
    student: StudentAttendance,
    isLight: Boolean,
    readOnly: Boolean = false,
    onToggle: () -> Unit,
    onStatusChange: (String, AttendanceStatus) -> Unit,
) {
    val haptic = LocalHapticFeedback.current
    val surface = MaterialTheme.colorScheme.surface
    val cobalt = if (isLight) androidx.compose.material3.MaterialTheme.colorScheme.primary else androidx.compose.material3.MaterialTheme.colorScheme.primary
    val badgeTone = when (student.status) {
        AttendanceStatus.PRESENT -> if (isLight) Color(0xFF047857) else Color(0xFF34D399)
        AttendanceStatus.ABSENT -> if (isLight) Color(0xFFB91C1C) else Color(0xFFF87171)
        AttendanceStatus.LATE -> if (isLight) Color(0xFFB45309) else Color(0xFFFBBF24)
        AttendanceStatus.LEAVE -> cobalt
    }
    val initials = remember(student.fullName) {
        student.fullName
            .split(" ")
            .filter { it.isNotBlank() }
            .take(2)
            .joinToString("") { it.first().uppercase() }
            .ifBlank { "?" }
    }

    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        color = surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        shadowElevation = 0.dp,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .then(
                    if (!readOnly) {
                        Modifier.clickable {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            onToggle()
                        }
                    } else Modifier,
                )
                .padding(horizontal = 12.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(9.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Surface(
                    modifier = Modifier.size(38.dp),
                    shape = RoundedCornerShape(11.dp),
                    color = MaterialTheme.colorScheme.surfaceContainer,
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Text(
                            text = initials,
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.SemiBold,
                            color = MaterialTheme.colorScheme.onSurface,
                        )
                    }
                }

                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = student.fullName,
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        if (student.rollNo > 0) {
                            Surface(
                                shape = RoundedCornerShape(5.dp),
                                color = MaterialTheme.colorScheme.surfaceContainer,
                            ) {
                                Text(
                                    text = "#${student.rollNo}",
                                    modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp),
                                    style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                                    fontWeight = FontWeight.Medium,
                                    color = MaterialTheme.colorScheme.onSurface,
                                )
                            }
                        }
                        Text(
                            text = student.admissionNo,
                            style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }

                if (readOnly) {
                    Surface(
                        shape = RoundedCornerShape(999.dp),
                        color = androidx.compose.ui.graphics.lerp(surface, badgeTone, if (isLight) 0.08f else 0.16f),
                        border = BorderStroke(1.dp, androidx.compose.ui.graphics.lerp(surface, badgeTone, if (isLight) 0.22f else 0.34f)),
                    ) {
                        Text(
                            text = student.status.label,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.SemiBold,
                            color = badgeTone,
                        )
                    }
                } else {
                    Surface(
                        modifier = Modifier.size(26.dp),
                        shape = CircleShape,
                        color = androidx.compose.ui.graphics.lerp(surface, badgeTone, if (isLight) 0.09f else 0.18f),
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            when (student.status) {
                                AttendanceStatus.PRESENT -> Icon(Lucide.Check, contentDescription = "Present", tint = badgeTone, modifier = Modifier.size(14.dp))
                                AttendanceStatus.ABSENT -> Icon(Lucide.X, contentDescription = "Absent", tint = badgeTone, modifier = Modifier.size(14.dp))
                                AttendanceStatus.LATE -> Text("L", style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = badgeTone)
                                AttendanceStatus.LEAVE -> Text("LV", style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = badgeTone)
                            }
                        }
                    }
                }
            }

            if (!readOnly) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.65f))

            if (!readOnly) Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                AttendanceStatus.entries.forEach { status ->
                    val selected = student.status == status
                    val tone = when (status) {
                        AttendanceStatus.PRESENT -> if (isLight) Color(0xFF047857) else Color(0xFF34D399)
                        AttendanceStatus.ABSENT -> if (isLight) Color(0xFFB91C1C) else Color(0xFFF87171)
                        AttendanceStatus.LATE -> if (isLight) Color(0xFFB45309) else Color(0xFFFBBF24)
                        AttendanceStatus.LEAVE -> cobalt
                    }
                    val shortLabel = when (status) {
                        AttendanceStatus.PRESENT -> "Present"
                        AttendanceStatus.ABSENT -> "Absent"
                        AttendanceStatus.LATE -> "Late"
                        AttendanceStatus.LEAVE -> "Leave"
                    }
                    Surface(
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            onStatusChange(student.studentId, status)
                        },
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(9.dp),
                        color = if (selected) {
                            androidx.compose.ui.graphics.lerp(surface, tone, if (isLight) 0.10f else 0.20f)
                        } else {
                            surface
                        },
                        border = BorderStroke(
                            1.dp,
                            if (selected) {
                                androidx.compose.ui.graphics.lerp(surface, tone, if (isLight) 0.45f else 0.55f)
                            } else {
                                MaterialTheme.colorScheme.outlineVariant
                            },
                        ),
                    ) {
                        Box(
                            modifier = Modifier.padding(vertical = 8.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                text = shortLabel,
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                color = if (selected) tone else MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                            )
                        }
                    }
                }
            }
        }
    }
}

private val AttendanceStatus.label: String
    get() =
        when (this) {
            AttendanceStatus.PRESENT -> "Present"
            AttendanceStatus.ABSENT -> "Absent"
            AttendanceStatus.LATE -> "Late"
            AttendanceStatus.LEAVE -> "Leave"
        }

/* ==========================================================================
   EMPTY / LOADING / ERROR
   ========================================================================== */

@Composable
private fun EmptySchedule() {
    val indigo = androidx.compose.material3.MaterialTheme.colorScheme.primary
    WorkspaceCard(Modifier.fillMaxWidth()) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(28.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Surface(
                modifier = Modifier.size(48.dp),
                shape = RoundedCornerShape(14.dp),
                color = indigo.copy(alpha = 0.10f),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = Lucide.CalendarClock,
                        contentDescription = null,
                        modifier = Modifier.size(22.dp),
                        tint = indigo,
                    )
                }
            }

            Text(
                text = "No classes today",
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold,
                color = SchoolDbSlate900,
            )

            Text(
                text = "Your assigned timetable periods will appear here.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
            )
        }
    }
}

@Composable
private fun LoadingPage(
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier.fillMaxSize().padding(horizontal = 20.dp, vertical = 24.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        com.schooldb.mobile.ui.WorkspaceMetricSkeletonRow()
        com.schooldb.mobile.ui.WorkspaceMetricSkeletonRow()
        com.schooldb.mobile.ui.WorkspaceListSkeletonCard(rows = 4)
    }
}

@Composable
private fun ErrorPage(
    message: String,
    onRetry: () -> Unit,
    modifier: Modifier = Modifier,
) {
    if (com.schooldb.mobile.ui.isPackageDisabledMessage(message)) {
        Box(
            modifier = modifier.fillMaxSize().padding(24.dp),
            contentAlignment = Alignment.Center,
        ) {
            com.schooldb.mobile.ui.WorkspaceLoadErrorCard(
                message = message,
                onRetry = onRetry,
                featureDisabledTitle = "Teacher portal not enabled",
                featureDisabledDescription = "This module is not enabled in your current school package. Contact your school administrator to turn it on.",
            )
        }
        return
    }
    ConnectionStateScreen(
        message = message,
        onRetry = onRetry,
        modifier = modifier,
        destinationLabel = "your teacher dashboard",
    )
}

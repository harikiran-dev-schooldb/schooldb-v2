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
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import com.composables.icons.lucide.ArrowLeft
import com.composables.icons.lucide.Bell
import com.composables.icons.lucide.BookOpenCheck
import com.composables.icons.lucide.CalendarCheck
import com.composables.icons.lucide.CalendarClock
import com.composables.icons.lucide.Check
import com.composables.icons.lucide.ChevronRight
import com.composables.icons.lucide.ClipboardCheck
import com.composables.icons.lucide.Clock
import com.composables.icons.lucide.GraduationCap
import com.composables.icons.lucide.House
import com.composables.icons.lucide.LayoutGrid
import com.composables.icons.lucide.Lock
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.RefreshCw
import com.composables.icons.lucide.Search
import com.composables.icons.lucide.Users
import androidx.compose.material3.OutlinedTextField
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

    state.attendanceSheet?.let { sheet ->
        AttendanceScreen(
            sheet = sheet,
            saving = state.saving,
            onStatusChange = viewModel::setStatus,
            onSave = viewModel::saveAttendance,
            onLock = viewModel::saveAndLockAttendance,
            onBack = viewModel::closeAttendance,
            snackbar = snackbar,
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

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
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
                .padding(padding),
        ) {
            OfflineDataBanner()
            PendingSyncBanner()
            Box(Modifier.fillMaxWidth().weight(1f)) {
            when (tab) {
                TeacherTab.HOME -> {
                    TeacherHome(
                        state = state,
                        snackbar = snackbar,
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
                        loading = state.loading,
                        onRefresh = teacherViewModel::refresh,
                        onOpenAttendance = teacherViewModel::openAttendance,
                        onOpenDailyAttendance = teacherViewModel::openDailyAttendance,
                    )
                }

                TeacherTab.HOMEWORK -> {
                    if (access.homework) HomeworkScreen(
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
                        MoreMenuItem(icon = Icons.AutoMirrored.Outlined.Assignment, title = "Academic improvement", subtitle = "Assigned learning plans and parent contact", onClick = onOpenImprovement)
                    }
                    if (onOpenSupport != null) {
                        SchoolDbMenuDivider()
                        MoreMenuItem(icon = Icons.AutoMirrored.Outlined.Assignment, title = "Support Desk", subtitle = "School support tickets and updates", onClick = onOpenSupport)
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
    val indigo = Color(0xFF2345C8)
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
    loading: Boolean,
    onRefresh: () -> Unit,
    onOpenAttendance: (TeachingPeriod) -> Unit,
    onOpenDailyAttendance: (DailyAttendanceTarget) -> Unit,
) {
    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            WorkspacePageHeader(
                title = {
                    Column {
                        Text("Attendance", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = SchoolDbSlate900)
                        Text(
                            "${dashboard.day.lowercase().replaceFirstChar(Char::uppercase)} · ${dashboard.date}",
                            style = MaterialTheme.typography.labelMedium,
                            color = SchoolDbSlate500,
                        )
                    }
                },
                navigationIcon = {},
                actions = {
                    SchoolDbHeaderAction(onClick = onRefresh, enabled = !loading, modifier = Modifier.size(40.dp)) {
                        Icon(
                            Lucide.RefreshCw,
                            contentDescription = "Refresh",
                            tint = if (loading) SchoolDbSlate400 else SchoolDbSlate900,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                },
            )
        },
    ) { padding ->
        PullToRefreshBox(
            isRefreshing = loading,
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
            when (dashboard.attendanceMode) {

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
    val indigo = Color(0xFF2345C8)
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
) {
    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        snackbarHost = {
            SnackbarHost(
                hostState = snackbar,
            )
        },
        topBar = {
            SchoolDbRoleHeader(
                schoolName = state.dashboard?.schoolName ?: state.context?.schoolName ?: "SchoolDB",
                schoolLogoUrl = state.context?.schoolLogoUrl,
                title = when {
                    state.error != null -> "Dashboard unavailable"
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

            state.error != null -> {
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
            WorkspacePanel(
                colors = CardDefaults.cardColors(
                    containerColor = MaterialTheme.colorScheme.primary,
                ),
                shape = MaterialTheme.shapes.large,
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(22.dp),
                ) {
                    Text(
                        text = "Welcome back,",
                        color = MaterialTheme.colorScheme.onPrimary.copy(
                            alpha = 0.8f,
                        ),
                    )

                    Text(
                        text = context.userName,
                        color = MaterialTheme.colorScheme.onPrimary,
                        style = MaterialTheme.typography.headlineSmall,
                        fontWeight = FontWeight.Bold,
                    )

                    Spacer(
                        modifier = Modifier.height(12.dp),
                    )

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(
                            imageVector = Icons.Default.Person,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onPrimary,
                        )

                        Spacer(
                            modifier = Modifier.width(8.dp),
                        )

                        Text(
                            text = context.role.displayRole,
                            color = MaterialTheme.colorScheme.onPrimary,
                        )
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
            val indigo = Color(0xFF2345C8)
            WorkspaceCard(Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    StudentAvatar(
                        name = dashboard.teacherName,
                        imageUrl = null,
                        size = 48.dp,
                        backgroundColor = indigo.copy(alpha = 0.12f),
                        contentColor = indigo,
                    )
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                        Text(
                            text = dashboard.teacherName,
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            color = SchoolDbSlate900,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Text(
                            text = "${dashboard.day.lowercase().replaceFirstChar(Char::uppercase)} · ${dashboard.date}",
                            style = MaterialTheme.typography.bodySmall,
                            color = SchoolDbSlate500,
                        )
                        dashboard.academicYearName?.takeIf { it.isNotBlank() }?.let { year ->
                            Surface(
                                shape = RoundedCornerShape(999.dp),
                                color = indigo.copy(alpha = 0.10f),
                                modifier = Modifier.padding(top = 2.dp),
                            ) {
                                Text(
                                    text = year,
                                    modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp),
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.SemiBold,
                                    color = indigo,
                                )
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
                    dashboard.periods.isEmpty() && assignedClassCount > 0 -> "Assigned classes"
                    else -> "Classes"
                }
                WorkspaceMetric(classLabel, itemCount.toString(), Modifier.weight(1f).fillMaxHeight(), icon = Lucide.CalendarClock)
                if (attendanceEnabled) {
                    WorkspaceMetric("Marked today", "$completed/$totalRegisters", Modifier.weight(1f).fillMaxHeight(), icon = Lucide.CalendarCheck)
                } else {
                    WorkspaceMetric("Academic year", dashboard.academicYearName ?: "—", Modifier.weight(1f).fillMaxHeight(), icon = Lucide.GraduationCap)
                }
            }
        }
        if (attendanceEnabled && totalRegisters > 0) {
            item {
                val progress = (completed.toFloat() / totalRegisters.toFloat()).coerceIn(0f, 1f)
                val remaining = (totalRegisters - completed).coerceAtLeast(0)
                val progressColor = if (remaining == 0) Color(0xFF059669) else Color(0xFF2345C8)
                WorkspaceCard(Modifier.fillMaxWidth()) {
                    Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Text("Today’s attendance progress", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.SemiBold, color = SchoolDbSlate900)
                            Surface(
                                shape = RoundedCornerShape(999.dp),
                                color = progressColor.copy(alpha = 0.12f),
                            ) {
                                Text(
                                    if (remaining == 0) "All done" else "$remaining pending",
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 3.dp),
                                    style = MaterialTheme.typography.labelSmall,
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
                            val (tileIcon, tileAccent) = when {
                                label.contains("attendance", true) -> Lucide.CalendarCheck to Color(0xFF059669)
                                label.contains("homework", true) -> Lucide.ClipboardCheck to Color(0xFF2345C8)
                                label.contains("timetable", true) -> Lucide.CalendarClock to Color(0xFF2563EB)
                                label.contains("exam", true) || label.contains("result", true) -> Lucide.BookOpenCheck to Color(0xFFD97706)
                                label.contains("student", true) -> Lucide.Users to Color(0xFF2345C8)
                                else -> Lucide.Bell to Color(0xFFDC2626)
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
                                    Surface(shape = RoundedCornerShape(9.dp), color = tileAccent.copy(alpha = 0.12f)) {
                                        Icon(tileIcon, null, Modifier.padding(7.dp).size(16.dp), tint = tileAccent)
                                    }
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

                if (loading) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(20.dp),
                        strokeWidth = 2.dp,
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
    val indigo = Color(0xFF2345C8)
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
    val indigo = Color(0xFF2345C8)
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
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(10.dp),
                    color = green.copy(alpha = 0.08f),
                    border = BorderStroke(1.dp, green.copy(alpha = 0.22f)),
                    shadowElevation = 0.dp,
                    tonalElevation = 0.dp,
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Icon(Lucide.Lock, contentDescription = null, tint = green, modifier = Modifier.size(15.dp))
                        Text(
                            text = "Attendance locked for today",
                            style = MaterialTheme.typography.labelMedium,
                            color = green,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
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
    val indigo = Color(0xFF2345C8)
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
    val indigo = Color(0xFF2345C8)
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
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(10.dp),
                    color = green.copy(alpha = 0.08f),
                    border = BorderStroke(1.dp, green.copy(alpha = 0.22f)),
                    shadowElevation = 0.dp,
                    tonalElevation = 0.dp,
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Icon(Lucide.Lock, contentDescription = null, tint = green, modifier = Modifier.size(15.dp))
                        Text(
                            text = "Attendance locked",
                            style = MaterialTheme.typography.labelMedium,
                            color = green,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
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
    onBack: () -> Unit,
    snackbar: SnackbarHostState,
) {
    var confirmLock by rememberSaveable(sheet.sessionId) { mutableStateOf(false) }
    var confirmDiscard by rememberSaveable(sheet.sessionId) { mutableStateOf(false) }
    var edited by rememberSaveable(sheet.sessionId) { mutableStateOf(false) }
    var search by rememberSaveable(sheet.sessionId) { mutableStateOf("") }
    var filter by rememberSaveable(sheet.sessionId) { mutableStateOf("ALL") }
    val visible = filterAttendanceStudents(sheet.students, search, filter)
    val requestBack: () -> Unit = { if (!saving) { if (edited) confirmDiscard = true else onBack() } }
    BackHandler(enabled = true, onBack = requestBack)
    if (confirmDiscard) {
        SchoolDbPremiumDialog(onDismissRequest = { confirmDiscard = false }, title = { Text("Leave without saving?") },
            text = { Text("Your unsaved attendance changes will be lost.") },
            confirmButton = { TextButton(onClick = { confirmDiscard = false; onBack() }) { Text("Discard changes") } },
            dismissButton = { TextButton(onClick = { confirmDiscard = false }) { Text("Keep editing") } })
    }

    if (confirmLock) {
        SchoolDbPremiumDialog(
            onDismissRequest = { if (!saving) confirmLock = false },
            title = { Text("Lock attendance?") },
            text = {
                Text(
                    "The current attendance will be saved first, then this session will be locked. " +
                        "Locked attendance cannot be edited by the teacher."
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
                    Text("Save & lock")
                }
            },
            dismissButton = {
                TextButton(
                    onClick = { confirmLock = false },
                    enabled = !saving,
                ) {
                    Text("Cancel")
                }
            },
        )
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        snackbarHost = {
            SnackbarHost(
                hostState = snackbar,
            )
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
            )
        },
        bottomBar = {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                color = MaterialTheme.colorScheme.surface,
                shadowElevation = 4.dp,
            ) {
                Column(Modifier.fillMaxWidth().navigationBarsPadding()) {
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        OutlinedButton(
                            onClick = onSave,
                            enabled = !saving && sheet.students.isNotEmpty(),
                            modifier = Modifier.weight(1f).height(48.dp),
                            shape = RoundedCornerShape(12.dp),
                        ) {
                            Text(text = "Save", fontWeight = FontWeight.SemiBold)
                        }

                        Button(
                            onClick = { confirmLock = true },
                            enabled = !saving && sheet.students.isNotEmpty(),
                            modifier = Modifier.weight(1f).height(48.dp),
                            shape = RoundedCornerShape(12.dp),
                        ) {
                            if (saving) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(20.dp),
                                    color = MaterialTheme.colorScheme.onPrimary,
                                    strokeWidth = 2.dp,
                                )
                            } else {
                                Text(text = "Save & lock", fontWeight = FontWeight.SemiBold)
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
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {

            item {
                AttendanceSummary(
                    students = sheet.students,
                    onMarkAllPresent = if (!saving && sheet.students.any { it.status != AttendanceStatus.PRESENT }) {
                        {
                            edited = true
                            sheet.students.forEach { student ->
                                if (student.status != AttendanceStatus.PRESENT) {
                                    onStatusChange(student.studentId, AttendanceStatus.PRESENT)
                                }
                            }
                        }
                    } else null,
                )
            }

            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = search,
                        onValueChange = { search = it.take(100) },
                        placeholder = { Text("Search name, roll or admission no.") },
                        leadingIcon = { Icon(Lucide.Search, contentDescription = null, modifier = Modifier.size(18.dp)) },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        (listOf("ALL") + AttendanceStatus.entries.map { it.name }).forEach { value ->
                            WorkspaceFilterChip(
                                selected = filter == value,
                                onClick = { filter = value },
                                label = { Text(if (value == "ALL") "All" else value.lowercase().replaceFirstChar(Char::uppercase)) },
                            )
                        }
                    }
                    Text(
                        "Showing ${visible.size} of ${sheet.students.size} students",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    if (visible.isEmpty()) {
                        WorkspaceCard(Modifier.fillMaxWidth()) {
                            Text(
                                "No matching students. Clear search or filters.",
                                modifier = Modifier.fillMaxWidth().padding(20.dp),
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                textAlign = TextAlign.Center,
                            )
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
                    onStatusChange = { studentId, status -> if (!saving) { edited = true; onStatusChange(studentId, status) } },
                )
            }
        }
    }
}

/* ==========================================================================
   ATTENDANCE SUMMARY
   ========================================================================== */

@Composable
private fun AttendanceSummary(
    students: List<StudentAttendance>,
    onMarkAllPresent: (() -> Unit)? = null,
) {
    val present = students.count { it.status == AttendanceStatus.PRESENT }
    val absent = students.count { it.status == AttendanceStatus.ABSENT }
    val other = (students.size - present - absent).coerceAtLeast(0)
    val indigo = Color(0xFF2345C8)

    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        color = indigo.copy(alpha = 0.08f),
        border = BorderStroke(1.dp, indigo.copy(alpha = 0.22f)),
        shadowElevation = 0.dp,
        tonalElevation = 0.dp,
    ) {
        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceAround,
            ) {
                CountLabel(count = students.size, label = "Total", color = SchoolDbSlate900)
                CountLabel(count = present, label = "Present", color = Color(0xFF059669))
                CountLabel(count = absent, label = "Absent", color = Color(0xFFDC2626))
                if (other > 0) CountLabel(count = other, label = "Late/Leave", color = Color(0xFFD97706))
            }
            if (onMarkAllPresent != null) {
                OutlinedButton(
                    onClick = onMarkAllPresent,
                    modifier = Modifier.fillMaxWidth().height(42.dp),
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, indigo.copy(alpha = 0.35f)),
                ) {
                    Icon(Lucide.Check, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Mark all present", fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}

@Composable
private fun CountLabel(
    count: Int,
    label: String,
    color: Color = MaterialTheme.colorScheme.onSurface,
) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(
            text = "$count",
            style = MaterialTheme.typography.titleLarge.copy(fontFeatureSettings = "tnum"),
            fontWeight = FontWeight.Bold,
            color = color,
        )
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

/* ==========================================================================
   STUDENT ATTENDANCE CARD
   ========================================================================== */

@Composable
private fun StudentAttendanceCard(
    student: StudentAttendance,
    onStatusChange: (String, AttendanceStatus) -> Unit,
) {
    val haptic = LocalHapticFeedback.current
    val indigo = Color(0xFF2345C8)
    WorkspaceCard(Modifier.fillMaxWidth()) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .background(indigo.copy(alpha = 0.12f), CircleShape),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = if (student.rollNo > 0) student.rollNo.toString() else student.fullName.take(1),
                        color = indigo,
                        style = MaterialTheme.typography.labelLarge.copy(fontFeatureSettings = "tnum"),
                        fontWeight = FontWeight.Bold,
                    )
                }
                Column(Modifier.padding(start = 10.dp).weight(1f)) {
                    Text(student.fullName, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text(student.admissionNo, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.labelSmall)
                }
            }
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                AttendanceStatus.entries.forEach { status ->
                    val selected = student.status == status
                    val tone = when (status) {
                        AttendanceStatus.PRESENT -> Color(0xFF059669)
                        AttendanceStatus.ABSENT -> Color(0xFFDC2626)
                        AttendanceStatus.LATE -> Color(0xFFD97706)
                        AttendanceStatus.LEAVE -> Color(0xFF2345C8)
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
                        shape = RoundedCornerShape(10.dp),
                        color = if (selected) tone else MaterialTheme.colorScheme.surfaceContainerLow,
                        border = BorderStroke(1.dp, if (selected) tone else MaterialTheme.colorScheme.outlineVariant),
                    ) {
                        Box(
                            modifier = Modifier.padding(vertical = 8.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                text = shortLabel,
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                color = if (selected) Color.White else MaterialTheme.colorScheme.onSurfaceVariant,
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
    val indigo = Color(0xFF2345C8)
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
    Box(
        modifier = modifier.fillMaxSize(),
        contentAlignment = Alignment.Center,
    ) {
        CircularProgressIndicator()
    }
}

@Composable
private fun ErrorPage(
    message: String,
    onRetry: () -> Unit,
    modifier: Modifier = Modifier,
) {
    ConnectionStateScreen(
        message = message,
        onRetry = onRetry,
        modifier = modifier,
        destinationLabel = "your teacher dashboard",
    )
}

package com.schooldb.mobile.teacher

import androidx.activity.compose.BackHandler

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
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
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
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
import com.schooldb.mobile.ui.rememberIsOnline


private val SchoolDbIndigo = Color(0xFF4F46E5)
private val SchoolDbIndigoSoft = Color(0xFFEEF2FF)
private val SchoolDbSlate900 = Color(0xFF0F172A)
private val SchoolDbSlate800 = Color(0xFF1E293B)
private val SchoolDbSlate500 = Color(0xFF64748B)
private val SchoolDbSlate400 = Color(0xFF94A3B8)
private val SchoolDbSlate300 = Color(0xFFCBD5E1)
private val SchoolDbSlate200 = Color(0xFFE2E8F0)
private val SchoolDbSlate100 = Color(0xFFF1F5F9)
private val SchoolDbBackground = Color(0xFFF8FAFC)
private val SchoolDbDanger = Color(0xFFDC2626)
private val SchoolDbDangerBadge = Color(0xFFEF4444)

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

    if (state.context?.role in setOf("PARENT", "STUDENT")) {
        FamilyDashboardScreen(
            refreshKey = refreshKey,
            onSwitchAccount = onSwitchAccount ?: viewModel::signOut,
            onSignOut = onSignOut ?: viewModel::signOut,
            openNotificationId = openNotificationId,
            openNotificationDestination = openNotificationDestination,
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
            openNotificationId = openNotificationId,
            openNotificationDestination = openNotificationDestination,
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
    val access = state.context?.teacherAccess ?: TeacherAccess()
    val canUseResults = access.exams && (access.results || access.marksEntry)
    val preferences by AppPreferences.state.collectAsStateWithLifecycle()
    val isOnline by rememberIsOnline()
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
            (moreScreen == "RESULTS" && !canUseResults)
        ) {
            moreScreen = "MENU"
        }
    }
    val activeMoreScreen = when {
        moreScreen == "TIMETABLE" && !access.timetable -> "MENU"
        moreScreen == "STUDENTS" && !access.students -> "MENU"
        moreScreen == "RESULTS" && !canUseResults -> "MENU"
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
            when (openNotificationDestination?.uppercase()) {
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
        containerColor = SchoolDbBackground,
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
            if (!isOnline) OfflineDataBanner()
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
                                onOpenProfile = { moreScreen = "PROFILE" },
                                onOpenSettings = { moreScreen = "SETTINGS" },
                                onSwitchAccount = onSwitchAccount,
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
    val haptic = LocalHapticFeedback.current
    val darkTheme = MaterialTheme.colorScheme.background.luminance() < 0.5f
    val dockColors = if (darkTheme) {
        listOf(Color(0xEE454547), Color(0xF52D2D30), Color(0xF23A3A3D))
    } else {
        listOf(Color(0xF8FFFFFF), Color(0xF3F4F6FF), Color(0xF8FFFFFF))
    }
    val border = if (darkTheme) Color.White.copy(alpha = 0.16f) else Color.White.copy(alpha = 0.96f)
    val inactive = if (darkTheme) Color.White.copy(alpha = 0.72f) else Color(0xFF667085)
    val selectedFill = if (darkTheme) Color(0xF0121213) else Color(0xFFE1E9FF)
    val selectedTint = if (darkTheme) Color.White else SchoolDbIndigo
    val items = buildList {
        add(TeacherNavItem(TeacherTab.HOME, "Home", Icons.Outlined.Home))
        if (access.attendance) {
            add(TeacherNavItem(TeacherTab.ATTENDANCE, "Attendance", Icons.AutoMirrored.Outlined.FactCheck))
        }
        if (access.homework) {
            add(TeacherNavItem(TeacherTab.HOMEWORK, "Homework", Icons.AutoMirrored.Outlined.Assignment))
        }
        add(TeacherNavItem(TeacherTab.NOTICES, "Notices", Icons.Outlined.Notifications))
        add(TeacherNavItem(TeacherTab.MORE, "More", Icons.Outlined.GridView))
    }

    Surface(
        modifier = Modifier.navigationBarsPadding().padding(horizontal = 14.dp, vertical = 7.dp)
            .shadow(18.dp, RoundedCornerShape(31.dp), ambientColor = Color.Black.copy(alpha = 0.30f),
                spotColor = Color.Black.copy(alpha = 0.38f)),
        shape = RoundedCornerShape(31.dp),
        color = Color.Transparent,
        border = BorderStroke(1.dp, border),
    ) {
        Box(Modifier.fillMaxWidth().clip(RoundedCornerShape(31.dp))
            .background(Brush.linearGradient(dockColors))) {
            Box(Modifier.fillMaxWidth().height(23.dp).align(Alignment.TopCenter)
                .background(Brush.verticalGradient(listOf(Color.White.copy(alpha = 0.13f), Color.Transparent))))
            Row(Modifier.fillMaxWidth().padding(5.dp)) {
                items.forEach { item ->
                    val selected = selectedTab == item.tab
                    Column(
                        Modifier.weight(1f).clip(RoundedCornerShape(25.dp))
                            .then(if (selected) Modifier.shadow(8.dp, RoundedCornerShape(25.dp),
                                ambientColor = SchoolDbIndigo.copy(alpha = 0.18f),
                                spotColor = SchoolDbIndigo.copy(alpha = 0.22f))
                                .background(selectedFill) else Modifier)
                            .selectable(selected = selected, role = Role.Tab) {
                                if (!selected) {
                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    onTabSelected(item.tab)
                                }
                            }.padding(vertical = 10.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        BadgedBox(badge = {
                            if (item.tab == TeacherTab.NOTICES && unreadNotices > 0) {
                                Badge(containerColor = SchoolDbDangerBadge, contentColor = Color.White) {
                                    Text(if (unreadNotices > 99) "99+" else unreadNotices.toString(),
                                        fontSize = 8.sp, fontWeight = FontWeight.Bold)
                                }
                            }
                        }) {
                            Icon(item.icon, contentDescription = item.label,
                                tint = if (selected) selectedTint else inactive,
                                modifier = Modifier.size(22.dp))
                        }
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = item.label,
                            modifier = Modifier.fillMaxWidth(),
                            color = if (selected) selectedTint else inactive,
                            fontSize = 10.sp,
                            lineHeight = 12.sp,
                            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                            textAlign = TextAlign.Center,
                            maxLines = 1,
                            overflow = TextOverflow.Clip,
                        )
                    }
                }
            }
        }
    }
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
    onOpenProfile: () -> Unit,
    onOpenSettings: () -> Unit,
    onSwitchAccount: () -> Unit,
) {
    Scaffold(
        containerColor = SchoolDbBackground,
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(
                            text = "More",
                            fontWeight = FontWeight.Bold,
                            color = SchoolDbSlate900,
                        )

                        Text(
                            text = "Teaching tools & account",
                            style = MaterialTheme.typography.labelMedium,
                            color = SchoolDbSlate400,
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = SchoolDbBackground,
                ),
            )
        },
    ) { padding ->

        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            contentPadding = PaddingValues(
                horizontal = 18.dp,
                vertical = 12.dp,
            ),
            verticalArrangement = Arrangement.spacedBy(18.dp),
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
                    if (!access.timetable && !access.students && !canUseResults) {
                        Text(
                            text = "No additional teaching tools are enabled for this account.",
                            modifier = Modifier.fillMaxWidth().padding(18.dp),
                            color = SchoolDbSlate500,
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
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(SchoolDbBackground)
            .padding(18.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(
                onClick = onBack,
            ) {
                Icon(
                    imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                    contentDescription = "Back",
                    tint = SchoolDbSlate900,
                )
            }

            Column {
                Text(
                    text = "My Timetable",
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold,
                    color = SchoolDbSlate900,
                )

                Text(
                    text = dashboard.schoolName,
                    style = MaterialTheme.typography.bodySmall,
                    color = SchoolDbSlate500,
                )
            }
        }

        Spacer(modifier = Modifier.height(20.dp))

        Text(
            text = "TODAY",
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            color = SchoolDbIndigo,
            letterSpacing = 1.sp,
        )

        Spacer(modifier = Modifier.height(4.dp))

        Text(
            text = "${dashboard.day} · ${dashboard.date}",
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.SemiBold,
            color = SchoolDbSlate900,
        )

        Spacer(modifier = Modifier.height(14.dp))

        if (dashboard.periods.isEmpty()) {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(
                    containerColor = Color.White,
                ),
            ) {
                Text(
                    text = "No classes assigned for today.",
                    modifier = Modifier.padding(20.dp),
                    color = SchoolDbSlate500,
                )
            }
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                items(
                    items = dashboard.periods,
                    key = { it.timetableId },
                ) { period ->

                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(18.dp),
                        colors = CardDefaults.cardColors(
                            containerColor = Color.White,
                        ),
                        border = BorderStroke(
                            width = 1.dp,
                            color = SchoolDbSlate200,
                        ),
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(16.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(44.dp)
                                    .background(
                                        SchoolDbIndigoSoft,
                                        RoundedCornerShape(12.dp),
                                    ),
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(
                                    imageVector = Icons.Outlined.Schedule,
                                    contentDescription = null,
                                    tint = SchoolDbIndigo,
                                )
                            }

                            Column(
                                modifier = Modifier
                                    .weight(1f)
                                    .padding(start = 14.dp),
                            ) {
                                Text(
                                    text = period.subjectName,
                                    fontWeight = FontWeight.SemiBold,
                                    color = SchoolDbSlate900,
                                )

                                Spacer(modifier = Modifier.height(3.dp))

                                Text(
                                    text = "${period.className} · ${period.sectionName}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = SchoolDbSlate500,
                                )

                                Spacer(modifier = Modifier.height(3.dp))

                                Text(
                                    text = "${period.startTime} - ${period.endTime}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = SchoolDbSlate500,
                                )
                            }

                            Text(
                                text = period.periodName,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = SchoolDbIndigo,
                                modifier = Modifier
                                    .background(
                                        SchoolDbIndigoSoft,
                                        RoundedCornerShape(8.dp),
                                    )
                                    .padding(
                                        horizontal = 8.dp,
                                        vertical = 5.dp,
                                    ),
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun MoreSectionTitle(
    title: String,
) {
    Text(
        text = title,
        fontSize = 10.sp,
        fontWeight = FontWeight.Bold,
        letterSpacing = 1.6.sp,
        color = SchoolDbSlate400,
        modifier = Modifier.padding(
            horizontal = 4.dp,
        ),
    )
}

@Composable
private fun MoreMenuCard(
    content: @Composable ColumnScope.() -> Unit,
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(
            containerColor = Color.White,
        ),
        border = BorderStroke(
            width = 1.dp,
            color = SchoolDbSlate200,
        ),
        elevation = CardDefaults.cardElevation(
            defaultElevation = 1.dp,
        ),
    ) {
        Column(
            content = content,
        )
    }
}

@Composable
private fun MoreMenuItem(
    icon: ImageVector,
    title: String,
    subtitle: String,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(
                onClick = onClick,
            )
            .padding(
                horizontal = 16.dp,
                vertical = 15.dp,
            ),
        verticalAlignment = Alignment.CenterVertically,
    ) {

        Box(
            modifier = Modifier
                .size(42.dp)
                .background(
                    color = SchoolDbIndigoSoft,
                    shape = RoundedCornerShape(12.dp),
                ),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = SchoolDbIndigo,
                modifier = Modifier.size(20.dp),
            )
        }

        Column(
            modifier = Modifier
                .weight(1f)
                .padding(
                    start = 14.dp,
                ),
        ) {
            Text(
                text = title,
                fontSize = 14.sp,
                fontWeight = FontWeight.SemiBold,
                color = SchoolDbSlate800,
            )

            Spacer(
                modifier = Modifier.height(2.dp),
            )

            Text(
                text = subtitle,
                fontSize = 12.sp,
                color = SchoolDbSlate400,
            )
        }

        Text(
            text = "›",
            fontSize = 24.sp,
            color = SchoolDbSlate300,
        )
    }
}

@Composable
private fun SchoolDbMenuDivider() {
    HorizontalDivider(
        color = SchoolDbSlate100,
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
            TopAppBar(
                title = {
                    Column {
                        Text(
                            text = "Attendance",
                            fontWeight = FontWeight.Bold,
                        )

                        Text(
                            text =
                                "${dashboard.day.lowercase().replaceFirstChar(Char::uppercase)} · ${dashboard.date}",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                },
                actions = {
                    IconButton(
                        onClick = onRefresh,
                        enabled = !loading,
                    ) {
                        Icon(
                            imageVector = Icons.Default.Refresh,
                            contentDescription = "Refresh",
                        )
                    }
                },
            )
        },
    ) { padding ->

        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            contentPadding = PaddingValues(18.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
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

@Composable
private fun AttendanceInfoCard(
    message: String,
) {
    Card(
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surface,
        ),
    ) {
        Text(
            text = message,
            modifier = Modifier
                .fillMaxWidth()
                .padding(20.dp),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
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
                DashboardContent(
                    dashboard = state.dashboard,
                    attendanceEnabled = state.context?.teacherAccess?.attendance == true,
                    studentsEnabled = studentsEnabled,
                    loading = state.loading,
                    onOpenAttendance = onOpenAttendance,
                    onOpenDailyAttendance = onOpenDailyAttendance,
                    onOpenStudents = onOpenStudents,
                    quickActions = quickActions,
                    modifier = Modifier.padding(padding),
                )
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
            Card(
                colors = CardDefaults.cardColors(
                    containerColor = MaterialTheme.colorScheme.primary,
                ),
                shape = RoundedCornerShape(22.dp),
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
            Card(
                colors = CardDefaults.cardColors(
                    containerColor = MaterialTheme.colorScheme.surface,
                ),
                shape = RoundedCornerShape(18.dp),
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

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(18.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {

        item {
            Card(
                colors = CardDefaults.cardColors(
                    containerColor = MaterialTheme.colorScheme.primary,
                ),
                shape = RoundedCornerShape(22.dp),
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(22.dp),
                ) {
                    Text(
                        text = "Good day,",
                        color = MaterialTheme.colorScheme.onPrimary.copy(
                            alpha = 0.8f,
                        ),
                    )

                    Text(
                        text = dashboard.teacherName,
                        color = MaterialTheme.colorScheme.onPrimary,
                        style = MaterialTheme.typography.headlineSmall,
                        fontWeight = FontWeight.Bold,
                    )

                    Spacer(
                        modifier = Modifier.height(14.dp),
                    )

                    Row(
                        horizontalArrangement = Arrangement.spacedBy(22.dp),
                    ) {
                        SummaryLabel(
                            icon = Icons.Default.Schedule,
                            value = "$itemCount",
                            label = when {
                                dashboard.attendanceMode == "MORNING_AFTERNOON" -> "Registers"
                                dashboard.periods.isEmpty() && assignedClassCount > 0 -> "Assigned classes"
                                else -> "Classes"
                            },
                        )

                        if (attendanceEnabled) {
                            SummaryLabel(
                                icon = Icons.Default.CheckCircle,
                                value = "$completed",
                                label = "Marked",
                            )
                        } else {
                            SummaryLabel(
                                icon = Icons.Default.School,
                                value = dashboard.academicYearName ?: "—",
                                label = "Academic year",
                            )
                        }
                    }
                }
            }
        }

        if (quickActions.isNotEmpty()) item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("Your work", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                if (attendanceEnabled) Text("Attendance: $completed marked · ${((if (dailyMode) dashboard.dailyTargets.size else dashboard.periods.size) - completed).coerceAtLeast(0)} not marked", color = MaterialTheme.colorScheme.onSurfaceVariant)
                quickActions.chunked(2).forEach { actions ->
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        actions.forEach { (label, action) ->
                            Surface(onClick = action, modifier = Modifier.weight(1f), shape = RoundedCornerShape(16.dp),
                                color = MaterialTheme.colorScheme.primaryContainer) {
                                Text(label, modifier = Modifier.padding(16.dp), fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onPrimaryContainer)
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
            Card(
                colors = CardDefaults.cardColors(
                    containerColor = MaterialTheme.colorScheme.surface,
                ),
            ) {
                Text(
                    text =
                        "No upcoming classes are assigned to your timetable.",
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(20.dp),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }

        item {
            Spacer(
                modifier = Modifier.height(12.dp),
            )
        }
    }
}

@Composable
private fun StudentDirectoryCard(
    classCount: Int,
    studentCount: Int,
    onClick: () -> Unit,
) {
    Card(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = Color.White),
        border = BorderStroke(1.dp, SchoolDbIndigo.copy(alpha = .18f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(
                modifier = Modifier.size(46.dp).background(
                    color = SchoolDbIndigoSoft,
                    shape = RoundedCornerShape(14.dp),
                ),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = Icons.Default.Groups,
                    contentDescription = null,
                    tint = SchoolDbIndigo,
                )
            }
            Column(Modifier.weight(1f).padding(start = 13.dp)) {
                Text(
                    text = "My Students",
                    fontWeight = FontWeight.Bold,
                    color = SchoolDbSlate900,
                )
                Text(
                    text = "$studentCount students across $classCount assigned class${if (classCount == 1) "" else "es"}",
                    fontSize = 12.sp,
                    color = SchoolDbSlate500,
                )
            }
            Text(text = "›", fontSize = 26.sp, color = SchoolDbSlate300)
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
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surface,
        ),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(18.dp),
        ) {

            Text(
                text = when (target.sessionType) {
                    "MORNING" -> "Morning register"
                    "AFTERNOON" -> "Afternoon register"
                    else -> "Daily register"
                },
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.primary,
                fontWeight = FontWeight.SemiBold,
            )

            Spacer(
                modifier = Modifier.height(4.dp),
            )

            Text(
                text =
                    "${target.className} · Section ${target.sectionName}",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
            )

            Spacer(
                modifier = Modifier.height(12.dp),
            )

            if (target.attendanceLocked) {
                Text(
                    text = "Attendance locked",
                    color = MaterialTheme.colorScheme.secondary,
                    fontWeight = FontWeight.SemiBold,
                )
            } else {
                Button(
                    onClick = {
                        onOpenAttendance(target)
                    },
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Icon(
                        imageVector = Icons.Default.Groups,
                        contentDescription = null,
                        modifier = Modifier.size(19.dp),
                    )

                    Spacer(
                        modifier = Modifier.width(8.dp),
                    )

                    Text(
                        text =
                            if (target.attendanceCount > 0) {
                                "Edit ${target.sessionType.lowercase()} attendance"
                            } else {
                                "Take ${target.sessionType.lowercase()} attendance"
                            },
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
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surface,
        ),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(18.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {

            Column(
                modifier = Modifier.weight(1f),
            ) {
                Text(
                    text = period.subjectName,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                )

                Text(
                    text =
                        "${period.className} · Section ${period.sectionName}",
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )

                Spacer(
                    modifier = Modifier.height(5.dp),
                )

                Text(
                    text =
                        "${period.startTime} – ${period.endTime}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }

            Text(
                text = period.periodName,
                color = MaterialTheme.colorScheme.primary,
                style = MaterialTheme.typography.labelLarge,
            )
        }
    }
}

@Composable
private fun SummaryLabel(
    icon: ImageVector,
    value: String,
    label: String,
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.onPrimary,
            modifier = Modifier.size(22.dp),
        )

        Column(
            modifier = Modifier.padding(
                start = 9.dp,
            ),
        ) {
            Text(
                text = value,
                color = MaterialTheme.colorScheme.onPrimary,
                fontWeight = FontWeight.Bold,
            )

            Text(
                text = label,
                color = MaterialTheme.colorScheme.onPrimary.copy(
                    alpha = 0.75f,
                ),
                fontSize = 12.sp,
            )
        }
    }
}

@Composable
private fun PeriodCard(
    period: TeachingPeriod,
    attendanceEnabled: Boolean,
    onOpenAttendance: (TeachingPeriod) -> Unit,
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surface,
        ),
    ) {
        Column(
            modifier = Modifier.padding(18.dp),
        ) {

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {

                Column(
                    modifier = Modifier.weight(1f),
                ) {
                    Text(
                        text = period.subjectName,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                    )

                    Text(
                        text =
                            "${period.className} · Section ${period.sectionName}",
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }

                Text(
                    text = period.periodName,
                    color = MaterialTheme.colorScheme.primary,
                    style = MaterialTheme.typography.labelLarge,
                )
            }

            Spacer(
                modifier = Modifier.height(10.dp),
            )

            Text(
                text =
                    "${period.startTime} – ${period.endTime}",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )

            Spacer(
                modifier = Modifier.height(14.dp),
            )

            if (!attendanceEnabled) {
                Text(
                    text = "Scheduled class",
                    color = MaterialTheme.colorScheme.primary,
                    fontWeight = FontWeight.SemiBold,
                )
            } else if (period.attendanceLocked) {
                Text(
                    text = "Attendance locked",
                    color = MaterialTheme.colorScheme.secondary,
                    fontWeight = FontWeight.SemiBold,
                )
            } else {
                Button(
                    onClick = {
                        onOpenAttendance(period)
                    },
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Icon(
                        imageVector = Icons.Default.Groups,
                        contentDescription = null,
                        modifier = Modifier.size(19.dp),
                    )

                    Spacer(
                        modifier = Modifier.width(8.dp),
                    )

                    Text(
                        text =
                            if (period.attendanceCount > 0) {
                                "Edit attendance"
                            } else {
                                "Take attendance"
                            },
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
        AlertDialog(onDismissRequest = { confirmDiscard = false }, title = { Text("Leave without saving?") },
            text = { Text("Your unsaved attendance changes will be lost.") },
            confirmButton = { TextButton(onClick = { confirmDiscard = false; onBack() }) { Text("Discard changes") } },
            dismissButton = { TextButton(onClick = { confirmDiscard = false }) { Text("Keep editing") } })
    }

    if (confirmLock) {
        AlertDialog(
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
            TopAppBar(
                title = {
                    Column {
                        Text(
                            text = sheet.title,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )

                        Text(
                            text = sheet.subtitle,
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                },
                navigationIcon = {
                    IconButton(
                        onClick = requestBack,
                        enabled = !saving,
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "Back",
                        )
                    }
                },
            )
        },
        bottomBar = {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(
                        MaterialTheme.colorScheme.surface,
                    )
                    .padding(16.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    TextButton(
                        onClick = onSave,
                        enabled = !saving && sheet.students.isNotEmpty(),
                        modifier = Modifier
                            .weight(1f)
                            .height(50.dp),
                    ) {
                        Text(
                            text = "Save",
                            fontWeight = FontWeight.SemiBold,
                        )
                    }

                    Button(
                        onClick = { confirmLock = true },
                        enabled = !saving && sheet.students.isNotEmpty(),
                        modifier = Modifier
                            .weight(1f)
                            .height(50.dp),
                    ) {
                        if (saving) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(20.dp),
                                color = MaterialTheme.colorScheme.onPrimary,
                                strokeWidth = 2.dp,
                            )
                        } else {
                            Text(
                                text = "Save & lock",
                                fontWeight = FontWeight.SemiBold,
                            )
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
                )
            }

            item {
                OutlinedTextField(search, { search = it.take(100) }, label = { Text("Search name, roll or admission no.") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    (listOf("ALL") + AttendanceStatus.entries.map { it.name }).forEach { value ->
                        FilterChip(selected = filter == value, onClick = { filter = value }, label = { Text(if (value == "ALL") "All" else value.lowercase().replaceFirstChar(Char::uppercase)) })
                    }
                }
                Text("Showing ${visible.size} of ${sheet.students.size} students", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                if (visible.isEmpty()) Text("No matching students. Clear search or filters.")
            }
            items(
                items = visible,
                key = {
                    it.studentId
                },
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
) {
    val present =
        students.count {
            it.status == AttendanceStatus.PRESENT
        }

    val absent =
        students.count {
            it.status == AttendanceStatus.ABSENT
        }

    Card(
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.primaryContainer,
        ),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            horizontalArrangement = Arrangement.SpaceAround,
        ) {
            CountLabel(
                count = students.size,
                label = "Students",
            )

            CountLabel(
                count = present,
                label = "Present",
            )

            CountLabel(
                count = absent,
                label = "Absent",
            )
        }
    }
}

@Composable
private fun CountLabel(
    count: Int,
    label: String,
) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(
            text = "$count",
            style = MaterialTheme.typography.titleLarge,
            fontWeight = FontWeight.Bold,
        )

        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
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
    Card(
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surface,
        ),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(15.dp),
        ) {

            Row(
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(
                    modifier = Modifier
                        .size(38.dp)
                        .background(
                            MaterialTheme.colorScheme.primaryContainer,
                            CircleShape,
                        ),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text =
                            if (student.rollNo > 0) {
                                student.rollNo.toString()
                            } else {
                                student.fullName.take(1)
                            },
                        color = MaterialTheme.colorScheme.onPrimaryContainer,
                        fontWeight = FontWeight.Bold,
                    )
                }

                Column(
                    modifier = Modifier
                        .padding(
                            start = 12.dp,
                        )
                        .weight(1f),
                ) {
                    Text(
                        text = student.fullName,
                        fontWeight = FontWeight.SemiBold,
                    )

                    Text(
                        text = student.admissionNo,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        style = MaterialTheme.typography.bodySmall,
                    )
                }
            }

            HorizontalDivider(
                modifier = Modifier.padding(
                    vertical = 10.dp,
                ),
            )

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(
                        rememberScrollState(),
                    ),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                AttendanceStatus.entries.forEach { status ->
                    FilterChip(
                        selected =
                            student.status == status,
                        onClick = {
                            onStatusChange(
                                student.studentId,
                                status,
                            )
                        },
                        label = {
                            Text(
                                text = status.label,
                            )
                        },
                    )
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
    Card(
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surface,
        ),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(28.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Icon(
                imageVector = Icons.Default.School,
                contentDescription = null,
                modifier = Modifier.size(42.dp),
                tint = MaterialTheme.colorScheme.primary,
            )

            Spacer(
                modifier = Modifier.height(12.dp),
            )

            Text(
                text = "No classes today",
                fontWeight = FontWeight.Bold,
            )

            Text(
                text =
                    "Your assigned timetable periods will appear here.",
                color = MaterialTheme.colorScheme.onSurfaceVariant,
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

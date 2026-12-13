package com.schooldb.mobile.admin

import androidx.activity.compose.BackHandler
import com.schooldb.mobile.ui.WorkspaceNavigation
import com.schooldb.mobile.ui.WorkspaceDestination
import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.SwapHoriz
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import com.schooldb.mobile.network.AuthenticatedApiClient
import com.schooldb.mobile.network.ApiException
import com.schooldb.mobile.teacher.MobileContext
import com.schooldb.mobile.ui.ConnectionStateScreen
import com.schooldb.mobile.ui.OfflineDataBanner
import com.schooldb.mobile.ui.SchoolDbHeaderAction
import com.schooldb.mobile.ui.SchoolDbRoleHeader
import com.schooldb.mobile.ui.StudentAvatar
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.Activity
import com.composables.icons.lucide.ArrowRight
import com.composables.icons.lucide.BadgeIndianRupee
import com.composables.icons.lucide.Bell
import com.composables.icons.lucide.BookOpenCheck
import com.composables.icons.lucide.Boxes
import com.composables.icons.lucide.BriefcaseBusiness
import com.composables.icons.lucide.Bus
import com.composables.icons.lucide.Cake
import com.composables.icons.lucide.CalendarCheck
import com.composables.icons.lucide.CalendarClock
import com.composables.icons.lucide.CalendarDays
import com.composables.icons.lucide.CalendarRange
import com.composables.icons.lucide.ChartNoAxesColumnIncreasing
import com.composables.icons.lucide.CircleAlert
import com.composables.icons.lucide.ClipboardCheck
import com.composables.icons.lucide.GraduationCap
import com.composables.icons.lucide.House
import com.composables.icons.lucide.LayoutGrid
import com.composables.icons.lucide.Library
import com.composables.icons.lucide.Megaphone
import com.composables.icons.lucide.MessageSquareText
import com.composables.icons.lucide.RefreshCw
import com.composables.icons.lucide.ReceiptIndianRupee
import com.composables.icons.lucide.School
import com.composables.icons.lucide.Search
import com.composables.icons.lucide.Sparkles
import com.composables.icons.lucide.UserRoundPlus
import com.composables.icons.lucide.UserRoundSearch
import com.composables.icons.lucide.WalletCards
import com.composables.icons.lucide.X
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.text.NumberFormat
import java.util.Locale

internal data class RecentTicket(
    val id: String,
    val number: String,
    val subject: String,
    val status: String,
    val priority: String,
    val parentQuery: Boolean,
)

internal data class AdminAnnouncement(
    val id: String,
    val title: String,
    val body: String,
    val category: String,
    val priority: String,
    val target: String,
    val date: String,
    val read: Boolean,
)

internal data class AdminCalendarEvent(
    val id: String,
    val title: String,
    val category: String,
    val startDate: String,
    val endDate: String,
    val target: String,
)

internal data class AdminDashboard(
    val academicYear: String?,
    val students: Int,
    val teachers: Int,
    val classes: Int,
    val attendanceSessionsToday: Int,
    val pendingLeaveRequests: Int,
    val openTickets: Int,
    val inProgressTickets: Int,
    val urgentTickets: Int,
    val parentQueries: Int,
    val recentTickets: List<RecentTicket>,
    val unreadAnnouncements: Int,
    val announcements: List<AdminAnnouncement>,
    val upcomingEvents: List<AdminCalendarEvent>,
)

internal data class ReportBar(val name: String, val value: Int)
internal data class ReportDay(val date: String, val absent: Int)
internal data class DecisionMetric(val label: String, val value: String)
internal data class ReportYear(val id:String,val name:String,val active:Boolean)
internal data class AdminReport(
    val available: Boolean,
    val academicYear: String = "",
    val academicYearId: String = "",
    val academicYears: List<ReportYear> = emptyList(),
    val from: String = "",
    val to: String = "",
    val students: Int = 0,
    val classes: List<ReportBar> = emptyList(),
    val attendancePercentage: Double = 0.0,
    val attendanceSessions: Int = 0,
    val attendanceRecords: Int = 0,
    val lowAttendanceCount: Int = 0,
    val dailyAbsences: List<ReportDay> = emptyList(),
    val feesCollected: Double = 0.0,
    val feesOutstanding: Double = 0.0,
    val feesPayable: Double = 0.0,
    val feePayments: Int = 0,
    val examAverage: Double = 0.0,
    val passRate: Double = 0.0,
    val homework: Int = 0,
    val subjects: List<Pair<String, Double>> = emptyList(),
    val overdueLoans: Int = 0,
    val transportAssignments: Int = 0,
    val decisionDate: String? = null,
    val decisionMetrics: List<DecisionMetric> = emptyList(),
    val multiYearTitle: String = "",
    val multiYearMetrics: List<DecisionMetric> = emptyList(),
)

internal data class AdminUiState(
    val dashboard: AdminDashboard? = null,
    val loading: Boolean = true,
    val error: String? = null,
    val report: AdminReport? = null,
    val reportLoading: Boolean = false,
    val reportError: String? = null,
    val reportFromOfflineCopy: Boolean = false,
)

internal class AdminDashboardViewModel : ViewModel() {
    private val api = AuthenticatedApiClient()
    private val mutableState = MutableStateFlow(AdminUiState())
    val state = mutableState.asStateFlow()

    fun refresh(forceRefresh: Boolean = false) {
        if (mutableState.value.loading && mutableState.value.dashboard != null) return
        mutableState.value = mutableState.value.copy(loading = true, error = null)
        viewModelScope.launch {
            try {
                val data = withContext(Dispatchers.IO) {
                    api.get("api/v1/mobile/admin/dashboard", cacheTtlMillis = 120_000L,
                        forceRefresh = forceRefresh)
                }
                val rows = data.getJSONArray("recentTickets")
                val announcementRows = data.optJSONArray("announcements")
                val eventRows = data.optJSONArray("upcomingEvents")
                val dashboard = AdminDashboard(
                    academicYear = data.optString("academicYearName").takeIf { it.isNotBlank() && it != "null" },
                    students = data.optInt("students"),
                    teachers = data.optInt("teachers"),
                    classes = data.optInt("classes"),
                    attendanceSessionsToday = data.optInt("attendanceSessionsToday"),
                    pendingLeaveRequests = data.optInt("pendingLeaveRequests"),
                    openTickets = data.optInt("openTickets"),
                    inProgressTickets = data.optInt("inProgressTickets"),
                    urgentTickets = data.optInt("urgentTickets"),
                    parentQueries = data.optInt("parentQueries"),
                    recentTickets = (0 until rows.length()).map { index ->
                        val item = rows.getJSONObject(index)
                        RecentTicket(
                            id = item.getString("id"),
                            number = item.getString("ticketNo"),
                            subject = item.getString("subject"),
                            status = item.getString("status"),
                            priority = item.getString("priority"),
                            parentQuery = item.optString("source") == "PARENT_QR",
                        )
                    },
                    unreadAnnouncements = data.optInt("unreadAnnouncements"),
                    announcements = (0 until (announcementRows?.length() ?: 0)).map { index ->
                        announcementRows!!.getJSONObject(index).let { item ->
                            AdminAnnouncement(
                                id = item.getString("id"),
                                title = item.optString("title"),
                                body = item.optString("body"),
                                category = item.optString("category"),
                                priority = item.optString("priority"),
                                target = item.optString("targetLabel"),
                                date = item.optString("publishedAt").take(10),
                                read = item.optBoolean("read"),
                            )
                        }
                    },
                    upcomingEvents = (0 until (eventRows?.length() ?: 0)).map { index ->
                        eventRows!!.getJSONObject(index).let { item ->
                            AdminCalendarEvent(
                                id = item.getString("id"),
                                title = item.optString("title"),
                                category = item.optString("category"),
                                startDate = item.optString("startDate").take(10),
                                endDate = item.optString("endDate").take(10),
                                target = item.optString("targetLabel"),
                            )
                        }
                    },
                )
                mutableState.value = mutableState.value.copy(dashboard = dashboard, loading = false, error = null)
            } catch (error: Exception) {
                mutableState.value = mutableState.value.copy(
                    loading = false,
                    error = when (error) {
                        is ApiException -> error.message
                        is IOException -> "Could not reach SchoolDB. Check your connection."
                        else -> "Could not load the admin dashboard."
                    },
                )
            }
        }
    }

    private var selectedReportYear: String? = null
    fun selectReportYear(yearId:String) {
        if (mutableState.value.reportLoading) return
        selectedReportYear = yearId
        loadReport(forceRefresh = true)
    }
    fun loadReport(forceRefresh: Boolean = false) {
        if (mutableState.value.reportLoading) return
        mutableState.value = mutableState.value.copy(reportLoading = true, reportError = null)
        viewModelScope.launch {
            try {
                val (data, fromOfflineCopy) = withContext(Dispatchers.IO) {
                    val path = "api/v1/mobile/admin/reports" + (selectedReportYear?.let { "?academicYearId=" + android.net.Uri.encode(it) } ?: "")
                    var fromOfflineCopy = false
                    val data = api.get(
                        path, cacheTtlMillis = 300_000L, forceRefresh = forceRefresh,
                        onOfflineCopy = { fromOfflineCopy = true },
                    )
                    data to fromOfflineCopy
                }
                val years = data.optJSONArray("academicYears")?.let { rows -> (0 until rows.length()).map { index -> rows.getJSONObject(index).let { ReportYear(it.optString("id"),it.optString("name"),it.optBoolean("active")) } } } ?: emptyList()
                val report = if (!data.optBoolean("available")) AdminReport(available = false, academicYears = years) else {
                    val scope = data.getJSONObject("scope")
                    val students = data.getJSONObject("students")
                    val attendance = data.getJSONObject("attendance")
                    val fees = data.getJSONObject("fees")
                    val academics = data.getJSONObject("academics")
                    val operations = data.getJSONObject("operations")
                    val classes = students.getJSONArray("classes")
                    val days = attendance.getJSONArray("daily")
                    val subjects = academics.getJSONArray("subjects")
                    val decision = data.optJSONObject("decisionIntelligence")
                    val evidence = data.optJSONObject("decisionEvidence")
                    val decisionMetrics = buildList {
                        data.optJSONObject("academicImprovement")?.let {
                            add(DecisionMetric("Learning plans", it.optInt("plans").toString()))
                            add(DecisionMetric("Plans reassessed", it.optInt("reassessed").toString()))
                            add(DecisionMetric("Plans improved", it.optInt("improved").toString()))
                            add(DecisionMetric("Learning targets met", it.optInt("targetMet").toString()))
                            add(DecisionMetric("Plan parent contacts", it.optInt("parentContacted").toString()))
                        }
                        decision?.optJSONObject("daily")?.let {
                            add(DecisionMetric("Overdue interventions", it.optInt("overdue").toString()))
                            add(DecisionMetric("Due today", it.optInt("dueToday").toString()))
                            add(DecisionMetric("Due next 7 days", it.optInt("dueNext7").toString()))
                        }
                        decision?.optJSONObject("finance")?.let {
                            add(DecisionMetric("Overdue fees", formatMoney(it.optDouble("overdue", 0.0))))
                            add(DecisionMetric("Fees due through next 7 days", formatMoney(it.optDouble("dueNext7", 0.0))))
                        }
                        decision?.optJSONObject("admissions")?.let {
                            add(DecisionMetric("Applications awaiting review", it.optInt("pendingReview").toString()))
                            add(DecisionMetric("Applications converted", "${it.optInt("converted")} / ${it.optInt("applications")}"))
                        }
                        decision?.optJSONObject("staff")?.let {
                            add(DecisionMetric("Teachers without timetable", it.optInt("withoutTimetable").toString()))
                            add(DecisionMetric("Average weekly slots", formatNumber(it.optDouble("averageSlots", 0.0))))
                        }
                        evidence?.let {
                            add(DecisionMetric("Improving students (5+ points)", it.optInt("improving").toString()))
                            add(DecisionMetric("Declining students (5+ points)", it.optInt("declining").toString()))
                        }
                    }
                    val multiYear = data.optJSONObject("multiYear")
                    val comparison = buildList {
                        multiYear?.optJSONArray("metrics")?.let { rows ->
                            for (index in 0 until rows.length()) {
                                val row = rows.getJSONObject(index)
                                fun display(key: String): String {
                                    if (row.isNull(key)) return "—"
                                    val value = row.optDouble(key)
                                    return when (row.optString("unit")) {
                                        "INR" -> formatMoney(value)
                                        "%" -> formatPercent(value)
                                        else -> formatNumber(value)
                                    }
                                }
                                add(DecisionMetric(row.optString("label"), display("previous") + " → " + display("current")))
                            }
                        }
                        multiYear?.optJSONObject("totals")?.let {
                            if (it.optInt("previous") > 0) {
                                add(DecisionMetric("Returned", it.optInt("returned").toString()))
                                add(DecisionMetric("Graduated", it.optInt("graduated").toString()))
                                add(DecisionMetric("Linked promotions", it.optInt("promoted").toString()))
                            }
                        }
                    }
                    AdminReport(
                        available = true,
                        multiYearTitle = multiYear?.let { it.optString("previousYear")+" → "+it.optString("currentYear") } ?: "",
                        multiYearMetrics = comparison,
                        academicYear = scope.optString("academicYearName"),
                        academicYearId = scope.optString("academicYearId"),
                        academicYears = years,
                        from = scope.optString("from"),
                        to = scope.optString("to"),
                        students = students.optInt("total"),
                        classes = (0 until classes.length()).map { index ->
                            classes.getJSONObject(index).let { ReportBar(it.optString("name"), it.optInt("count")) }
                        },
                        attendancePercentage = attendance.optDouble("percentage"),
                        attendanceSessions = attendance.optInt("sessions"),
                        attendanceRecords = attendance.optInt("total"),
                        lowAttendanceCount = attendance.optInt("lowCount"),
                        dailyAbsences = (0 until days.length()).map { index ->
                            days.getJSONObject(index).let { ReportDay(it.optString("date"), it.optInt("absent")) }
                        },
                        feesCollected = fees.optDouble("collected"),
                        feesOutstanding = fees.optDouble("outstanding"),
                        feesPayable = fees.optDouble("payable"),
                        feePayments = fees.optInt("payments"),
                        examAverage = academics.optDouble("averagePercentage"),
                        passRate = academics.optDouble("passPercentage"),
                        homework = academics.optInt("homework"),
                        subjects = (0 until subjects.length()).map { index ->
                            subjects.getJSONObject(index).let { it.optString("name") to it.optDouble("averagePercentage") }
                        },
                        overdueLoans = operations.optInt("overdueLoans"),
                        transportAssignments = operations.optInt("transportAssignments"),
                        decisionDate = decision?.optString("asOf")?.takeIf { it.isNotBlank() },
                        decisionMetrics = decisionMetrics,
                    )
                }
                mutableState.value = mutableState.value.copy(
                    report = report, reportLoading = false, reportError = null,
                    reportFromOfflineCopy = fromOfflineCopy,
                )
            } catch (error: Exception) {
                mutableState.value = mutableState.value.copy(
                    reportLoading = false,
                    reportError = when (error) {
                        is ApiException -> error.message
                        is IOException -> "Could not reach SchoolDB. Check your connection."
                        else -> "Could not load reports."
                    },
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdminDashboardScreen(
    school: MobileContext,
    refreshKey: Int,
    onSwitchAccount: () -> Unit,
    onSignOut: () -> Unit,
) {
    val viewModel: AdminDashboardViewModel = viewModel(key = "admin-dashboard-${school.schoolSlug}")
    val state by viewModel.state.collectAsStateWithLifecycle()
    val isAdministrator = school.role in setOf("SUPER_ADMIN", "SCHOOL_ADMIN")
    val hasDashboard = "DASHBOARD" in school.staffModules
    val hasReports = isAdministrator && "REPORTS" in school.staffModules
    var selectedTab by rememberSaveable(school.schoolSlug) { mutableStateOf("Home") }
    var selectedSection by rememberSaveable(school.schoolSlug) { mutableStateOf<String?>(null) }
    var selectedTicket by rememberSaveable(school.schoolSlug) { mutableStateOf<String?>(null) }
    var selectedStudent by rememberSaveable(school.schoolSlug) { mutableStateOf<String?>(null) }
    var showAnnouncements by rememberSaveable(school.schoolSlug) { mutableStateOf(false) }
    var showAnnouncementComposer by rememberSaveable(school.schoolSlug) { mutableStateOf(false) }
    var showHomeworkComposer by rememberSaveable(school.schoolSlug) { mutableStateOf(false) }
    var showSignOutConfirmation by rememberSaveable(school.schoolSlug) { mutableStateOf(false) }
    var showGlobalSearch by remember(school.schoolSlug) { mutableStateOf(false) }
    var admissionsQuery by remember(school.schoolSlug) { mutableStateOf("") }
    BackHandler(enabled = selectedTab != "Home" || selectedSection != null || selectedTicket != null || selectedStudent != null || showAnnouncements || showAnnouncementComposer || showHomeworkComposer) {
        when {
            showAnnouncementComposer -> showAnnouncementComposer = false
            showHomeworkComposer -> showHomeworkComposer = false
            selectedTicket != null -> selectedTicket = null
            selectedStudent != null -> selectedStudent = null
            selectedSection != null -> selectedSection = null
            showAnnouncements -> showAnnouncements = false
            else -> selectedTab = "Home"
        }
    }

    if (showAnnouncementComposer) {
        AdminAnnouncementComposerScreen(
            onBack = { showAnnouncementComposer = false },
            onPublished = {
                showAnnouncementComposer = false
                showAnnouncements = true
            },
        )
        return
    }
    if (showHomeworkComposer) {
        AdminHomeworkComposerScreen(
            onBack = { showHomeworkComposer = false },
            onPublished = { showHomeworkComposer = false },
        )
        return
    }
    if (showAnnouncements) {
        AdminNotificationsScreen(
            onBack = {
                showAnnouncements = false
                if (hasDashboard) viewModel.refresh(forceRefresh = true)
            },
            onCreate = {
                showAnnouncements = false
                showAnnouncementComposer = true
            },
        )
        return
    }
    selectedTicket?.let { ticketId ->
        AdminTicketScreen(
            ticketId,
            canManage = "SUPPORT" in school.staffManagedModules,
            onBack = { selectedTicket = null },
        )
        return
    }
    selectedStudent?.let { studentId ->
        AdminStudentScreen(studentId, onBack = { selectedStudent = null })
        return
    }
    if (selectedSection == "command-centre") {
        if (isAdministrator) {
            PrincipalCommandCentre(school, onBack = { selectedSection = null },
                onSection = { selectedSection = it })
        } else {
            Column(Modifier.padding(20.dp)) {
                Text("Administrator access required.")
                Button(onClick = { selectedSection = null }) { Text("Back") }
            }
        }
        return
    }
    if (selectedSection == "admissions" && "ADMISSIONS" in school.staffModules) {
        MobileAdmissionsScreen(school, onBack = { selectedSection = null; admissionsQuery = "" }, initialQuery = admissionsQuery)
        return
    }
    selectedSection?.let { section ->
        if (!adminToolAllowed(section, school.staffModules, isAdministrator)) {
            Column(Modifier.padding(20.dp)) { Text("This module is unavailable for your account."); Button(onClick = { selectedSection = null }) { Text("Back") } }
            return
        }
        AdminSectionScreen(
            section,
            canUnlockAttendance = school.canUnlockAttendance,
            onBack = { selectedSection = null },
            onTicket = { selectedTicket = it },
            onStudent = { if (school.role != "ACCOUNTANT") selectedStudent = it },
        )
        return
    }

    LaunchedEffect(refreshKey) {
        if (refreshKey == 0) {
            withFrameNanos { }
            delay(50)
        }
        if (hasDashboard) viewModel.refresh()
    }
    LaunchedEffect(selectedTab, hasReports) {
        if (hasReports && selectedTab == "Reports" && state.report == null && !state.reportLoading) {
            withFrameNanos { }
            delay(50)
            viewModel.loadReport()
        }
    }

    AdminLightStatusBarEffect()
    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        bottomBar = {
            PremiumAdminNavigation(
                selectedTab = selectedTab,
                showReports = hasReports,
                showStudents = "STUDENTS" in school.staffModules,
                showQueries = "SUPPORT" in school.staffModules,
                homeBadge = state.dashboard?.unreadAnnouncements ?: 0,
                queriesBadge = state.dashboard?.let { it.openTickets + it.inProgressTickets } ?: 0,
                onSelect = { selectedTab = it },
            )
        },
        topBar = {
          Column {
            SchoolDbRoleHeader(
                schoolName = school.schoolName,
                schoolLogoUrl = school.schoolLogoUrl,
                title = when (selectedTab) {
                    "Students" -> "Students"
                    "Reports" -> "Reports"
                    "Queries" -> "Queries"
                    "More" -> "School Tools"
                    else -> when (school.role) {
                        "ACCOUNTANT" -> "Accounts Overview"
                        "RECEPTIONIST" -> "Front Desk Overview"
                        else -> "Admin Overview"
                    }
                },
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
                    if (school.staffModules.any { it in setOf("STUDENTS","ADMISSIONS","SUPPORT") }) SchoolDbHeaderAction(onClick = { showGlobalSearch = true }) { Icon(Lucide.Search, contentDescription = "Search SchoolDB", modifier = Modifier.size(20.dp)) }
                    if (isAdministrator) SchoolDbHeaderAction(onClick = { showAnnouncements = true }) {
                        BadgedBox(badge = {
                            val unread = state.dashboard?.unreadAnnouncements ?: 0
                            if (unread > 0) Badge { Text(unread.coerceAtMost(99).toString()) }
                        }) {
                            Icon(Lucide.Bell, contentDescription = "Announcements",
                                modifier = Modifier.size(20.dp))
                        }
                    }
                    Surface(onClick = onSwitchAccount, modifier = Modifier.size(42.dp),
                        shape = CircleShape, color = Color.Transparent) {
                        StudentAvatar(
                            name = school.userName,
                            imageUrl = null,
                            size = 42.dp,
                            backgroundColor = Color(0xFF4F46E5),
                            contentColor = Color.White,
                        )
                    }
                }
            }
            OfflineDataBanner()
          }
        },
    ) { padding ->
        val dashboard = state.dashboard
        PullToRefreshBox(
            isRefreshing = if (selectedTab == "Reports") state.reportLoading else hasDashboard && state.loading,
            onRefresh = {
                if (selectedTab == "Reports" && hasReports) viewModel.loadReport(forceRefresh = true)
                else if (hasDashboard) viewModel.refresh(forceRefresh = true)
            },
            modifier = Modifier.fillMaxSize(),
        ) {
        Crossfade(targetState = selectedTab, animationSpec = tween(220), label = "admin-tabs") { tab ->
            if (tab == "Reports" && hasReports) {
                ReportsTab(state, Modifier.padding(padding), onSelectYear = viewModel::selectReportYear) { viewModel.loadReport(forceRefresh = true) }
            } else if (tab == "More" || (tab == "Home" && !hasDashboard)) {
                MoreTab(
                    school = school,
                    dashboard = state.dashboard,
                    modifier = Modifier.padding(padding),
                    onSection = { selectedSection = it },
                    onAnnouncement = { showAnnouncements = true },
                    onHomework = { showHomeworkComposer = true },
                    onSwitchAccount = onSwitchAccount,
                    onSignOut = { showSignOutConfirmation = true },
                )
            } else if (tab == "Students" && "STUDENTS" in school.staffModules) {
                AdminStudentsTab(modifier = Modifier.padding(padding), onStudent = { if (school.role != "ACCOUNTANT") selectedStudent = it })
            } else if (tab == "Queries" && !hasDashboard && "SUPPORT" in school.staffModules) {
                LaunchedEffect(Unit) { selectedSection = "queries"; selectedTab = "Home" }
            } else if (dashboard == null && state.loading) {
                AdminDashboardSkeleton(Modifier.padding(padding))
            } else if (dashboard == null) {
                ConnectionStateScreen(
                    message = state.error ?: "Dashboard is unavailable",
                    onRetry = viewModel::refresh,
                    modifier = Modifier.padding(padding),
                )
            } else if (tab == "Queries") {
                QueriesTab(dashboard, Modifier.padding(padding),
                    onTicket = { selectedTicket = it }, onAllQueries = { selectedSection = "queries" })
            } else {
                AdminHomeTab(
                    school = school,
                    dashboard = dashboard,
                    state = state,
                    modifier = Modifier.padding(padding),
                    onSection = { selectedSection = it },
                    onQueries = { selectedTab = "Queries" },
                    onTicket = { selectedTicket = it },
                    onAnnouncements = { showAnnouncements = true },
                )
            }
        }
        }
    }

    if (showGlobalSearch) AdminGlobalSearchDialog(onClose = { showGlobalSearch = false }) { type, resultId, label ->
        showGlobalSearch = false
        when (type) {
            "Student" -> if ("STUDENTS" in school.staffModules && school.role != "ACCOUNTANT") selectedStudent = resultId.removePrefix("student-")
            "Query" -> if ("SUPPORT" in school.staffModules) selectedTicket = resultId.removePrefix("query-")
            "Admission" -> if ("ADMISSIONS" in school.staffModules) { admissionsQuery = label; selectedSection = "admissions" }
        }
    }
    if (showSignOutConfirmation) {
        AlertDialog(
            onDismissRequest = { showSignOutConfirmation = false },
            title = { Text("Sign out of SchoolDB?") },
            text = { Text("You will need to verify your mobile number again to sign back in.") },
            confirmButton = {
                Button(
                    onClick = {
                        showSignOutConfirmation = false
                        onSignOut()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFDC2626)),
                ) { Text("Sign out") }
            },
            dismissButton = {
                TextButton(onClick = { showSignOutConfirmation = false }) { Text("Cancel") }
            },
        )
    }
}

private data class AdminNavDestination(
    val key: String,
    val label: String,
    val icon: ImageVector,
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun AdminStudentsTab(
    modifier: Modifier = Modifier,
    onStudent: (String) -> Unit,
    viewModel: AdminSectionViewModel = viewModel(key = "admin-students-tab"),
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var query by rememberSaveable { mutableStateOf("") }
    var classId by rememberSaveable { mutableStateOf("") }
    var sectionId by rememberSaveable { mutableStateOf("") }
    var gender by rememberSaveable { mutableStateOf("") }
    var rte by rememberSaveable { mutableStateOf("") }
    LaunchedEffect(query, classId, sectionId, gender, rte) {
        delay(if (query.isBlank()) 0 else 350)
        viewModel.load("students", page = 1, query = query, classId = classId,
            sectionId = sectionId, gender = gender, isRte = rte)
    }

    PullToRefreshBox(
        isRefreshing = state.loading && state.rows.isNotEmpty(),
        onRefresh = { viewModel.load("students", state.page, query, classId = classId,
            sectionId = sectionId, gender = gender, isRte = rte, forceRefresh = true) },
        modifier = modifier.fillMaxSize(),
    ) {
        when {
            state.loading && state.rows.isEmpty() -> AdminSectionSkeleton()
            state.error != null && state.rows.isEmpty() -> Column(
                Modifier.fillMaxSize().padding(24.dp),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(state.error ?: "Could not load students", color = MaterialTheme.colorScheme.error)
                Spacer(Modifier.height(12.dp))
                Button(onClick = { viewModel.load("students", query = query, classId = classId,
                    sectionId = sectionId, gender = gender, isRte = rte, forceRefresh = true) }) { Text("Try again") }
            }
            else -> LazyColumn(
                Modifier.fillMaxSize(),
                contentPadding = PaddingValues(18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                item {
                    OutlinedTextField(
                        value = query,
                        onValueChange = { query = it.take(100) },
                        modifier = Modifier.fillMaxWidth(),
                        placeholder = { Text("Search name, admission no. or phone") },
                        leadingIcon = { Icon(Lucide.Search, contentDescription = null) },
                        trailingIcon = {
                            if (query.isNotEmpty()) IconButton(onClick = { query = "" }) {
                                Icon(Lucide.X, contentDescription = "Clear search")
                            }
                        },
                        singleLine = true,
                        shape = MaterialTheme.shapes.large,
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = AdminWebIndigo,
                            unfocusedBorderColor = AdminWebBorder,
                            focusedContainerColor = Color.White,
                            unfocusedContainerColor = Color.White,
                        ),
                    )
                }
                item {
                    StudentDirectoryFilters(
                        state = state,
                        classId = classId,
                        sectionId = sectionId,
                        gender = gender,
                        rte = rte,
                        onClass = { nextClassId ->
                            classId = nextClassId
                            if (state.studentSections.none { it.id == sectionId && (nextClassId.isBlank() || it.classId == nextClassId) }) {
                                sectionId = ""
                            }
                        },
                        onSection = { sectionId = it },
                        onGender = { gender = it },
                        onRte = { rte = it },
                    )
                }
                item {
                    Text(
                        "${state.total} students",
                        style = MaterialTheme.typography.labelLarge,
                        color = AdminWebSlate,
                    )
                }
                items(state.rows, key = { it.id }) { student ->
                    Surface(
                        modifier = Modifier.fillMaxWidth().clickable { onStudent(student.id) },
                        color = Color.White,
                        shadowElevation = 1.dp,
                        border = BorderStroke(1.dp, AdminWebBorder),
                        shape = MaterialTheme.shapes.large,
                    ) {
                        Row(
                            Modifier.fillMaxWidth().padding(17.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Surface(
                                modifier = Modifier.size(44.dp),
                                shape = CircleShape,
                                color = AdminWebTint,
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Text(
                                        student.title.trim().take(1).uppercase().ifBlank { "S" },
                                        color = AdminWebIndigo,
                                        fontWeight = FontWeight.Bold,
                                    )
                                }
                            }
                            Spacer(Modifier.width(12.dp))
                            Column(Modifier.weight(1f)) {
                                Text(student.title, fontWeight = FontWeight.Bold,
                                    maxLines = 1, overflow = TextOverflow.Ellipsis)
                                if (student.subtitle.isNotBlank()) Text(student.subtitle,
                                    style = MaterialTheme.typography.bodySmall, color = AdminWebSlate)
                                if (student.detail.isNotBlank()) Text(student.detail,
                                    style = MaterialTheme.typography.bodySmall, color = AdminWebSlate,
                                    maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                            Icon(Lucide.ArrowRight, contentDescription = null,
                                tint = AdminWebSlate, modifier = Modifier.size(18.dp))
                        }
                    }
                }
                if (state.total > state.pageSize) item {
                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Button(
                            onClick = { viewModel.load("students", state.page - 1, query, classId = classId,
                                sectionId = sectionId, gender = gender, isRte = rte) },
                            enabled = !state.loading && state.page > 1,
                        ) { Text("Previous") }
                        Text("Page ${state.page}", style = MaterialTheme.typography.bodySmall,
                            color = AdminWebSlate)
                        Button(
                            onClick = { viewModel.load("students", state.page + 1, query, classId = classId,
                                sectionId = sectionId, gender = gender, isRte = rte) },
                            enabled = !state.loading && state.page * state.pageSize < state.total,
                        ) { Text("Next") }
                    }
                }
            }
        }
    }
}

@Composable
private fun PremiumAdminNavigation(
    selectedTab: String,
    showReports: Boolean,
    showStudents: Boolean,
    showQueries: Boolean,
    homeBadge: Int,
    queriesBadge: Int,
    onSelect: (String) -> Unit,
) {
    val items = listOf(
        AdminNavDestination("Home", "Home", Lucide.House),
        AdminNavDestination("Students", "Students", Lucide.GraduationCap),
        AdminNavDestination("Reports", "Reports", Lucide.ChartNoAxesColumnIncreasing),
        AdminNavDestination("Queries", "Queries", Lucide.MessageSquareText),
        AdminNavDestination("More", "More", Lucide.LayoutGrid),
    ).filter { item ->
        when (item.key) {
            "Reports" -> showReports
            "Students" -> showStudents
            "Queries" -> showQueries
            else -> true
        }
    }
    WorkspaceNavigation(
        destinations = items.map { WorkspaceDestination(it.key, it.label, it.icon, when (it.key) { "Home" -> homeBadge; "Queries" -> queriesBadge; else -> 0 }) },
        selected = selectedTab, onSelect = onSelect,
    )
}

@Composable
private fun PremiumIconButton(
    enabled: Boolean = true,
    dark: Boolean = false,
    onClick: () -> Unit,
    content: @Composable () -> Unit,
) {
    Surface(
        modifier = Modifier.size(42.dp),
        onClick = onClick,
        enabled = enabled,
        shape = CircleShape,
        color = if (dark || MaterialTheme.colorScheme.background.luminance() < 0.5f)
            Color(0xFF272729) else Color(0xFFEAF1FF),
        contentColor = if (dark || MaterialTheme.colorScheme.background.luminance() < 0.5f)
            Color.White else MaterialTheme.colorScheme.onSurface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.55f)),
    ) {
        Box(contentAlignment = Alignment.Center) { content() }
    }
}

@Composable
private fun AdminDashboardSkeleton(modifier: Modifier = Modifier) {
    val transition = rememberInfiniteTransition(label = "dashboard-skeleton")
    val pulse by transition.animateFloat(
        initialValue = 0.42f,
        targetValue = 0.82f,
        animationSpec = infiniteRepeatable(tween(850), repeatMode = RepeatMode.Reverse),
        label = "dashboard-skeleton-pulse",
    )
    val fill = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = pulse)
    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 18.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        item { Box(Modifier.fillMaxWidth().height(238.dp).clip(RoundedCornerShape(28.dp)).background(fill)) }
        item { Box(Modifier.fillMaxWidth().height(82.dp).clip(RoundedCornerShape(20.dp)).background(fill)) }
        item { Box(Modifier.width(130.dp).height(24.dp).clip(RoundedCornerShape(12.dp)).background(fill)) }
        item {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                repeat(4) {
                    Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                        Box(Modifier.size(50.dp).clip(RoundedCornerShape(16.dp)).background(fill))
                        Spacer(Modifier.height(8.dp))
                        Box(Modifier.fillMaxWidth().height(12.dp).clip(RoundedCornerShape(6.dp)).background(fill))
                    }
                }
            }
        }
        item { Box(Modifier.width(190.dp).height(24.dp).clip(RoundedCornerShape(12.dp)).background(fill)) }
        item {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                repeat(3) {
                    Box(Modifier.weight(1f).height(84.dp).clip(RoundedCornerShape(18.dp)).background(fill))
                }
            }
        }
    }
}

@Composable
private fun AdminReportSkeleton(modifier: Modifier = Modifier) {
    val transition = rememberInfiniteTransition(label = "report-skeleton")
    val pulse by transition.animateFloat(
        initialValue = 0.42f,
        targetValue = 0.82f,
        animationSpec = infiniteRepeatable(tween(850), repeatMode = RepeatMode.Reverse),
        label = "report-skeleton-pulse",
    )
    val fill = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = pulse)
    LazyColumn(modifier.fillMaxSize(), contentPadding = PaddingValues(18.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)) {
        item { Box(Modifier.fillMaxWidth().height(190.dp).clip(RoundedCornerShape(24.dp)).background(fill)) }
        items(3) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                repeat(2) {
                    Box(Modifier.weight(1f).height(88.dp).clip(RoundedCornerShape(18.dp)).background(fill))
                }
            }
        }
        item { Box(Modifier.fillMaxWidth().height(210.dp).clip(RoundedCornerShape(20.dp)).background(fill)) }
    }
}

@Composable
private fun AdminHomeTab(
    school: MobileContext,
    dashboard: AdminDashboard,
    state: AdminUiState,
    modifier: Modifier,
    onSection: (String) -> Unit,
    onQueries: () -> Unit,
    onTicket: (String) -> Unit,
    onAnnouncements: () -> Unit,
) {
    val haptic = LocalHapticFeedback.current
    val greeting = when (java.time.LocalTime.now().hour) {
        in 5..11 -> "Good morning"
        in 12..16 -> "Good afternoon"
        else -> "Good evening"
    }
    val darkTheme = MaterialTheme.colorScheme.background.luminance() < 0.5f
    val heroColors = if (darkTheme) {
        listOf(Color(0xFF171719), Color(0xFF202024))
    } else {
        listOf(Color.White, Color(0xFFEEF2FF))
    }
    val heroTitleColor = MaterialTheme.colorScheme.onSurface
    val heroBodyColor = MaterialTheme.colorScheme.onSurfaceVariant
    val heroAccent = if (darkTheme) MaterialTheme.colorScheme.primary else Color(0xFF4F46E5)
    val heroChipColor = if (darkTheme) Color(0xFF222B40) else Color.White.copy(alpha = 0.88f)
    val heroChipBorder = if (darkTheme) MaterialTheme.colorScheme.outlineVariant else Color(0xFFE0E7FF)
    val urgentCardColor = if (darkTheme) Color(0xFF351923) else Color(0xFFFFECEE)
    val urgentIconColor = if (darkTheme) Color(0xFF4A202B) else Color(0xFFFFD6DB)
    val urgentTint = if (darkTheme) Color(0xFFFFA1AC) else Color(0xFFB42335)
    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 18.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        item {
            val heroShape = MaterialTheme.shapes.large
            Box(
                Modifier.fillMaxWidth()
                    .clip(heroShape)
                    .border(1.dp, MaterialTheme.colorScheme.outlineVariant, heroShape)
                    .background(Brush.linearGradient(heroColors)),
            ) {
                Column(Modifier.fillMaxWidth().padding(16.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        GlossyLucideIcon(Lucide.Activity,
                            listOf(Color(0xFF4F46E5), Color(0xFF7C3AED)), 48.dp)
                        Column(Modifier.weight(1f)) {
                            Row(verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                                Icon(Lucide.Sparkles, contentDescription = null,
                                    tint = heroAccent, modifier = Modifier.size(13.dp))
                                Text("SCHOOL OPERATIONS", color = heroAccent,
                                    fontSize = 10.sp, fontWeight = FontWeight.Bold,
                                    letterSpacing = 1.4.sp)
                            }
                            Text("$greeting, ${school.userName}",
                                style = MaterialTheme.typography.titleLarge,
                                fontWeight = FontWeight.Bold, color = heroTitleColor,
                                maxLines = 2, overflow = TextOverflow.Ellipsis)
                        }
                    }
                    Spacer(Modifier.height(16.dp))
                    Text("Today at ${school.schoolName}", color = heroTitleColor,
                        style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Text("A live view of school activity, announcements and items that need attention.",
                        color = heroBodyColor, style = MaterialTheme.typography.bodySmall)
                    Spacer(Modifier.height(16.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                        Surface(shape = RoundedCornerShape(14.dp), color = heroChipColor,
                            border = BorderStroke(1.dp, heroChipBorder), shadowElevation = 2.dp) {
                            Text(dashboard.academicYear ?: "No active year",
                                modifier = Modifier.padding(horizontal = 11.dp, vertical = 7.dp),
                                color = heroAccent, style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold)
                        }
                        Surface(shape = RoundedCornerShape(14.dp), color = heroChipColor,
                            border = BorderStroke(1.dp, heroChipBorder), shadowElevation = 2.dp) {
                            Text("${dashboard.openTickets + dashboard.inProgressTickets} active tickets",
                                modifier = Modifier.padding(horizontal = 11.dp, vertical = 7.dp),
                                color = heroBodyColor, style = MaterialTheme.typography.labelMedium)
                        }
                    }
                }
            }
        }

        item {
            val hasUrgent = dashboard.urgentTickets > 0
            val hasLeave = dashboard.pendingLeaveRequests > 0
            Card(
                onClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                    if (hasUrgent) onQueries()
                    else if (hasLeave) onSection("leave")
                    else if (school.role in setOf("SUPER_ADMIN", "SCHOOL_ADMIN")) onAnnouncements()
                },
                shape = MaterialTheme.shapes.large,
                colors = CardDefaults.cardColors(
                    containerColor = if (hasUrgent) urgentCardColor
                    else MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.65f),
                ),
            ) {
                Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Surface(shape = RoundedCornerShape(15.dp),
                        color = if (hasUrgent) urgentIconColor else MaterialTheme.colorScheme.surface,
                        modifier = Modifier.size(46.dp)) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(Lucide.CircleAlert, contentDescription = null,
                                tint = if (hasUrgent) urgentTint else MaterialTheme.colorScheme.primary)
                        }
                    }
                    Column(Modifier.weight(1f)) {
                        Text(when {
                            hasUrgent -> "${dashboard.urgentTickets} urgent support ${if (dashboard.urgentTickets == 1) "ticket" else "tickets"}"
                            hasLeave -> "${dashboard.pendingLeaveRequests} leave requests need review"
                            else -> "Operations are up to date"
                        }, fontWeight = FontWeight.Bold)
                        Text(when {
                            hasUrgent -> "Open the support inbox to take action"
                            hasLeave -> "Review pending requests from students"
                            else -> "Check the latest school announcements"
                        }, style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    Icon(Lucide.ArrowRight, contentDescription = null)
                }
            }
        }

        val quickTools = listOf(
            AdminTool("Attendance", "LIVE", "Daily registers", Lucide.CalendarCheck, "attendance", listOf(Color(0xFF12BFA5), Color(0xFF168C7D))),
            AdminTool("Students", "PEOPLE", "Student records", Lucide.GraduationCap, "students", listOf(Color(0xFF3977F6), Color(0xFF3154D9))),
            AdminTool("Fees", "FINANCE", "Fee status", Lucide.WalletCards, "fees", listOf(Color(0xFF34C989), Color(0xFF149669))),
            AdminTool("Leave", "APPROVALS", "Leave requests", Lucide.ClipboardCheck, "leave", listOf(Color(0xFFF2B641), Color(0xFFD58A18))),
        ).filter { tool ->
            val module = when (tool.destination) {
                "attendance" -> "ATTENDANCE"
                "students" -> "STUDENTS"
                "fees" -> "FEES"
                else -> "CALENDAR"
            }
            module in school.staffModules
        }
        if (quickTools.isNotEmpty()) {
            item { SectionTitle("Quick actions") }
            quickTools.chunked(2).forEach { row ->
                item {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        row.forEach { tool ->
                            Surface(onClick = {
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                onSection(tool.destination)
                            }, modifier = Modifier.weight(1f), shape = RoundedCornerShape(16.dp),
                                color = MaterialTheme.colorScheme.surface,
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)) {
                                Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Box(Modifier.size(36.dp).background(tool.colors.first().copy(alpha = .12f), RoundedCornerShape(10.dp)), contentAlignment = Alignment.Center) {
                                        Icon(tool.icon, contentDescription = null, tint = tool.colors.last(), modifier = Modifier.size(20.dp))
                                    }
                                    Text(tool.label, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                    Text(tool.description, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                            }
                        }
                        if (row.size == 1) Spacer(Modifier.weight(1f))
                    }
                }
            }
        }

        val permittedMetrics = buildList {
            if ("STUDENTS" in school.staffModules) add("Students" to dashboard.students)
            if ("STAFF" in school.staffModules) add("Teachers" to dashboard.teachers)
            if ("ACADEMIC_SETUP" in school.staffModules || "ACADEMICS" in school.staffModules) add("Classes" to dashboard.classes)
            if ("ATTENDANCE" in school.staffModules) add("Sessions today" to dashboard.attendanceSessionsToday)
        }
        if (permittedMetrics.isNotEmpty()) {
            item { SectionTitle("Today at a glance") }
            permittedMetrics.chunked(2).forEach { row ->
                item {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        row.forEach { (label, value) -> AdminMetric(label, value, Modifier.weight(1f)) }
                        if (row.size == 1) Spacer(Modifier.weight(1f))
                    }
                }
            }
        }

        if ("COMMUNICATION" in school.staffModules) item {
            SectionTitle("Announcements", "View all", onAnnouncements)
        }
        if ("COMMUNICATION" in school.staffModules && dashboard.announcements.isEmpty()) item {
            EmptyHomeCard("No active announcements", "New school updates will appear here.")
        }
        if ("COMMUNICATION" in school.staffModules) items(dashboard.announcements.take(3), key = { "announcement-${it.id}" }) { announcement ->
            Card(onClick = onAnnouncements, shape = MaterialTheme.shapes.large,
                colors = CardDefaults.cardColors(
                    containerColor = if (announcement.read) MaterialTheme.colorScheme.surface
                    else MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.55f))) {
                Row(Modifier.fillMaxWidth().padding(16.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Surface(shape = RoundedCornerShape(14.dp),
                        color = MaterialTheme.colorScheme.secondaryContainer,
                        modifier = Modifier.size(44.dp)) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(Lucide.Megaphone, contentDescription = null,
                                tint = MaterialTheme.colorScheme.secondary)
                        }
                    }
                    Column(Modifier.weight(1f)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(announcement.title, modifier = Modifier.weight(1f),
                                fontWeight = FontWeight.Bold, maxLines = 1,
                                overflow = TextOverflow.Ellipsis)
                            if (!announcement.read) Badge()
                        }
                        Text(announcement.body, maxLines = 2, overflow = TextOverflow.Ellipsis,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Spacer(Modifier.height(6.dp))
                        Text(listOf(announcement.category.replace('_', ' '), announcement.target, announcement.date)
                            .filter(String::isNotBlank).joinToString(" · "),
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.primary)
                    }
                }
            }
        }

        if ("CALENDAR" in school.staffModules) item { SectionTitle("Coming up") }
        if ("CALENDAR" in school.staffModules && dashboard.upcomingEvents.isEmpty()) item {
            EmptyHomeCard("Nothing scheduled", "Upcoming events and holidays will appear here.")
        }
        if ("CALENDAR" in school.staffModules) items(dashboard.upcomingEvents.take(3), key = { "event-${it.id}" }) { event ->
            Card(shape = MaterialTheme.shapes.large,
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                Row(Modifier.fillMaxWidth().padding(15.dp), verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Surface(shape = RoundedCornerShape(14.dp), color = MaterialTheme.colorScheme.primaryContainer,
                        modifier = Modifier.size(48.dp)) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(Lucide.CalendarDays, contentDescription = null,
                                tint = MaterialTheme.colorScheme.primary)
                        }
                    }
                    Column(Modifier.weight(1f)) {
                        Text(event.title, fontWeight = FontWeight.Bold, maxLines = 1,
                            overflow = TextOverflow.Ellipsis)
                        Text(listOf(event.category.replace('_', ' '), event.target)
                            .filter(String::isNotBlank).joinToString(" · "),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    Text(shortDate(event.startDate), color = MaterialTheme.colorScheme.primary,
                        style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
                }
            }
        }

        if ("SUPPORT" in school.staffModules) item { SectionTitle("Recent activity", "View queries", onQueries) }
        if ("SUPPORT" in school.staffModules && dashboard.recentTickets.isEmpty()) item {
            EmptyHomeCard("No recent activity", "Support and parent query updates will appear here.")
        }
        if ("SUPPORT" in school.staffModules) items(dashboard.recentTickets.take(3), key = { "activity-${it.id}" }) { ticket ->
            Card(onClick = { onTicket(ticket.id) }, shape = MaterialTheme.shapes.large,
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                Row(Modifier.fillMaxWidth().padding(15.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(ticket.number, style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.primary)
                        Text(ticket.subject, fontWeight = FontWeight.SemiBold, maxLines = 1,
                            overflow = TextOverflow.Ellipsis)
                        Text(ticket.status.replace('_', ' ') + " · " + ticket.priority,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    Icon(Lucide.ArrowRight, contentDescription = "Open ticket")
                }
            }
        }
        if (state.loading) item { CircularProgressIndicator() }
        state.error?.let { message -> item { Text(message, color = MaterialTheme.colorScheme.error) } }
    }
}

@Composable
private fun SectionTitle(title: String, action: String? = null, onAction: (() -> Unit)? = null) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Text(title, modifier = Modifier.weight(1f), style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.Bold)
        if (action != null && onAction != null) TextButton(onClick = onAction) { Text(action) }
    }
}

@Composable
private fun AdminCompactMetric(label: String, value: Int) {
    Card(modifier = Modifier.width(124.dp), shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
        Column(Modifier.padding(horizontal = 15.dp, vertical = 14.dp)) {
            Text(value.toString(), style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
            Text(label, style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
private fun EmptyHomeCard(title: String, message: String) {
    Card(shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
        Column(Modifier.fillMaxWidth().padding(16.dp)) {
            Text(title, fontWeight = FontWeight.SemiBold)
            Text(message, style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

private fun shortDate(value: String): String = runCatching {
    java.time.LocalDate.parse(value).format(java.time.format.DateTimeFormatter.ofPattern("dd MMM"))
}.getOrDefault(value)

@Composable
private fun SectionHeading(title: String) {
    Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
}

@Composable
private fun AdminMetric(label: String, value: Int, modifier: Modifier = Modifier) {
    Card(modifier, colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        shape = RoundedCornerShape(16.dp), border = BorderStroke(1.dp, Color(0xFFE0E7FF))) {
        Column(Modifier.fillMaxWidth().padding(16.dp)) {
            Text(value.toString(), style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.primary)
            Text(label, style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
private fun ReportsTab(state: AdminUiState, modifier: Modifier, onSelectYear: (String) -> Unit, onRetry: () -> Unit) {
    val report = state.report
    var decisionExpanded by rememberSaveable { mutableStateOf(false) }
    if (report == null) {
        if (state.reportLoading || state.reportError == null) {
            AdminReportSkeleton(modifier)
        } else {
            Box(modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(state.reportError, color = MaterialTheme.colorScheme.error)
                Spacer(Modifier.height(12.dp))
                Button(onClick = onRetry) { Text("Try again") }
                }
            }
        }
        return
    }
    if (!report.available) {
        Box(modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text("No active academic year", style = MaterialTheme.typography.titleLarge)
                Text("Select a recorded academic year to see reports.")
                report.academicYears.forEach { year -> TextButton(onClick = { onSelectYear(year.id) }, enabled = !state.reportLoading) { Text(year.name) } }
                Spacer(Modifier.height(12.dp))
                Button(onClick = onRetry) { Text("Refresh report") }
            }
        }
        return
    }

    LazyColumn(modifier.fillMaxSize(), contentPadding = PaddingValues(18.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)) {
        item {
            val shape = RoundedCornerShape(24.dp)
            Box(Modifier.fillMaxWidth()
                .shadow(12.dp, shape, ambientColor = Color(0xFF0F172A).copy(alpha = .06f))
                .clip(shape)
                .background(Brush.linearGradient(listOf(
                    Color.White, Color(0xFFF1F3FF), Color(0xFFF5F3FF),
                )))
                .border(1.dp, Color(0xFFE0E7FF), shape)) {
                Box(Modifier.size(150.dp).align(Alignment.TopEnd).offset(x = 42.dp, y = (-48).dp)
                    .background(Color(0xFF818CF8).copy(alpha = .09f), CircleShape))
                Row(Modifier.fillMaxWidth().padding(20.dp), verticalAlignment = Alignment.CenterVertically) {
                    Surface(shape = RoundedCornerShape(17.dp), color = Color(0xFF4F46E5),
                        shadowElevation = 5.dp) {
                        Icon(Lucide.ChartNoAxesColumnIncreasing, null, tint = Color.White,
                            modifier = Modifier.padding(13.dp).size(25.dp))
                    }
                    Column(Modifier.weight(1f).padding(start = 14.dp)) {
                        Text("OFFICIAL SCHOOL REPORT", color = Color(0xFF4F46E5),
                            fontSize = 9.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = 1.15.sp)
                        Text(report.academicYear, color = Color(0xFF0F172A),
                            style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.ExtraBold)
                        Text("${report.from} to ${report.to} · All classes",
                            color = Color(0xFF64748B), style = MaterialTheme.typography.bodySmall)
                    }
                    Surface(shape = RoundedCornerShape(16.dp), color = Color.White.copy(alpha = .86f),
                        border = BorderStroke(1.dp, Color(0xFFE0E7FF))) {
                        Column(Modifier.padding(horizontal = 13.dp, vertical = 10.dp),
                            horizontalAlignment = Alignment.End) {
                            Text(formatPercent(report.attendancePercentage), color = Color(0xFF4F46E5),
                                style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold)
                            Text("Attendance", color = Color(0xFF64748B), fontSize = 10.sp)
                        }
                    }
                }
            }
        }
        if (state.reportFromOfflineCopy || state.reportError != null) item {
            ReportPanel("Report freshness", state.reportError ?: "Showing the last saved report. SchoolDB could not refresh it.") {
                TextButton(onClick = onRetry, enabled = !state.reportLoading) { Text("Refresh report") }
            }
        }
        if (report.decisionMetrics.isNotEmpty()) item {
            ReportPanel("Principal decision brief", "Evidence as of ${report.decisionDate ?: report.to} (IST). Refresh for current values.") {
                if (decisionExpanded) Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                    report.decisionMetrics.forEach { metric ->
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            Text(metric.label, modifier = Modifier.weight(1f), style = MaterialTheme.typography.bodySmall)
                            Text(metric.value, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
                        }
                    }
                    Text("Review evidence before acting. Fee balances do not determine academic risk.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                TextButton(onClick = { decisionExpanded = !decisionExpanded }) {
                    Text(if (decisionExpanded) "Hide decision metrics" else "Show decision metrics")
                }
            }
        }
        if (report.academicYears.isNotEmpty()) item {
            ReportPanel("Academic year", "Select a historical or current year") {
                Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    report.academicYears.forEach { year ->
                        androidx.compose.material3.FilterChip(selected = year.id == report.academicYearId, enabled = !state.reportLoading, onClick = { onSelectYear(year.id) }, label = { Text(year.name + if (year.active) " · Current" else "") })
                    }
                }
                if (state.reportLoading) Text("Loading selected year…", style = MaterialTheme.typography.bodySmall)
            }
        }
        if (report.multiYearMetrics.isNotEmpty()) item {
            ReportPanel("Year-on-year intelligence", report.multiYearTitle + " · equal academic-year reporting periods") {
                Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                    report.multiYearMetrics.forEach { metric ->
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            Text(metric.label, modifier = Modifier.weight(1f), style = MaterialTheme.typography.bodySmall)
                            Text(metric.value, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodySmall)
                        }
                    }
                    Text("Roster and fee ledger are year-level snapshots.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
        item { SectionHeading("Key indicators") }
        item { Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            ReportMetric("Students", report.students.toString(), Modifier.weight(1f))
            ReportMetric("Attendance", formatPercent(report.attendancePercentage), Modifier.weight(1f))
        } }
        item { Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            ReportMetric("Collected", formatMoney(report.feesCollected), Modifier.weight(1f))
            ReportMetric("Outstanding", formatMoney(report.feesOutstanding), Modifier.weight(1f))
        } }
        item { Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            ReportMetric("Exam average", formatPercent(report.examAverage), Modifier.weight(1f))
            ReportMetric("Pass rate", formatPercent(report.passRate), Modifier.weight(1f))
        } }
        item {
            ReportPanel("Attendance trend", "Absentees in the last seven reporting days") {
                ReportBars(report.dailyAbsences.takeLast(7).map { it.date.takeLast(5) to it.absent.toDouble() },
                    suffix = "")
                Spacer(Modifier.height(8.dp))
                Text("${report.attendanceSessions} sessions · ${report.attendanceRecords} records · " +
                    "${report.lowAttendanceCount} below school threshold",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        item {
            ReportPanel("Student distribution", "Current enrollment by class") {
                ReportBars(report.classes.map { it.name to it.value.toDouble() }, suffix = "")
            }
        }
        item {
            ReportPanel("Fee position", "Payments against assigned fees") {
                Text("${report.feePayments} successful payments",
                    style = MaterialTheme.typography.bodyMedium)
                Spacer(Modifier.height(8.dp))
                ProgressBar(if (report.feesPayable > 0) report.feesCollected / report.feesPayable else 0.0)
                Spacer(Modifier.height(8.dp))
                Text("${formatMoney(report.feesCollected)} collected · ${formatMoney(report.feesOutstanding)} outstanding",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        item {
            ReportPanel("Academic performance", "Exam marks in this period") {
                ReportBars(report.subjects, maximum = 100.0, suffix = "%")
                Spacer(Modifier.height(8.dp))
                Text("${report.homework} homework assignments published",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        item { Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            AdminMetric("Overdue library", report.overdueLoans, Modifier.weight(1f))
            AdminMetric("Transport assigned", report.transportAssignments, Modifier.weight(1f))
        } }
        item { Button(onClick = onRetry, modifier = Modifier.fillMaxWidth(), enabled = !state.reportLoading) {
            Text("Refresh report")
        } }
        if (state.reportLoading) item { CircularProgressIndicator() }
        state.reportError?.let { message -> item { Text(message, color = MaterialTheme.colorScheme.error) } }
    }
}

@Composable
private fun QueriesTab(dashboard: AdminDashboard, modifier: Modifier,
    onTicket: (String) -> Unit, onAllQueries: () -> Unit) {
    LazyColumn(modifier.fillMaxSize(), contentPadding = PaddingValues(18.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            val shape = RoundedCornerShape(24.dp)
            Box(Modifier.fillMaxWidth().clip(shape)
                .background(Brush.linearGradient(listOf(Color.White, Color(0xFFF1F3FF), Color(0xFFF5F3FF))))
                .border(1.dp, Color(0xFFE0E7FF), shape)) {
                Box(Modifier.size(120.dp).align(Alignment.TopEnd).offset(x = 35.dp, y = (-38).dp)
                    .background(Color(0xFFA78BFA).copy(alpha = .09f), CircleShape))
                Row(Modifier.fillMaxWidth().padding(18.dp), verticalAlignment = Alignment.CenterVertically) {
                    Surface(shape = RoundedCornerShape(16.dp), color = Color(0xFFEEF2FF),
                        border = BorderStroke(1.dp, Color(0xFFC7D2FE))) {
                        Icon(Lucide.MessageSquareText, null, tint = Color(0xFF4F46E5),
                            modifier = Modifier.padding(12.dp).size(24.dp))
                    }
                    Column(Modifier.padding(start = 14.dp)) {
                        Text("SUPPORT CENTER", color = Color(0xFF4F46E5), fontSize = 9.sp,
                            fontWeight = FontWeight.ExtraBold, letterSpacing = 1.1.sp)
                        Text("Support attention", color = Color(0xFF0F172A),
                            style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold)
                        Text("Track school and parent requests in one place.", color = Color(0xFF64748B),
                            style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }
        item { Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            AdminMetric("Open", dashboard.openTickets, Modifier.weight(1f))
            AdminMetric("In progress", dashboard.inProgressTickets, Modifier.weight(1f))
        } }
        item { Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            AdminMetric("Urgent", dashboard.urgentTickets, Modifier.weight(1f))
            AdminMetric("Parent queries", dashboard.parentQueries, Modifier.weight(1f))
        } }
        item { SectionHeading("Latest tickets") }
        if (dashboard.recentTickets.isEmpty()) item {
            Surface(Modifier.fillMaxWidth(), shape = MaterialTheme.shapes.large, color = Color.White,
                border = BorderStroke(1.dp, Color(0xFFE0E7FF))) {
                Text("No tickets yet", Modifier.padding(18.dp), color = Color(0xFF64748B))
            }
        }
        items(dashboard.recentTickets, key = { it.id }) { ticket ->
            Card(onClick = { onTicket(ticket.id) },
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                shape = RoundedCornerShape(16.dp), border = BorderStroke(1.dp, Color(0xFFE0E7FF))) {
                Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(ticket.number + if (ticket.parentQuery) " · Parent query" else "",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.primary)
                        Text(ticket.subject, fontWeight = FontWeight.SemiBold,
                            maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(ticket.status.replace('_', ' ') + " · " + ticket.priority,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    Icon(Lucide.ArrowRight,
                        contentDescription = "Open ticket")
                }
            }
        }
        item { Button(onClick = onAllQueries, modifier = Modifier.fillMaxWidth().height(50.dp),
            shape = RoundedCornerShape(16.dp)) {
            Text("View all parent queries")
        } }
    }
}

@Composable
private fun MoreTab(
    school: MobileContext,
    dashboard: AdminDashboard?,
    modifier: Modifier,
    onSection: (String) -> Unit,
    onAnnouncement: () -> Unit,
    onHomework: () -> Unit,
    onSwitchAccount: () -> Unit,
    onSignOut: () -> Unit,
) {
    if (school.role !in setOf("SUPER_ADMIN", "SCHOOL_ADMIN")) {
        StaffToolsTab(school, dashboard, modifier, onSection, onSwitchAccount, onSignOut)
        return
    }
    val darkTheme = MaterialTheme.colorScheme.background.luminance() < 0.5f
    val tools = listOf(
        AdminTool("Attendance", "LIVE OPERATIONS", "Sessions, absences and daily status", Lucide.CalendarCheck, "attendance", listOf(Color(0xFF818CF8), Color(0xFF4F46E5))),
        AdminTool("Students", "PEOPLE", "Profiles, enrollment and records", Lucide.UserRoundSearch, "students", listOf(Color(0xFF93C5FD), Color(0xFF2563EB))),
        AdminTool("Teachers", "TEAM", "Faculty directory and allocations", Lucide.BriefcaseBusiness, "teachers", listOf(Color(0xFFC4B5FD), Color(0xFF7C3AED))),
        AdminTool("Classes", "ACADEMICS", "Classes, sections and strength", Lucide.School, "classes", listOf(Color(0xFF818CF8), Color(0xFF4F46E5))),
        AdminTool("Homework", "ACADEMICS", "Publish work to a class or section", Lucide.BookOpenCheck, "homework", listOf(Color(0xFFC4B5FD), Color(0xFF7C3AED))),
        AdminTool("Fees", "FINANCE", "Payments and outstanding balances", Lucide.BadgeIndianRupee, "fees", listOf(Color(0xFF93C5FD), Color(0xFF2563EB))),
        AdminTool("Leave", "APPROVALS", "Review requests that need action", Lucide.ClipboardCheck, "leave", listOf(Color(0xFF818CF8), Color(0xFF4F46E5))),
        AdminTool("Timetable", "PLANNING", "The live academic schedule", Lucide.CalendarClock, "timetable", listOf(Color(0xFF93C5FD), Color(0xFF2563EB))),
        AdminTool("Exams", "ASSESSMENT", "Schedules, marks and results", Lucide.BookOpenCheck, "exams", listOf(Color(0xFFC4B5FD), Color(0xFF7C3AED))),
        AdminTool("Calendar", "SCHOOL LIFE", "Events, holidays and milestones", Lucide.CalendarRange, "calendar", listOf(Color(0xFF818CF8), Color(0xFF4F46E5))),
        AdminTool("Announcements", "COMMUNICATION", "Send targeted school updates", Lucide.Megaphone, "announcements", listOf(Color(0xFFC4B5FD), Color(0xFF7C3AED))),
        AdminTool("Fee collection", "COLLECTIONS", "Pending installments and follow-up", Lucide.ReceiptIndianRupee, "fee-collection", listOf(Color(0xFF93C5FD), Color(0xFF2563EB))),
        AdminTool("Admissions", "GROWTH", "New applications and onboarding", Lucide.UserRoundPlus, "admissions", listOf(Color(0xFF818CF8), Color(0xFF4F46E5))),
        AdminTool("Library", "RESOURCES", "Books, copies and shelf records", Lucide.Library, "library", listOf(Color(0xFF93C5FD), Color(0xFF2563EB))),
        AdminTool("Transport", "OPERATIONS", "Routes, vehicles and student assignments", Lucide.Bus, "transport", listOf(Color(0xFF86EFAC), Color(0xFF059669))),
        AdminTool("Inventory", "ASSETS", "Stock, condition and reorder alerts", Lucide.Boxes, "inventory", listOf(Color(0xFFFDE68A), Color(0xFFD97706))),
        AdminTool("Birthdays", "SCHOOL LIFE", "Upcoming student birthdays", Lucide.Cake, "birthdays", listOf(Color(0xFFF0ABFC), Color(0xFFA21CAF))),
        AdminTool("Principal command centre", "LIVE REVIEW", "Approvals, interventions and parent–teacher conversations", Lucide.ClipboardCheck, "command-centre", listOf(Color(0xFF818CF8), Color(0xFF4338CA))),
        AdminTool("Strategic workflows", "ACTION CENTER", "Owned work, deadlines and interventions", Lucide.ClipboardCheck, "workflows", listOf(Color(0xFFFDA4AF), Color(0xFFBE123C))),
    )
    val enabledTools = tools.filter { adminToolAllowed(it.destination, school.staffModules, true) }
        .sortedBy { when (it.destination) { "admissions" -> 0; "command-centre" -> 1; "workflows" -> 2; else -> 3 } }
    var search by rememberSaveable(school.schoolSlug) { mutableStateOf("") }
    val filteredTools = enabledTools.filter { search.isBlank() || it.label.contains(search.trim(), true) || it.description.contains(search.trim(), true) }
    LazyColumn(
        modifier.fillMaxSize().background(
            Brush.verticalGradient(
                if (darkTheme) listOf(Color(0xFF060A13), Color(0xFF09101D), Color(0xFF060A13))
                else listOf(Color(0xFFF8FAFC), Color(0xFFF4F6FF), Color(0xFFF8FAFC)),
            ),
        ),
        contentPadding = PaddingValues(horizontal = 18.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        item {
            SchoolCommandHero(school, dashboard, enabledTools.size)
        }
        if (dashboard != null && school.staffModules.containsAll(listOf("CALENDAR", "SUPPORT", "COMMUNICATION"))) item { DecisionCommandPanel(dashboard, onSection) }
        item { OutlinedTextField(value = search, onValueChange = { search = it.take(100) }, modifier = Modifier.fillMaxWidth(), singleLine = true, placeholder = { Text("Find a school tool") }, leadingIcon = { Icon(Lucide.Search, contentDescription = null) }) }
        items(filteredTools, key = { it.destination }) { tool ->
            WideAdminTool(tool) { destination ->
                when (destination) {
                    "homework" -> onHomework()
                    "announcements" -> onAnnouncement()
                    else -> onSection(destination)
                }
            }
        }
        if (filteredTools.isEmpty()) item { EmptyHomeCard("No matching tools", "Try another search or review school module access.") }
        item { PremiumSectionTitle("Account", "Manage the administrator signed in on this device") }
        item { AdminAccountActions(school, onSwitchAccount, onSignOut) }
        item { Spacer(Modifier.height(8.dp)) }
    }
}

@Composable
private fun StaffToolsTab(
    school: MobileContext,
    dashboard: AdminDashboard?,
    modifier: Modifier,
    onSection: (String) -> Unit,
    onSwitchAccount: () -> Unit,
    onSignOut: () -> Unit,
) {
    val modules = school.staffModules
    val tools = buildList {
        if ("STUDENTS" in modules) add(AdminTool("Students", "PEOPLE", "Search the active student directory", Lucide.UserRoundSearch, "students", listOf(Color(0xFF93C5FD), Color(0xFF2563EB))))
        if ("FEES" in modules) {
            add(AdminTool("Fee payments", "FINANCE", "Review payment and receipt history", Lucide.BadgeIndianRupee, "fees", listOf(Color(0xFF86EFAC), Color(0xFF059669))))
            add(AdminTool("Fee follow-up", "COLLECTIONS", "Pending installments and balances", Lucide.ReceiptIndianRupee, "fee-collection", listOf(Color(0xFF6EE7B7), Color(0xFF047857))))
        }
        if ("STAFF" in modules) add(AdminTool("Staff & attendance", "PAYROLL", "Today’s staff attendance register", Lucide.BriefcaseBusiness, "staff", listOf(Color(0xFFC4B5FD), Color(0xFF7C3AED))))
        if ("INVENTORY" in modules) add(AdminTool("Inventory", "ASSETS", "Stock, condition and reorder alerts", Lucide.Boxes, "inventory", listOf(Color(0xFFFDE68A), Color(0xFFD97706))))
        if ("ADMISSIONS" in modules) add(AdminTool("Admissions", "FRONT DESK", "Applications awaiting front-office follow-up", Lucide.UserRoundPlus, "admissions", listOf(Color(0xFF818CF8), Color(0xFF4F46E5))))
        if ("FRONT_OFFICE" in modules) {
            add(AdminTool("Visitors", "SECURITY", "Gate passes and visitor check-in status", Lucide.UserRoundSearch, "visitors", listOf(Color(0xFF93C5FD), Color(0xFF2563EB))))
            add(AdminTool("Student health", "CARE", "Clinic visits and follow-up records", Lucide.Activity, "health", listOf(Color(0xFFFDA4AF), Color(0xFFE11D48))))
            add(AdminTool("Student pickup", "SAFETY", "Authorized pickup people and codes", Lucide.Bus, "pickup", listOf(Color(0xFF86EFAC), Color(0xFF059669))))
            add(AdminTool("Maintenance", "FACILITIES", "Open facility and equipment issues", Lucide.CircleAlert, "maintenance", listOf(Color(0xFFFDE68A), Color(0xFFD97706))))
        }
        if ("SUPPORT" in modules) add(AdminTool("Queries", "SUPPORT", "School and parent support follow-up", Lucide.MessageSquareText, "queries", listOf(Color(0xFFC4B5FD), Color(0xFF7C3AED))))
        if ("SUPPORT" in modules) add(AdminTool("Strategic workflows", "ACTION CENTER", "Owned work, deadlines and interventions", Lucide.ClipboardCheck, "workflows", listOf(Color(0xFFFDA4AF), Color(0xFFBE123C))))
    }
    val darkTheme = MaterialTheme.colorScheme.background.luminance() < 0.5f
    LazyColumn(
        modifier.fillMaxSize().background(
            Brush.verticalGradient(
                if (darkTheme) listOf(Color(0xFF060A13), Color(0xFF09101D), Color(0xFF060A13))
                else listOf(Color(0xFFF8FAFC), Color(0xFFF4F6FF), Color(0xFFF8FAFC)),
            ),
        ),
        contentPadding = PaddingValues(horizontal = 18.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item { SchoolCommandHero(school, dashboard, tools.size) }
        item {
            PremiumSectionTitle(
                if (school.role == "ACCOUNTANT") "Accounts workspace" else "Front desk workspace",
                "Only tools allowed for this account are shown",
            )
        }
        items(tools, key = { it.destination }) { tool -> WideAdminTool(tool, onSection) }
        if (tools.isEmpty()) item {
            EmptyHomeCard("No mobile modules assigned", "Ask a school administrator to review this account’s module permissions.")
        }
        item { PremiumSectionTitle("Account", "Manage the account signed in on this device") }
        item { AdminAccountActions(school, onSwitchAccount, onSignOut) }
        item { Spacer(Modifier.height(8.dp)) }
    }
}

@Composable
private fun AdminAccountActions(
    school: MobileContext,
    onSwitchAccount: () -> Unit,
    onSignOut: () -> Unit,
) {
    val darkTheme = MaterialTheme.colorScheme.background.luminance() < 0.5f
    val shape = RoundedCornerShape(24.dp)
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = shape,
        color = if (darkTheme) Color(0xFF121B2A) else Color.White,
        border = BorderStroke(
            1.dp,
            if (darkTheme) Color.White.copy(alpha = .10f) else Color(0xFFD7DFEC),
        ),
    ) {
        Column(Modifier.fillMaxWidth().padding(8.dp)) {
            Column(Modifier.padding(horizontal = 12.dp, vertical = 10.dp)) {
                Text(school.userName, fontWeight = FontWeight.ExtraBold,
                    color = MaterialTheme.colorScheme.onSurface)
                Text(school.role.replace('_', ' ').lowercase().replaceFirstChar { it.uppercase() },
                    fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            AdminAccountAction(
                icon = Icons.Default.SwapHoriz,
                title = "Switch account or role",
                subtitle = "Choose another linked profile",
                tint = Color(0xFF3154D9),
                onClick = onSwitchAccount,
            )
            AdminAccountAction(
                icon = Icons.AutoMirrored.Filled.Logout,
                title = "Sign out",
                subtitle = "Sign out completely on this device",
                tint = Color(0xFFDC2626),
                onClick = onSignOut,
            )
        }
    }
}

@Composable
private fun AdminAccountAction(
    icon: ImageVector,
    title: String,
    subtitle: String,
    tint: Color,
    onClick: () -> Unit,
) {
    Surface(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        color = Color.Transparent,
    ) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 13.dp),
            verticalAlignment = Alignment.CenterVertically) {
            Surface(shape = RoundedCornerShape(14.dp), color = tint.copy(alpha = .12f)) {
                Icon(icon, null, tint = tint, modifier = Modifier.padding(10.dp).size(20.dp))
            }
            Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                Text(title, fontWeight = FontWeight.Bold, color = tint)
                Text(subtitle, fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Icon(Lucide.ArrowRight, null, tint = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.size(18.dp))
        }
    }
}

private data class AdminTool(
    val label: String,
    val eyebrow: String,
    val description: String,
    val icon: ImageVector,
    val destination: String,
    val colors: List<Color>,
)

@Composable
private fun SchoolCommandHero(school: MobileContext, dashboard: AdminDashboard?, toolCount: Int) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        color = MaterialTheme.colorScheme.primaryContainer,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
            Text("SCHOOL WORKSPACE", color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
            Text(school.schoolName, color = MaterialTheme.colorScheme.onPrimaryContainer, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            Text(school.userName, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium)
            Text("$toolCount available tools" + (dashboard?.academicYear?.let { " · $it" } ?: ""), color = MaterialTheme.colorScheme.onPrimaryContainer, style = MaterialTheme.typography.labelMedium)
        }
    }
}

@Composable
private fun DecisionCommandPanel(dashboard: AdminDashboard?, onSection: (String) -> Unit) {
    val darkTheme = MaterialTheme.colorScheme.background.luminance() < 0.5f
    val pendingLeave = dashboard?.pendingLeaveRequests ?: 0
    val supportAttention = dashboard?.let { it.urgentTickets + it.openTickets + it.inProgressTickets } ?: 0
    val unread = dashboard?.unreadAnnouncements ?: 0
    val totalAttention = pendingLeave + supportAttention
    val shape = RoundedCornerShape(27.dp)
    Surface(
        modifier = Modifier.fillMaxWidth().shadow(16.dp, shape,
            ambientColor = Color.Black.copy(alpha = if (darkTheme) .45f else .10f)),
        shape = shape,
        color = Color.Transparent,
        border = BorderStroke(1.dp, if (darkTheme) Color.White.copy(alpha = .11f)
            else Color(0xFFD5DDEA)),
    ) {
        Box(
            Modifier.fillMaxWidth().background(
                Brush.linearGradient(if (darkTheme)
                    listOf(Color(0xFF182133), Color(0xFF101725), Color(0xFF101B28))
                else listOf(Color(0xFFFFFFFF), Color(0xFFF2F6FD), Color(0xFFEAF1FA))),
            ),
        ) {
            Box(
                Modifier.fillMaxWidth().height(50.dp).align(Alignment.TopCenter)
                    .background(Brush.verticalGradient(listOf(
                        if (darkTheme) Color.White.copy(alpha = .08f) else Color.White.copy(alpha = .80f),
                        Color.Transparent,
                    ))),
            )
            Column(Modifier.fillMaxWidth().padding(18.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Surface(
                        shape = CircleShape,
                        color = if (totalAttention == 0) Color(0xFF15C993).copy(alpha = .16f)
                            else Color(0xFFFFB84D).copy(alpha = .16f),
                        border = BorderStroke(1.dp, if (totalAttention == 0) Color(0xFF15C993).copy(alpha = .35f)
                            else Color(0xFFFFB84D).copy(alpha = .35f)),
                    ) {
                        Icon(
                            if (totalAttention == 0) Lucide.Activity else Lucide.CircleAlert,
                            null,
                            tint = if (totalAttention == 0) Color(0xFF059669) else Color(0xFFD97706),
                            modifier = Modifier.padding(10.dp).size(20.dp),
                        )
                    }
                    Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                        Text("DECISION DECK", color = Color(0xFF7F91B2), fontSize = 9.sp,
                            fontWeight = FontWeight.Bold, letterSpacing = 1.2.sp)
                        Text(if (totalAttention == 0) "All systems clear" else "$totalAttention items need attention",
                            color = if (darkTheme) Color.White else Color(0xFF152033),
                            fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
                    }
                    Surface(shape = RoundedCornerShape(50.dp),
                        color = if (darkTheme) Color.White.copy(alpha = .07f) else Color(0xFFE4F7F0)) {
                        Text("LIVE", Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                            color = Color(0xFF047857), fontSize = 9.sp, fontWeight = FontWeight.ExtraBold,
                            letterSpacing = 1.sp)
                    }
                }
                Spacer(Modifier.height(16.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                    DecisionSignal("Approvals", pendingLeave, Color(0xFFFFBE55), Modifier.weight(1f)) {
                        onSection("leave")
                    }
                    DecisionSignal("Support", supportAttention, Color(0xFF9B86FF), Modifier.weight(1f)) {
                        onSection("queries")
                    }
                    DecisionSignal("Unread", unread, Color(0xFF51C7F2), Modifier.weight(1f), onClick = null)
                }
            }
        }
    }
}

@Composable
private fun DecisionSignal(
    label: String,
    value: Int,
    accent: Color,
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)?,
) {
    val darkTheme = MaterialTheme.colorScheme.background.luminance() < 0.5f
    Surface(
        onClick = { onClick?.invoke() },
        enabled = onClick != null,
        modifier = modifier,
        shape = MaterialTheme.shapes.large,
        color = if (darkTheme) Color.White.copy(alpha = .055f) else Color.White.copy(alpha = .72f),
        border = BorderStroke(1.dp, if (darkTheme) Color.White.copy(alpha = .075f)
            else Color(0xFFD8E0ED)),
    ) {
        Column(Modifier.padding(horizontal = 12.dp, vertical = 12.dp)) {
            Text(value.toString(), color = if (value > 0) accent
                else if (darkTheme) Color.White else Color(0xFF172033),
                fontSize = 22.sp, fontWeight = FontWeight.Black)
            Text(label, color = if (darkTheme) Color(0xFFA1ACC0) else Color(0xFF667085),
                fontSize = 10.sp, fontWeight = FontWeight.Medium)
        }
    }
}

@Composable
private fun CommandHeroChip(label: String) {
    Surface(color = Color.White.copy(alpha = .86f), shape = RoundedCornerShape(50.dp),
        border = BorderStroke(1.dp, Color(0xFFE0E7FF))) {
        Text(label, Modifier.padding(horizontal = 12.dp, vertical = 8.dp), color = Color(0xFF4338CA),
            fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun PremiumSectionTitle(title: String, subtitle: String) {
    val darkTheme = MaterialTheme.colorScheme.background.luminance() < 0.5f
    Column(Modifier.padding(top = 6.dp, bottom = 1.dp)) {
        Text(title, fontSize = 19.sp, fontWeight = FontWeight.ExtraBold,
            color = if (darkTheme) Color.White else Color(0xFF121A2A), letterSpacing = (-.2).sp)
        Text(subtitle, Modifier.padding(top = 2.dp), fontSize = 12.sp,
            color = if (darkTheme) Color(0xFF8F9BB3) else Color(0xFF68758C))
    }
}

@Composable
private fun FeaturedAdminTool(tool: AdminTool, onSection: (String) -> Unit) {
    val haptic = LocalHapticFeedback.current
    val shape = RoundedCornerShape(25.dp)
    Surface(onClick = { haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove); onSection(tool.destination) },
        shape = shape, color = Color.Transparent, border = BorderStroke(1.dp, Color(0xFFE0E7FF)),
        modifier = Modifier.fillMaxWidth()
            .shadow(10.dp, shape, ambientColor = Color(0xFF0F172A).copy(alpha = .06f))) {
        Box(Modifier.fillMaxWidth().background(Brush.linearGradient(listOf(
            Color.White, Color(0xFFF1F3FF), Color(0xFFF5F3FF),
        ))).padding(20.dp)) {
            Box(Modifier.size(120.dp).align(Alignment.TopEnd).offset(x = 42.dp, y = (-45).dp)
                .background(Color(0xFF818CF8).copy(alpha = .09f), CircleShape))
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Surface(shape = RoundedCornerShape(19.dp), color = Color(0xFF4F46E5),
                    shadowElevation = 5.dp) {
                    Icon(tool.icon, null, tint = Color.White, modifier = Modifier.padding(15.dp).size(30.dp))
                }
                Column(Modifier.weight(1f).padding(horizontal = 16.dp)) {
                    Text(tool.eyebrow, color = Color(0xFF4F46E5), fontSize = 9.sp,
                        fontWeight = FontWeight.Bold, letterSpacing = 1.1.sp)
                    Text(tool.label, color = Color(0xFF0F172A), fontSize = 20.sp,
                        fontWeight = FontWeight.ExtraBold)
                    Text(tool.description, color = Color(0xFF64748B), fontSize = 11.sp)
                }
                Icon(Lucide.ArrowRight, null, tint = Color(0xFF4F46E5), modifier = Modifier.size(22.dp))
            }
        }
    }
}

@Composable
private fun PremiumAdminTool(tool: AdminTool, modifier: Modifier = Modifier, onSection: (String) -> Unit) {
    val haptic = LocalHapticFeedback.current
    val darkTheme = MaterialTheme.colorScheme.background.luminance() < 0.5f
    val shape = RoundedCornerShape(24.dp)
    Surface(onClick = { haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove); onSection(tool.destination) },
        modifier = modifier.height(174.dp).shadow(10.dp, shape, ambientColor = tool.colors.last().copy(alpha = .09f)),
        shape = shape, color = Color.Transparent,
        border = BorderStroke(1.dp, if (darkTheme) Color.White.copy(alpha = .10f)
            else Color(0xFFD7DFEC))) {
        Box(Modifier.fillMaxSize().background(
            Brush.linearGradient(if (darkTheme) listOf(Color(0xFF172133), Color(0xFF0D1420))
            else listOf(Color.White, Color(0xFFF0F4FA))),
        )) {
            Box(Modifier.fillMaxWidth().height(48.dp).align(Alignment.TopCenter)
                .background(Brush.verticalGradient(listOf(
                    Color.White.copy(alpha = if (darkTheme) .08f else .92f), Color.Transparent,
                ))))
            Column(Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.SpaceBetween) {
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.Top) {
                    GlossyLucideIcon(tool.icon, tool.colors, 48.dp)
                    Spacer(Modifier.weight(1f))
                    Icon(Lucide.ArrowRight, null,
                        tint = if (darkTheme) Color(0xFF7E8AA2) else Color(0xFF8793A8),
                        modifier = Modifier.size(18.dp))
                }
                Column {
                    Text(tool.eyebrow, color = if (darkTheme) tool.colors.first() else tool.colors.last(),
                        fontSize = 8.sp, fontWeight = FontWeight.Bold,
                        letterSpacing = .9.sp)
                    Text(tool.label, Modifier.padding(top = 3.dp),
                        color = if (darkTheme) Color.White else Color(0xFF172033),
                        fontSize = 16.sp, fontWeight = FontWeight.ExtraBold)
                    Text(tool.description, Modifier.padding(top = 3.dp), maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                        color = if (darkTheme) Color(0xFF9AA6BB) else Color(0xFF667085), fontSize = 10.sp,
                        lineHeight = 14.sp)
                }
            }
        }
    }
}

@Composable
private fun WideAdminTool(tool: AdminTool, onSection: (String) -> Unit) {
    val haptic = LocalHapticFeedback.current
    val darkTheme = MaterialTheme.colorScheme.background.luminance() < 0.5f
    val shape = RoundedCornerShape(22.dp)
    Surface(onClick = { haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove); onSection(tool.destination) },
        modifier = Modifier.fillMaxWidth(), shape = shape,
        color = Color.Transparent, border = BorderStroke(1.dp,
            if (darkTheme) Color.White.copy(alpha = .10f) else Color(0xFFD7DFEC))) {
        Box(Modifier.fillMaxWidth().background(
            Brush.linearGradient(if (darkTheme) listOf(Color(0xFF151F30), Color(0xFF0B121E))
            else listOf(Color.White, Color(0xFFF0F4FA))),
        )) {
            Box(Modifier.fillMaxWidth().height(34.dp).align(Alignment.TopCenter)
                .background(Brush.verticalGradient(listOf(
                    Color.White.copy(alpha = if (darkTheme) .07f else .90f), Color.Transparent,
                ))))
            Row(Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                GlossyLucideIcon(tool.icon, tool.colors, 49.dp)
                Column(Modifier.weight(1f).padding(horizontal = 14.dp)) {
                    Text(tool.eyebrow, color = if (darkTheme) tool.colors.first() else tool.colors.last(),
                        fontSize = 8.sp, fontWeight = FontWeight.Bold,
                        letterSpacing = .9.sp)
                    Text(tool.label, color = if (darkTheme) Color.White else Color(0xFF172033),
                        fontSize = 15.sp, fontWeight = FontWeight.ExtraBold)
                    Text(tool.description,
                        color = if (darkTheme) Color(0xFF9AA6BB) else Color(0xFF667085), fontSize = 10.sp,
                        maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                Surface(shape = CircleShape,
                    color = if (darkTheme) Color.White.copy(alpha = .07f) else Color(0xFFE7EDF6),
                    border = BorderStroke(1.dp, if (darkTheme) Color.White.copy(alpha = .08f)
                        else Color(0xFFD7DFEC))) {
                    Icon(Lucide.ArrowRight, null, modifier = Modifier.padding(9.dp).size(17.dp),
                        tint = if (darkTheme) Color(0xFFB4BED0) else Color(0xFF657187))
                }
            }
        }
    }
}

@Composable
private fun GlossyLucideIcon(
    icon: ImageVector,
    colors: List<Color>,
    size: androidx.compose.ui.unit.Dp,
) {
    val darkTheme = MaterialTheme.colorScheme.background.luminance() < 0.5f
    val shape = RoundedCornerShape(size * 0.34f)
    Surface(
        modifier = Modifier.size(size).shadow(7.dp, shape,
            ambientColor = colors.last().copy(alpha = if (darkTheme) .22f else .12f),
            spotColor = colors.last().copy(alpha = if (darkTheme) .26f else .14f)),
        shape = shape,
        color = Color.Transparent,
        border = BorderStroke(1.dp, if (darkTheme) colors.first().copy(alpha = .42f)
            else colors.first().copy(alpha = .28f)),
    ) {
        Box(
            Modifier.fillMaxSize().background(
                Brush.linearGradient(if (darkTheme)
                    listOf(colors.first().copy(alpha = .46f), colors.last().copy(alpha = .25f))
                else listOf(Color.White, colors.first().copy(alpha = .16f))),
            ),
            contentAlignment = Alignment.Center,
        ) {
            Box(Modifier.fillMaxWidth().height(size * .42f).align(Alignment.TopCenter)
                .background(Brush.verticalGradient(listOf(Color.White.copy(alpha = .38f), Color.Transparent))))
            Icon(imageVector = icon, contentDescription = null,
                tint = if (darkTheme) Color.White else colors.last(), modifier = Modifier.size(size * .44f))
        }
    }
}

@Composable
private fun ReportMetric(label: String, value: String, modifier: Modifier = Modifier) {
    Card(modifier, colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        shape = RoundedCornerShape(16.dp), border = BorderStroke(1.dp, Color(0xFFE0E7FF))) {
        Column(Modifier.fillMaxWidth().padding(15.dp)) {
            Text(value, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.primary, maxLines = 1)
            Text(label, style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
private fun ReportPanel(title: String, subtitle: String, content: @Composable () -> Unit) {
    Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        shape = MaterialTheme.shapes.large, border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)) {
        Column(Modifier.fillMaxWidth().padding(18.dp)) {
            Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            Text(subtitle, style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(16.dp))
            content()
        }
    }
}

@Composable
private fun ReportBars(rows: List<Pair<String, Double>>, maximum: Double? = null, suffix: String) {
    if (rows.isEmpty()) {
        Text("No data in this period", color = MaterialTheme.colorScheme.onSurfaceVariant)
        return
    }
    val ceiling = maximum ?: rows.maxOf { it.second }.coerceAtLeast(1.0)
    Column(verticalArrangement = Arrangement.spacedBy(11.dp)) {
        rows.forEach { (label, value) ->
            Column {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(label, style = MaterialTheme.typography.bodySmall, maxLines = 1,
                        modifier = Modifier.weight(1f))
                    Text("${formatNumber(value)}$suffix", style = MaterialTheme.typography.bodySmall,
                        fontWeight = FontWeight.Bold)
                }
                Spacer(Modifier.height(5.dp))
                ProgressBar(value / ceiling)
            }
        }
    }
}

@Composable
private fun ProgressBar(fraction: Double) {
    Box(Modifier.fillMaxWidth().height(8.dp).background(MaterialTheme.colorScheme.primaryContainer,
        RoundedCornerShape(50))) {
        Box(Modifier.fillMaxWidth(fraction.coerceIn(0.0, 1.0).toFloat()).height(8.dp)
            .background(Brush.horizontalGradient(listOf(Color(0xFF4F46E5), Color(0xFF38BDF8))),
                RoundedCornerShape(50)))
    }
}

private fun formatNumber(value: Double) = if (value % 1.0 == 0.0) value.toInt().toString()
    else String.format(Locale.US, "%.1f", value)

private fun formatPercent(value: Double) = "${formatNumber(value)}%"

private fun formatMoney(value: Double): String = NumberFormat.getCurrencyInstance(Locale.forLanguageTag("en-IN"))
    .apply { maximumFractionDigits = 0 }.format(value)

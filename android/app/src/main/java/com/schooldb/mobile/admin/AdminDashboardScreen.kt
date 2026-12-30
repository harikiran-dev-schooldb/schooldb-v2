package com.schooldb.mobile.admin
import com.schooldb.mobile.ui.SchoolDbPremiumDialog

import com.schooldb.mobile.ui.WorkspacePanel
import com.schooldb.mobile.ui.WorkspaceFilterChip

import androidx.activity.compose.BackHandler
import com.schooldb.mobile.admin.AdminNavigation as WorkspaceNavigation
import com.schooldb.mobile.ui.WorkspaceDestination
import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.animateFloatAsState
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
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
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
import com.schooldb.mobile.admin.AdminRootHeader as SchoolDbRoleHeader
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
import com.composables.icons.lucide.Shield
import com.composables.icons.lucide.ShieldCheck
import com.composables.icons.lucide.CalendarCheck
import com.composables.icons.lucide.CalendarClock
import com.composables.icons.lucide.CalendarRange
import com.composables.icons.lucide.ChartNoAxesColumnIncreasing
import com.composables.icons.lucide.CircleAlert
import com.composables.icons.lucide.ClipboardCheck
import com.composables.icons.lucide.GraduationCap
import com.composables.icons.lucide.House
import com.composables.icons.lucide.LayoutGrid
import com.composables.icons.lucide.Library
import com.composables.icons.lucide.ChevronDown
import com.composables.icons.lucide.ChevronUp
import com.composables.icons.lucide.Megaphone
import com.composables.icons.lucide.MessageSquareText
import com.composables.icons.lucide.LogOut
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
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.update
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

internal data class AdminClassAttendance(
    val name: String,
    val present: Int,
    val total: Int,
    val percentage: Double,
)

internal data class AdminAttendancePosition(
    val percentage: Double?,
    val present: Int,
    val absent: Int,
    val late: Int,
    val leave: Int,
    val target: Double,
    val lowAttendanceCount: Int,
    val threshold: Int,
    val countingRule: String,
    val topClasses: List<AdminClassAttendance>,
)

internal data class AdminCollectionsPosition(
    val today: Double,
    val thisMonth: Double,
    val paymentCount: Int,
    val outstanding: Double,
    val efficiency: Double,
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
    val attendance: AdminAttendancePosition? = null,
    val collections: AdminCollectionsPosition? = null,
    val pendingAdmissions: Int? = null,
    val unmarkedAttendanceToday: Int = 0,
    val dataAsOf: String? = null,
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

    private var dashboardJob: Job? = null

    fun refresh(forceRefresh: Boolean = false) {
        if (dashboardJob?.isActive == true) return
        if (mutableState.value.loading && mutableState.value.dashboard != null) return
        mutableState.update { current -> current.copy(loading = true, error = null) }
        dashboardJob = viewModelScope.launch(Dispatchers.IO) {
            try {
                val data = withContext(Dispatchers.IO) {
                    api.get("api/v1/mobile/admin/dashboard", cacheTtlMillis = 120_000L,
                        forceRefresh = forceRefresh)
                }
                val rows = data.getJSONArray("recentTickets")
                val announcementRows = data.optJSONArray("announcements")
                val eventRows = data.optJSONArray("upcomingEvents")
                val dashboard = AdminDashboard(
                    attendance = data.optJSONObject("attendance")?.let { attendance ->
                        val classes = attendance.optJSONArray("topClasses")
                        val present = attendance.optInt("present")
                        val absent = attendance.optInt("absent")
                        val late = attendance.optInt("late")
                        val leave = attendance.optInt("leave")
                        AdminAttendancePosition(
                            percentage = attendance.optDouble("attendancePercentage").takeIf {
                                it.isFinite() && present + absent + late + leave > 0
                            },
                            present = present,
                            absent = absent,
                            late = late,
                            leave = leave,
                            target = attendance.optDouble("target"),
                            lowAttendanceCount = attendance.optInt("lowAttendanceCount"),
                            threshold = attendance.optInt("threshold"),
                            countingRule = attendance.optString("countingRule"),
                            topClasses = (0 until (classes?.length() ?: 0)).mapNotNull { index ->
                                classes?.optJSONObject(index)?.let { row ->
                                    AdminClassAttendance(row.optString("className"), row.optInt("present"),
                                        row.optInt("totalStudents"), row.optDouble("attendancePercentage"))
                                }
                            },
                        )
                    },
                    collections = data.optJSONObject("collections")?.let { fees ->
                        AdminCollectionsPosition(fees.optDouble("today"), fees.optDouble("thisMonth"),
                            fees.optInt("thisMonthPaymentCount"), fees.optDouble("outstanding"), fees.optDouble("collectionEfficiency"))
                    },
                    unmarkedAttendanceToday = data.optInt("unmarkedAttendanceToday"),
                    pendingAdmissions = data.optInt("pendingAdmissions").takeUnless { data.isNull("pendingAdmissions") },
                    dataAsOf = data.optString("dataAsOf").takeUnless { data.isNull("dataAsOf") },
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
                mutableState.update { current -> current.copy(dashboard = dashboard, loading = false, error = null) }
            } catch (cancel: CancellationException) {
                throw cancel
            } catch (error: Exception) {
                mutableState.update { current -> current.copy(
                    loading = false,
                    error = when (error) {
                        is ApiException -> error.message
                        is IOException -> "Could not reach SchoolDB. Check your connection."
                        else -> "Could not load the admin dashboard."
                    },
                ) }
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
        mutableState.update { current -> current.copy(reportLoading = true, reportError = null) }
        viewModelScope.launch(Dispatchers.IO) {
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
                mutableState.update { current -> current.copy(
                    report = report, reportLoading = false, reportError = null,
                    reportFromOfflineCopy = fromOfflineCopy,
                ) }
            } catch (cancel: CancellationException) {
                throw cancel
            } catch (error: Exception) {
                mutableState.update { current -> current.copy(
                    reportLoading = false,
                    reportError = when (error) {
                        is ApiException -> error.message
                        is IOException -> "Could not reach SchoolDB. Check your connection."
                        else -> "Could not load reports."
                    },
                ) }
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
    openNotificationId: String? = null,
    openNotificationDestination: String? = null,
    onNotificationOpened: () -> Unit = {},
) {
    AdminWorkspaceTheme {
        AdminWorkspaceContent(
            school = school,
            refreshKey = refreshKey,
            onSwitchAccount = onSwitchAccount,
            onSignOut = onSignOut,
            openNotificationId = openNotificationId,
            openNotificationDestination = openNotificationDestination,
            onNotificationOpened = onNotificationOpened,
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun AdminWorkspaceContent(
    school: MobileContext,
    refreshKey: Int,
    onSwitchAccount: () -> Unit,
    onSignOut: () -> Unit,
    openNotificationId: String? = null,
    openNotificationDestination: String? = null,
    onNotificationOpened: () -> Unit = {},
) {
    val supportContext = androidx.compose.ui.platform.LocalContext.current
    val viewModel: AdminDashboardViewModel = viewModel(key = "admin-dashboard-${school.schoolSlug}")
    val state by viewModel.state.collectAsStateWithLifecycle()
    val isAdministrator = school.role in setOf("SUPER_ADMIN", "SCHOOL_ADMIN")
    val pageState = rememberSaveableStateHolder()
    val pageScope = "${school.schoolSlug}:${school.role}:$refreshKey"
    val hasDashboard = "DASHBOARD" in school.staffModules
    val hasReports = isAdministrator && "REPORTS" in school.staffModules
    var selectedTab by rememberSaveable(school.schoolSlug) { mutableStateOf("Home") }
    var selectedSection by rememberSaveable(school.schoolSlug) { mutableStateOf<String?>(null) }
    var destinationFilter by rememberSaveable(school.schoolSlug) { mutableStateOf("") }
    var destinationAcademicYearId by rememberSaveable(school.schoolSlug) { mutableStateOf("") }
    var destinationInstallmentName by rememberSaveable(school.schoolSlug) { mutableStateOf("") }
    var selectedTicket by rememberSaveable(school.schoolSlug) { mutableStateOf<String?>(null) }
    var recordSection by rememberSaveable(school.schoolSlug) { mutableStateOf<String?>(null) }
    var recordId by rememberSaveable(school.schoolSlug) { mutableStateOf<String?>(null) }
    var selectedStudent by rememberSaveable(school.schoolSlug) { mutableStateOf<String?>(null) }
    var showAnnouncements by rememberSaveable(school.schoolSlug) { mutableStateOf(false) }
    var showAnnouncementComposer by rememberSaveable(school.schoolSlug) { mutableStateOf(false) }
    var showHomeworkComposer by rememberSaveable(school.schoolSlug) { mutableStateOf(false) }
    var homeworkRevision by rememberSaveable(school.schoolSlug) { mutableStateOf(0) }
    var showSignOutConfirmation by rememberSaveable(school.schoolSlug) { mutableStateOf(false) }
    var showGlobalSearch by remember(school.schoolSlug) { mutableStateOf(false) }
    var admissionsQuery by remember(school.schoolSlug) { mutableStateOf("") }
    fun openModule(section: String, filter: String = "", academicYearId: String = "", installmentName: String = "") {
        destinationFilter = filter
        destinationAcademicYearId = academicYearId
        destinationInstallmentName = installmentName
        selectedSection = section
    }
    LaunchedEffect(school.schoolSlug, school.schoolName) {
        if (school.schoolSlug.isNotBlank()) {
            com.schooldb.mobile.preferences.AppPreferences.rememberSchoolCode(school.schoolSlug, school.schoolName)
        }
    }
    LaunchedEffect(selectedTab) {
        if (selectedTab == "Students" || selectedTab == "Queries") selectedTab = "More"
    }
    LaunchedEffect(openNotificationId, openNotificationDestination) {
        if (!openNotificationId.isNullOrBlank()) {
            val destination = openNotificationDestination.orEmpty().substringBefore('|').uppercase()
            when (destination) {
                "LEAVE_REQUEST" -> if (adminToolAllowed("leave", school.staffModules, isAdministrator)) openModule("leave") else showAnnouncements = true
                "ATTENDANCE", "ATTENDANCE_SUMMARY" -> if (adminToolAllowed("attendance", school.staffModules, isAdministrator)) openModule("attendance") else showAnnouncements = true
                "FEES", "PAYMENT" -> if (adminToolAllowed("fees", school.staffModules, isAdministrator)) openModule("fees") else showAnnouncements = true
                "HOMEWORK" -> if (adminToolAllowed("homework", school.staffModules, isAdministrator)) openModule("homework") else showAnnouncements = true
                "EXAM", "RESULTS" -> if (adminToolAllowed("exams", school.staffModules, isAdministrator)) openModule("exams") else showAnnouncements = true
                else -> showAnnouncements = true
            }
            if (hasDashboard) viewModel.refresh(forceRefresh = true)
            onNotificationOpened()
        }
    }
    BackHandler(enabled = selectedTab != "Home" || selectedSection != null || selectedTicket != null || selectedStudent != null || recordId != null || showAnnouncements || showAnnouncementComposer || showHomeworkComposer) {
        when {
            showAnnouncementComposer -> showAnnouncementComposer = false
            showHomeworkComposer -> showHomeworkComposer = false
            selectedTicket != null -> selectedTicket = null
            selectedStudent != null -> selectedStudent = null
            recordId != null -> { recordId = null; recordSection = null }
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
            onPublished = { showHomeworkComposer = false; homeworkRevision++ },
        )
        return
    }
    if (selectedSection == "homework") {
        AdminHomeworkListScreen(onBack = { selectedSection = null },
            onCreate = { showHomeworkComposer = true }, revision = homeworkRevision)
        return
    }
    if (selectedSection == "timetable" && adminToolAllowed("timetable", school.staffModules, isAdministrator)) {
        AdminTimetableScreen(onBack = { selectedSection = null })
        return
    }
    if (selectedSection == "classes" && adminToolAllowed("classes", school.staffModules, isAdministrator)) {
        AdminClassesScreen(
            onBack = { selectedSection = null },
            onClass = { id ->
                recordSection = "classes"
                recordId = id
            },
        )
        return
    }
    if (selectedSection == "fees" && adminToolAllowed("fees", school.staffModules, isAdministrator)) {
        AdminPaymentHistoryScreen(
            initialAcademicYearId = destinationAcademicYearId,
            onBack = { selectedSection = null },
            onReceipt = { id ->
                recordSection = "fees"
                recordId = id
            },
        )
        return
    }
    if (selectedSection == "fee-collection" && adminToolAllowed("fee-collection", school.staffModules, isAdministrator)) {
        AdminOutstandingFeesScreen(
            initialAcademicYearId = destinationAcademicYearId,
            initialFilter = destinationFilter,
            initialInstallmentName = destinationInstallmentName,
            canOpenStudents = school.role != "ACCOUNTANT" && "STUDENTS" in school.staffManagedModules,
            onBack = { selectedSection = null },
            onStudent = { if (school.role != "ACCOUNTANT") selectedStudent = it },
        )
        return
    }
    if (showAnnouncements) {
        AdminNotificationsScreen(
            onBack = {
                showAnnouncements = false
                if (hasDashboard) viewModel.refresh(forceRefresh = true)
            },
            onCreate = if (isAdministrator && "COMMUNICATION" in school.staffManagedModules) {
                {
                    showAnnouncements = false
                    showAnnouncementComposer = true
                }
            } else null,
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
    val detailSection = recordSection
    val detailId = recordId
    if (detailSection != null && detailId != null && adminToolAllowed(detailSection, school.staffModules, isAdministrator)) {
        pageState.SaveableStateProvider("$pageScope:record:$detailSection:$detailId") {
            AdminRecordScreen(
                detailSection, detailId,
                canPublish = isAdministrator && "LEARNING" in school.staffManagedModules,
                onBack = { recordId = null; recordSection = null },
                onStudent = if (school.role != "ACCOUNTANT" && "STUDENTS" in school.staffManagedModules) {
                    { selectedStudent = it }
                } else null,
            )
        }
        return
    }
    if (selectedSection == "command-centre") {
        if (isAdministrator) {
            PrincipalCommandCentre(school, onBack = { selectedSection = null },
                onSection = { openModule(it) })
        } else {
            Column(Modifier.padding(20.dp)) {
                Text("Administrator access required.")
                Button(onClick = { selectedSection = null }) { Text("Back") }
            }
        }
        return
    }
    if (selectedSection == "admissions" && "ADMISSIONS" in school.staffModules) {
        pageState.SaveableStateProvider("$pageScope:admissions:$destinationFilter") {
            MobileAdmissionsScreen(school, onBack = { selectedSection = null; admissionsQuery = "" },
                initialQuery = admissionsQuery, initialStatus = destinationFilter)
        }
        return
    }
    selectedSection?.let { section ->
        if (!adminToolAllowed(section, school.staffModules, isAdministrator)) {
            Column(Modifier.padding(20.dp)) { Text("This module is unavailable for your account."); Button(onClick = { selectedSection = null }) { Text("Back") } }
            return
        }
        pageState.SaveableStateProvider("$pageScope:section:$section:$destinationFilter:$destinationAcademicYearId") {
        AdminSectionScreen(
            section,
            stateKey = "$pageScope:section:$section:$destinationFilter:$destinationAcademicYearId",
            initialStatus = destinationFilter,
            initialAcademicYearId = destinationAcademicYearId,
            dashboard = state.dashboard,
            canManageExams = isAdministrator && "LEARNING" in school.staffManagedModules,
            canDecideLeave = isAdministrator,
            canOpenStudents = school.role != "ACCOUNTANT" && "STUDENTS" in school.staffManagedModules,
            canUnlockAttendance = school.canUnlockAttendance,
            onBack = { selectedSection = null },
            onTicket = { selectedTicket = it },
            onStudent = { if (school.role != "ACCOUNTANT") selectedStudent = it },
            onRecord = { kind, id ->
                if (kind != "teachers" || isAdministrator) {
                    recordSection = kind
                    recordId = id
                }
            },
            onOpenSupport = if (section == "queries" && "SUPPORT" in school.staffModules) {
                { com.schooldb.support.EmbeddedSupportActivity.open(supportContext, school.schoolSlug) }
            } else null,
        )
        }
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
                showAttendance = "ATTENDANCE" in school.staffModules,
                showFees = "FEES" in school.staffModules,
                homeBadge = state.dashboard?.unreadAnnouncements ?: 0,
                onSelect = { selectedTab = it },
            )
        },
        topBar = {
          Column {
            SchoolDbRoleHeader(
                schoolName = school.schoolName,
                schoolLogoUrl = school.schoolLogoUrl,
                title = when (selectedTab) {
                    "Attendance" -> "Attendance"
                    "Fees" -> "Fees"
                    "Reports" -> "Reports"
                    "More" -> "School Tools"
                    else -> when (school.role) {
                        "ACCOUNTANT" -> "Accounts Overview"
                        "RECEPTIONIST" -> "Front Desk Overview"
                        else -> "Dashboard"
                    }
                },
                academicYear = state.dashboard?.academicYear,
            ) {
                val allowedSearchTypes = remember(school.staffModules, school.role) {
                    buildSet {
                        if ("STUDENTS" in school.staffModules && school.role != "ACCOUNTANT") add("Student")
                        if ("ADMISSIONS" in school.staffModules) add("Admission")
                        if ("SUPPORT" in school.staffModules) add("Query")
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                    if (allowedSearchTypes.isNotEmpty()) {
                        SchoolDbHeaderAction(
                            onClick = { showGlobalSearch = true },
                            modifier = Modifier.size(40.dp),
                        ) {
                            Icon(Lucide.Search, contentDescription = "Search SchoolDB", modifier = Modifier.size(18.dp))
                        }
                    }
                    if (isAdministrator || "COMMUNICATION" in school.staffModules) {
                        val unread = state.dashboard?.unreadAnnouncements ?: 0
                        Box {
                            SchoolDbHeaderAction(
                                onClick = { showAnnouncements = true },
                                modifier = Modifier.size(40.dp),
                            ) {
                                Icon(Lucide.Bell, contentDescription = "Announcements", modifier = Modifier.size(18.dp))
                            }
                            if (unread > 0) {
                                Surface(
                                    modifier = Modifier.align(Alignment.TopEnd).offset(x = 5.dp, y = (-5).dp),
                                    shape = CircleShape,
                                    color = Color(0xFFDC2626),
                                    border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.surface),
                                ) {
                                    Text(
                                        text = if (unread > 99) "99+" else unread.toString(),
                                        modifier = Modifier.padding(horizontal = 4.dp, vertical = 1.dp),
                                        style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                                        fontSize = 9.sp,
                                        lineHeight = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = Color.White,
                                        maxLines = 1,
                                    )
                                }
                            }
                        }
                    }
                    Surface(
                        onClick = onSwitchAccount,
                        modifier = Modifier.size(40.dp),
                        shape = CircleShape,
                        color = Color.Transparent,
                        border = BorderStroke(1.5.dp, androidx.compose.material3.MaterialTheme.colorScheme.primary.copy(alpha = 0.28f)),
                    ) {
                        StudentAvatar(
                            name = school.userName,
                            imageUrl = null,
                            size = 40.dp,
                            backgroundColor = androidx.compose.material3.MaterialTheme.colorScheme.primary,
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
            pageState.SaveableStateProvider("$pageScope:tab:$tab") {
            if (tab == "Reports" && hasReports) {
                AdminReportsTab(
                    state, Modifier.padding(padding), onSelectYear = viewModel::selectReportYear,
                    onOpenAttendance = if ("ATTENDANCE" in school.staffModules) { { openModule("attendance") } } else null,
                    onOpenFees = if ("FEES" in school.staffModules) { { openModule("fee-collection") } } else null,
                    onOpenExams = if ("LEARNING" in school.staffModules) { { openModule("exams") } } else null,
                    onRetry = { viewModel.loadReport(forceRefresh = true) },
                )
            } else if (tab == "More" || (tab == "Home" && !hasDashboard)) {
                MoreTab(
                    school = school,
                    dashboard = state.dashboard,
                    modifier = Modifier.padding(padding),
                    onSection = { openModule(it) },
                    onAnnouncement = { showAnnouncements = true },
                    onHomework = { openModule("homework") },
                    onSwitchAccount = onSwitchAccount,
                    onSignOut = { showSignOutConfirmation = true },
                )
            } else if (tab == "Fees" && "FEES" in school.staffModules) {
                AdminFeesHub(
                    state.dashboard,
                    Modifier.padding(padding),
                    onPayments = { yearId -> openModule("fees", academicYearId = yearId.orEmpty()) },
                    onOutstanding = { yearId -> openModule("fee-collection", academicYearId = yearId.orEmpty()) },
                    onOutstandingTerm = { yearId, term ->
                        openModule("fee-collection", academicYearId = yearId.orEmpty(), installmentName = term.orEmpty())
                    },
                )
            } else if (tab == "Attendance" && "ATTENDANCE" in school.staffModules) {
                AdminSectionScreen(
                    "attendance", canUnlockAttendance = school.canUnlockAttendance,
                    onBack = { selectedTab = "Home" }, onTicket = { selectedTicket = it },
                    onStudent = { if (school.role != "ACCOUNTANT") selectedStudent = it },
                    stateKey = "$pageScope:section:attendance", embedded = true,
                    modifier = Modifier.padding(padding), dashboard = state.dashboard,
                    onRecord = { kind, id -> recordSection = kind; recordId = id },
                    canOpenStudents = school.role != "ACCOUNTANT" && "STUDENTS" in school.staffManagedModules,
                )
            } else if (dashboard == null && state.loading) {
                AdminDashboardSkeleton(Modifier.padding(padding))
            } else if (dashboard == null) {
                ConnectionStateScreen(
                    message = state.error ?: "Dashboard is unavailable",
                    onRetry = viewModel::refresh,
                    modifier = Modifier.padding(padding),
                )
            } else {
                AdminHomeTab(
                    school = school,
                    dashboard = dashboard,
                    state = state,
                    modifier = Modifier.padding(padding),
                    onSection = { openModule(it) },
                    onQueue = { section, filter -> openModule(section, filter) },
                    onQueries = { openModule("queries") },
                    onTicket = { selectedTicket = it },
                    onAnnouncements = { showAnnouncements = true },
                    onRefresh = { viewModel.refresh(forceRefresh = true) },
                )
            }
            }
        }
        }
    }

    if (showGlobalSearch) AdminGlobalSearchDialog(
        allowedTypes = remember(school.staffModules, school.role) {
            buildSet {
                if ("STUDENTS" in school.staffModules && school.role != "ACCOUNTANT") add("Student")
                if ("ADMISSIONS" in school.staffModules) add("Admission")
                if ("SUPPORT" in school.staffModules) add("Query")
            }
        },
        onClose = { showGlobalSearch = false },
    ) { type, resultId, label ->
        showGlobalSearch = false
        when (type) {
            "Student" -> if ("STUDENTS" in school.staffModules && school.role != "ACCOUNTANT") selectedStudent = resultId.removePrefix("student-")
            "Query" -> if ("SUPPORT" in school.staffModules) selectedTicket = resultId.removePrefix("query-")
            "Admission" -> if ("ADMISSIONS" in school.staffModules) { admissionsQuery = label; openModule("admissions") }
        }
    }
    if (showSignOutConfirmation) {
        com.schooldb.mobile.ui.SchoolDbConfirmDialog(
            eyebrow = "Account",
            title = "Sign out of SchoolDB?",
            description = "You will need to verify your mobile number again to sign back in.",
            confirmLabel = "Sign out",
            icon = Lucide.LogOut,
            tone = com.schooldb.mobile.ui.SchoolDbDialogTone.DESTRUCTIVE,
            onConfirm = {
                showSignOutConfirmation = false
                onSignOut()
            },
            onDismiss = { showSignOutConfirmation = false },
        )
    }
}

private data class AdminNavDestination(
    val key: String,
    val label: String,
    val icon: ImageVector,
)

@Composable
private fun PremiumAdminNavigation(
    selectedTab: String,
    showReports: Boolean,
    showAttendance: Boolean,
    showFees: Boolean,
    homeBadge: Int,
    onSelect: (String) -> Unit,
) {
    val items = listOf(
        AdminNavDestination("Home", "Home", Lucide.House),
        AdminNavDestination("Attendance", "Attendance", Lucide.CalendarCheck),
        AdminNavDestination("Fees", "Fees", Lucide.WalletCards),
        AdminNavDestination("Reports", "Reports", Lucide.ChartNoAxesColumnIncreasing),
        AdminNavDestination("More", "More", Lucide.LayoutGrid),
    ).filter { item ->
        when (item.key) {
            "Reports" -> showReports
            "Attendance" -> showAttendance
            "Fees" -> showFees
            else -> true
        }
    }
    WorkspaceNavigation(
        destinations = items.map {
            WorkspaceDestination(
                key = it.key,
                label = it.label,
                icon = it.icon,
                badge = 0,
                activeIcon = com.schooldb.mobile.ui.SchoolDbNavIcons.filledFor(it.label, it.icon),
            )
        },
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
        color = lerp(MaterialTheme.colorScheme.surface, MaterialTheme.colorScheme.primary, 0.08f),
        contentColor = MaterialTheme.colorScheme.primary,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.22f)),
    ) {
        Box(contentAlignment = Alignment.Center) { content() }
    }
}

@Composable
private fun AdminDashboardSkeleton(modifier: Modifier = Modifier) {
    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item { AdminMetricSkeletonRow() }
        item { AdminMetricSkeletonRow() }
        item { AdminListSkeletonCard(rows = 4) }
    }
}

@Composable
private fun AdminReportSkeleton(modifier: Modifier = Modifier) {
    LazyColumn(
        modifier.fillMaxSize(),
        contentPadding = PaddingValues(18.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item { AdminMetricSkeletonRow() }
        item { AdminMetricSkeletonRow() }
        item { AdminListSkeletonCard(rows = 4) }
    }
}

@Composable
private fun AdminCompactMetric(label: String, value: Int) {
    WorkspacePanel(modifier = Modifier.width(124.dp), shape = MaterialTheme.shapes.large,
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
    WorkspacePanel(shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
        Column(Modifier.fillMaxWidth().padding(16.dp)) {
            Text(title, fontWeight = FontWeight.SemiBold)
            Text(message, style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

internal fun shortDate(value: String): String = com.schooldb.mobile.ui.formatShortDate(value)

@Composable
private fun SectionHeading(title: String) {
    Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
}

@Composable
private fun AdminMetric(label: String, value: Int, modifier: Modifier = Modifier) =
    AdminMetric(label, value.toString(), modifier)

@Composable
private fun ReportsTab(
    state: AdminUiState,
    modifier: Modifier,
    onSelectYear: (String) -> Unit,
    onOpenAttendance: (() -> Unit)?,
    onOpenFees: (() -> Unit)?,
    onOpenExams: (() -> Unit)?,
    onRetry: () -> Unit,
) {
    val report = state.report
    val haptic = LocalHapticFeedback.current
    var reportSection by rememberSaveable { mutableStateOf("Overview") }
    var decisionExpanded by rememberSaveable { mutableStateOf(false) }
    var yoyExpanded by rememberSaveable { mutableStateOf(false) }
    if (report == null) {
        if (state.reportLoading || state.reportError == null) {
            AdminReportSkeleton(modifier)
        } else {
            Box(modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(state.reportError, color = MaterialTheme.colorScheme.error)
                Spacer(Modifier.height(12.dp))
                Button(onClick = onRetry, shape = RoundedCornerShape(14.dp)) { Text("Try again") }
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
                Button(onClick = onRetry, shape = RoundedCornerShape(14.dp)) { Text("Refresh report") }
            }
        }
        return
    }

    LazyColumn(modifier.fillMaxSize(), contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(16.dp),
                color = MaterialTheme.colorScheme.surface,
                shadowElevation = 1.dp,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
            ) {
                Box(
                    Modifier.fillMaxWidth().background(
                        Brush.linearGradient(listOf(MaterialTheme.colorScheme.primaryContainer.copy(alpha = .35f), MaterialTheme.colorScheme.surface)),
                    ),
                ) {
                    AdminHeading(
                        report.academicYear,
                        "${report.from} to ${report.to} · All classes",
                        Modifier.fillMaxWidth().padding(16.dp),
                    )
                }
            }
        }
        if (report.academicYears.isNotEmpty()) item {
            com.schooldb.mobile.ui.WorkspaceOptionPicker(
                "Academic year", report.academicYearId,
                report.academicYears.map { it.id to it.name },
                modifier = Modifier.fillMaxWidth(), onSelect = onSelectYear,
            )
        }
        if (state.reportLoading) item {
            LinearProgressIndicator(Modifier.fillMaxWidth().clip(RoundedCornerShape(4.dp)))
        }
        item {
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("Overview", "Attendance", "Fees", "Academics", "Operations").forEach { label ->
                    WorkspaceFilterChip(selected = reportSection == label,
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            reportSection = label
                        }, label = { Text(label) })
                }
            }
        }
        if (state.reportFromOfflineCopy || state.reportError != null) item {
            ReportPanel("Last saved report", state.reportError ?: "The latest report is unavailable. Refresh to try again.") {
                TextButton(onClick = onRetry, enabled = !state.reportLoading) { Text("Refresh report") }
            }
        }
        if (reportSection == "Overview") item { SectionHeading("Key indicators") }
        if (reportSection in setOf("Overview", "Attendance")) item { Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            ReportMetric("Students", report.students.toString(), Modifier.weight(1f))
            ReportMetric("Attendance", formatPercent(report.attendancePercentage), Modifier.weight(1f))
        } }
        if (reportSection in setOf("Overview", "Fees")) item { Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            ReportMetric("Collected", formatMoney(report.feesCollected), Modifier.weight(1f))
            ReportMetric("Outstanding", formatMoney(report.feesOutstanding), Modifier.weight(1f))
        } }
        if (reportSection in setOf("Overview", "Academics")) item { Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            ReportMetric("Exam average", formatPercent(report.examAverage), Modifier.weight(1f))
            ReportMetric("Pass rate", formatPercent(report.passRate), Modifier.weight(1f))
        } }
        if (reportSection == "Overview" && report.decisionMetrics.isNotEmpty()) item {
            ReportPanel("Principal decision brief", "Evidence as of ${report.decisionDate ?: report.to} (IST). Refresh for current values.") {
                if (decisionExpanded) Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    report.decisionMetrics.forEachIndexed { index, metric ->
                        if (index > 0) HorizontalDivider(color = AdminWebBorder.copy(alpha = 0.6f))
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp),
                            verticalAlignment = Alignment.CenterVertically) {
                            Text(metric.label, modifier = Modifier.weight(1f),
                                style = MaterialTheme.typography.bodySmall, color = AdminWebSlate)
                            Text(metric.value, fontWeight = FontWeight.SemiBold,
                                style = MaterialTheme.typography.bodyMedium.copy(fontFeatureSettings = "tnum"))
                        }
                    }
                    Text("Review evidence before acting. Fee balances do not determine academic risk.",
                        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                OutlinedButton(
                    onClick = {
                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        decisionExpanded = !decisionExpanded
                    },
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(1.dp, if (decisionExpanded) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant),
                    colors = ButtonDefaults.outlinedButtonColors(
                        containerColor = if (decisionExpanded) MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.5f) else MaterialTheme.colorScheme.surface,
                        contentColor = MaterialTheme.colorScheme.primary,
                    ),
                ) {
                    Text(
                        if (decisionExpanded) "Hide decision metrics" else "Show decision metrics (${report.decisionMetrics.size})",
                        fontWeight = FontWeight.SemiBold,
                    )
                    Spacer(Modifier.width(6.dp))
                    Icon(
                        if (decisionExpanded) Lucide.ChevronUp else Lucide.ChevronDown,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp),
                    )
                }
            }
        }
        if (reportSection == "Overview" && report.multiYearMetrics.isNotEmpty()) item {
            val visibleYoy = if (yoyExpanded || report.multiYearMetrics.size <= 5) report.multiYearMetrics else report.multiYearMetrics.take(5)
            ReportPanel("Year-on-year intelligence", "Equal academic-year reporting periods") {
                if (report.multiYearTitle.isNotBlank()) {
                    Surface(
                        shape = RoundedCornerShape(10.dp),
                        color = MaterialTheme.colorScheme.primaryContainer,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                    ) {
                        Text(
                            report.multiYearTitle,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.SemiBold,
                            color = MaterialTheme.colorScheme.primary,
                        )
                    }
                }
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    visibleYoy.forEachIndexed { index, metric ->
                        if (index > 0) HorizontalDivider(color = AdminWebBorder.copy(alpha = 0.55f))
                        Row(
                            Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                metric.label,
                                modifier = Modifier.weight(1f),
                                style = MaterialTheme.typography.bodySmall,
                                color = AdminWebSlate,
                            )
                            Text(
                                metric.value,
                                fontWeight = FontWeight.SemiBold,
                                style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
                            )
                        }
                    }
                    Text(
                        "Roster and fee ledger are year-level snapshots.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    if (report.multiYearMetrics.size > 5) {
                        OutlinedButton(
                            onClick = {
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                yoyExpanded = !yoyExpanded
                            },
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(14.dp),
                            border = BorderStroke(1.dp, AdminWebBorder),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = AdminWebIndigo),
                        ) {
                            Text(
                                if (yoyExpanded) "Show fewer comparisons" else "Show all ${report.multiYearMetrics.size} comparisons",
                                fontWeight = FontWeight.SemiBold,
                            )
                            Spacer(Modifier.width(6.dp))
                            Icon(
                                if (yoyExpanded) Lucide.ChevronUp else Lucide.ChevronDown,
                                contentDescription = null,
                                modifier = Modifier.size(16.dp),
                            )
                        }
                    }
                }
            }
        }
        if (reportSection == "Attendance") item {
            ReportPanel("Attendance trend", "Absentees in the last seven reporting days") {
                DailyAbsenceChart(report.dailyAbsences.takeLast(7))
                Spacer(Modifier.height(8.dp))
                Text("${report.attendanceSessions} sessions · ${report.attendanceRecords} records · " +
                    "${report.lowAttendanceCount} below school threshold",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant)
                if (onOpenAttendance != null) TextButton(onClick = onOpenAttendance) { Text("Open attendance register") }
            }
        }
        if (reportSection == "Attendance") item {
            ReportPanel("Student distribution", "Current enrollment by class") {
                ReportBars(report.classes.map { it.name to it.value.toDouble() }, suffix = "")
            }
        }
        if (reportSection == "Fees") item {
            ReportPanel("Fee position", "Payments against assigned fees") {
                Text("${report.feePayments} successful payments",
                    style = MaterialTheme.typography.bodyMedium)
                Spacer(Modifier.height(8.dp))
                ProgressBar(if (report.feesPayable > 0) report.feesCollected / report.feesPayable else 0.0)
                Spacer(Modifier.height(8.dp))
                Text("${formatMoney(report.feesCollected)} collected · ${formatMoney(report.feesOutstanding)} outstanding",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant)
                if (onOpenFees != null) TextButton(onClick = onOpenFees) { Text("Open outstanding follow-up") }
            }
        }
        if (reportSection == "Academics") item {
            ReportPanel("Academic performance", "Exam marks in this period") {
                ReportBars(report.subjects, maximum = 100.0, suffix = "%")
                if (onOpenExams != null) TextButton(onClick = onOpenExams) { Text("Open class and subject results") }
                Spacer(Modifier.height(8.dp))
                Text("${report.homework} homework assignments published",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        if (reportSection == "Operations") item { Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            AdminMetric("Overdue library", report.overdueLoans, Modifier.weight(1f))
            AdminMetric("Transport assigned", report.transportAssignments, Modifier.weight(1f))
        } }
        state.reportError?.let { message -> item { Text(message, color = MaterialTheme.colorScheme.error) } }
    }
}

@Composable
private fun QueriesTab(dashboard: AdminDashboard, modifier: Modifier,
    onTicket: (String) -> Unit, onAllQueries: () -> Unit) {
    val haptic = LocalHapticFeedback.current
    LazyColumn(modifier.fillMaxSize(), contentPadding = PaddingValues(18.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            val colors = MaterialTheme.colorScheme
            val isLight = colors.surface.luminance() > 0.5f
            val heroGradient = Brush.linearGradient(
                if (isLight) {
                    listOf(colors.primary, lerp(colors.primary, colors.tertiary, 0.42f))
                } else {
                    listOf(
                        lerp(colors.surfaceContainerHigh, colors.primary, 0.28f),
                        lerp(colors.surfaceContainerHigh, colors.tertiary, 0.22f),
                    )
                },
            )
            val heroFg = if (isLight) colors.onPrimary else colors.onSurface
            val heroSubtle = heroFg.copy(alpha = 0.78f)
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(24.dp),
                color = Color.Transparent,
                shadowElevation = if (isLight) 4.dp else 0.dp,
            ) {
                Column(
                    Modifier.fillMaxWidth().background(heroGradient).padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Text(
                        "Support overview",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.ExtraBold,
                        color = heroFg,
                    )
                    Text(
                        "Review school and parent requests.",
                        style = MaterialTheme.typography.bodySmall,
                        color = heroSubtle,
                    )
                }
            }
        }
        item { Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            AdminMetric("Open", dashboard.openTickets.toString(), Modifier.weight(1f), accent = AdminWebIndigo)
            AdminMetric("In progress", dashboard.inProgressTickets.toString(), Modifier.weight(1f), accent = Color(0xFFD97706))
        } }
        item { Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            AdminMetric("Urgent", dashboard.urgentTickets.toString(), Modifier.weight(1f), accent = MaterialTheme.colorScheme.error)
            AdminMetric("Parent queries", dashboard.parentQueries.toString(), Modifier.weight(1f), accent = Color(0xFF059669))
        } }
        item { SectionHeading("Latest tickets") }
        if (dashboard.recentTickets.isEmpty()) item {
            AdminCard(Modifier.fillMaxWidth()) {
                Text("No tickets yet", Modifier.padding(16.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        items(dashboard.recentTickets, key = { it.id }) { ticket ->
            val priorityColor = when (ticket.priority.uppercase()) {
                "URGENT", "HIGH" -> MaterialTheme.colorScheme.error
                "MEDIUM" -> Color(0xFFD97706)
                else -> MaterialTheme.colorScheme.primary
            }
            AdminCard(Modifier.fillMaxWidth().clickable {
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                onTicket(ticket.id)
            }) {
                Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Box(Modifier.width(4.dp).height(44.dp).clip(RoundedCornerShape(2.dp)).background(priorityColor))
                    Column(Modifier.weight(1f)) {
                        Text(ticket.number + if (ticket.parentQuery) " · Parent query" else "",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.primary)
                        Text(ticket.subject, fontWeight = FontWeight.SemiBold,
                            maxLines = 1, overflow = TextOverflow.Ellipsis)
                        AdminBadge(ticket.status.replace('_', ' ') + " · " + ticket.priority,
                            modifier = Modifier.padding(top = 5.dp))
                    }
                    Icon(Lucide.ArrowRight,
                        contentDescription = "Open ticket",
                        tint = AdminWebIndigo,
                        modifier = Modifier.size(16.dp))
                }
            }
        }
        item {
            Button(
                onClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                    onAllQueries()
                },
                modifier = Modifier.fillMaxWidth().height(50.dp),
                shape = RoundedCornerShape(14.dp),
            ) {
                Text("View all parent queries", fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.width(8.dp))
                Icon(Lucide.ArrowRight, contentDescription = null, modifier = Modifier.size(16.dp))
            }
        }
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
    val tools = listOf(
        AdminTool("Attendance", "LIVE OPERATIONS", "Sessions, absences & status", Lucide.CalendarCheck, "attendance", listOf(androidx.compose.material3.MaterialTheme.colorScheme.primary, androidx.compose.material3.MaterialTheme.colorScheme.primary)),
        AdminTool("Students", "PEOPLE", "Profiles & enrollment", Lucide.UserRoundSearch, "students", listOf(androidx.compose.material3.MaterialTheme.colorScheme.primary, androidx.compose.material3.MaterialTheme.colorScheme.primary)),
        AdminTool("Teachers", "TEAM", "Faculty & allocations", Lucide.BriefcaseBusiness, "teachers", listOf(androidx.compose.material3.MaterialTheme.colorScheme.primary, androidx.compose.material3.MaterialTheme.colorScheme.primary)),
        AdminTool("Classes", "ACADEMICS", "Sections & strength", Lucide.School, "classes", listOf(androidx.compose.material3.MaterialTheme.colorScheme.primary, androidx.compose.material3.MaterialTheme.colorScheme.primary)),
        AdminTool("Homework", "ACADEMICS", "Classwork & tasks", Lucide.BookOpenCheck, "homework", listOf(androidx.compose.material3.MaterialTheme.colorScheme.primary, androidx.compose.material3.MaterialTheme.colorScheme.primary)),
        AdminTool("Payment history", "FINANCE", "Payments & receipts", Lucide.BadgeIndianRupee, "fees", listOf(Color(0xFF047857), Color(0xFF047857))),
        AdminTool("Leave", "APPROVALS", "Requests to review", Lucide.ClipboardCheck, "leave", listOf(Color(0xFFB45309), Color(0xFFB45309))),
        AdminTool("Timetable", "PLANNING", "Live class schedule", Lucide.CalendarClock, "timetable", listOf(androidx.compose.material3.MaterialTheme.colorScheme.primary, androidx.compose.material3.MaterialTheme.colorScheme.primary)),
        AdminTool("Exams", "ASSESSMENT", "Schedules & results", Lucide.GraduationCap, "exams", listOf(androidx.compose.material3.MaterialTheme.colorScheme.primary, androidx.compose.material3.MaterialTheme.colorScheme.primary)),
        AdminTool("Calendar", "SCHOOL LIFE", "Events & holidays", Lucide.CalendarRange, "calendar", listOf(androidx.compose.material3.MaterialTheme.colorScheme.primary, androidx.compose.material3.MaterialTheme.colorScheme.primary)),
        AdminTool("Announcements", "COMMUNICATION", "Targeted school updates", Lucide.Megaphone, "announcements", listOf(androidx.compose.material3.MaterialTheme.colorScheme.primary, androidx.compose.material3.MaterialTheme.colorScheme.primary)),
        AdminTool("Outstanding fees", "COLLECTIONS", "Pending dues & follow-up", Lucide.ReceiptIndianRupee, "fee-collection", listOf(Color(0xFFB91C1C), Color(0xFFB91C1C))),
        AdminTool("Admissions", "GROWTH", "Applications & onboarding", Lucide.UserRoundPlus, "admissions", listOf(Color(0xFF047857), Color(0xFF047857))),
        AdminTool("Library", "RESOURCES", "Books, copies & shelves", Lucide.Library, "library", listOf(androidx.compose.material3.MaterialTheme.colorScheme.primary, androidx.compose.material3.MaterialTheme.colorScheme.primary)),
        AdminTool("Transport", "OPERATIONS", "Routes, vehicles & stops", Lucide.Bus, "transport", listOf(androidx.compose.material3.MaterialTheme.colorScheme.primary, androidx.compose.material3.MaterialTheme.colorScheme.primary)),
        AdminTool("Inventory", "ASSETS", "Stock & reorder alerts", Lucide.Boxes, "inventory", listOf(Color(0xFFB45309), Color(0xFFB45309))),
        AdminTool("Birthdays", "SCHOOL LIFE", "Student birthdays", Lucide.Cake, "birthdays", listOf(androidx.compose.material3.MaterialTheme.colorScheme.primary, androidx.compose.material3.MaterialTheme.colorScheme.primary)),
        AdminTool("Command centre", "LIVE REVIEW", "Approvals & interventions", Lucide.Sparkles, "command-centre", listOf(androidx.compose.material3.MaterialTheme.colorScheme.primary, androidx.compose.material3.MaterialTheme.colorScheme.primary)),
        AdminTool("Workflows", "ACTION CENTER", "Deadlines & follow-ups", Lucide.ClipboardCheck, "workflows", listOf(Color(0xFFB45309), Color(0xFFB45309))),
        AdminTool("Staff & attendance", "STAFF", "Today’s staff register", Lucide.BriefcaseBusiness, "staff", listOf(androidx.compose.material3.MaterialTheme.colorScheme.primary, androidx.compose.material3.MaterialTheme.colorScheme.primary)),
        AdminTool("Visitors & gate passes", "FRONT OFFICE", "Check-ins & checkout status", Lucide.Shield, "visitors", listOf(androidx.compose.material3.MaterialTheme.colorScheme.primary, androidx.compose.material3.MaterialTheme.colorScheme.primary)),
        AdminTool("Student health", "FRONT OFFICE", "Clinic visits & follow-up", Lucide.Activity, "health", listOf(Color(0xFFB91C1C), Color(0xFFB91C1C))),
        AdminTool("Student pickup", "FRONT OFFICE", "Authorized pickups & codes", Lucide.ShieldCheck, "pickup", listOf(Color(0xFF047857), Color(0xFF047857))),
        AdminTool("Maintenance tickets", "FRONT OFFICE", "Facility & equipment issues", Lucide.CircleAlert, "maintenance", listOf(Color(0xFFB45309), Color(0xFFB45309))),
        AdminTool("Queries", "SUPPORT", "Parent & school support", Lucide.MessageSquareText, "queries", listOf(androidx.compose.material3.MaterialTheme.colorScheme.primary, androidx.compose.material3.MaterialTheme.colorScheme.primary)),
    )
    val enabledTools = tools.filter { adminToolAllowed(it.destination, school.staffModules, true) }
    val coreGroups = listOf(
        Triple("Academics", "Academics", listOf("attendance", "leave", "timetable", "classes", "homework", "exams")),
        Triple("People", "People & growth", listOf("students", "teachers", "admissions", "birthdays")),
        Triple("Finance", "Finance & insights", listOf("fees", "fee-collection", "command-centre", "workflows")),
    )
    val operationsDestinations = listOf(
        "announcements", "calendar", "queries", "staff", "library", "transport",
        "inventory", "visitors", "health", "pickup", "maintenance",
    )
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f
    val schoolPrimary = MaterialTheme.colorScheme.primary
    val badges: Map<String, Pair<String, Color>> = remember(dashboard, isLight, schoolPrimary) {
        buildMap {
            dashboard ?: return@buildMap
            val amber = if (isLight) Color(0xFFB45309) else Color(0xFFFBBF24)
            val slate = if (isLight) Color(0xFF475569) else Color(0xFFCBD5E1)
            val emerald = if (isLight) Color(0xFF047857) else Color(0xFF34D399)
            val cobalt = schoolPrimary
            val rose = if (isLight) Color(0xFFDC2626) else Color(0xFFF87171)
            if (dashboard.unmarkedAttendanceToday > 0) put("attendance", "${dashboard.unmarkedAttendanceToday} open" to amber)
            if (dashboard.pendingLeaveRequests > 0) put("leave", "${dashboard.pendingLeaveRequests} pending" to amber)
            if (dashboard.students > 0) put("students", dashboard.students.toString() to slate)
            if (dashboard.teachers > 0) put("teachers", dashboard.teachers.toString() to slate)
            if (dashboard.classes > 0) put("classes", dashboard.classes.toString() to slate)
            (dashboard.pendingAdmissions ?: 0).takeIf { it > 0 }?.let { put("admissions", "$it review" to emerald) }
            if (dashboard.unreadAnnouncements > 0) put("announcements", "${dashboard.unreadAnnouncements} unread" to cobalt)
            val activeQueries = dashboard.openTickets + dashboard.inProgressTickets
            if (activeQueries > 0) put("queries", "$activeQueries open" to rose)
        }
    }
    var search by rememberSaveable(school.schoolSlug) { mutableStateOf("") }
    var selectedCategory by rememberSaveable(school.schoolSlug) { mutableStateOf("All") }
    val haptic = LocalHapticFeedback.current
    val filteredTools = enabledTools.filter {
        search.isBlank() || it.label.contains(search.trim(), true) ||
            it.description.contains(search.trim(), true) || it.eyebrow.contains(search.trim(), true)
    }
    fun openDestination(destination: String) {
        when (destination) {
            "homework" -> onHomework()
            "announcements" -> onAnnouncement()
            else -> onSection(destination)
        }
    }
    LazyColumn(
        modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            OutlinedTextField(
                value = search, onValueChange = { search = it.take(100) }, modifier = Modifier.fillMaxWidth(),
                singleLine = true, shape = RoundedCornerShape(14.dp),
                placeholder = { Text("Search school tools") },
                leadingIcon = { Icon(Lucide.Search, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant) },
                trailingIcon = if (search.isNotEmpty()) {
                    { IconButton(onClick = { search = "" }) { Icon(Lucide.X, contentDescription = "Clear search", modifier = Modifier.size(18.dp)) } }
                } else null,
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = MaterialTheme.colorScheme.surface,
                    unfocusedContainerColor = MaterialTheme.colorScheme.surface,
                    focusedBorderColor = MaterialTheme.colorScheme.primary,
                    unfocusedBorderColor = MaterialTheme.colorScheme.outlineVariant,
                ),
            )
        }
        if (search.isBlank()) item {
            Row(
                Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                listOf("All", "Academics", "People", "Finance", "Operations").forEach { category ->
                    WorkspaceFilterChip(
                        selected = selectedCategory == category,
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            selectedCategory = category
                        },
                        label = { Text(category) },
                    )
                }
            }
        }
        coreGroups.forEach { (categoryKey, groupTitle, destinations) ->
            if (search.isNotBlank() || selectedCategory == "All" || selectedCategory == categoryKey) {
                val entries = destinations.mapNotNull { destination -> filteredTools.firstOrNull { it.destination == destination } }
                if (entries.isNotEmpty()) item(key = groupTitle) {
                    AdminToolGroup(groupTitle, entries, badges, ::openDestination)
                }
            }
        }
        if (search.isNotBlank() || selectedCategory == "All" || selectedCategory == "Operations") {
            val operationEntries = operationsDestinations.mapNotNull { destination -> filteredTools.firstOrNull { it.destination == destination } }
            if (operationEntries.isNotEmpty()) item(key = "operations-list") {
                val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        Modifier.fillMaxWidth().padding(start = 2.dp, top = 4.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            "Operations & front office",
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurface,
                        )
                        Text(
                            "${operationEntries.size} tools",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    AdminCard(Modifier.fillMaxWidth()) {
                        operationEntries.forEachIndexed { index, tool ->
                            if (index > 0) AdminInsetDivider(startIndent = 62.dp, endIndent = 14.dp)
                            val accent = tool.colors.lastOrNull() ?: MaterialTheme.colorScheme.primary
                            val badge = badges[tool.destination]
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable {
                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                        openDestination(tool.destination)
                                    }
                                    .padding(horizontal = 14.dp, vertical = 11.dp),
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                com.schooldb.mobile.ui.PremiumIconBadge(
                                    icon = tool.icon,
                                    accent = accent,
                                    size = 36.dp,
                                    iconSize = 18.dp,
                                    cornerRadius = 10.dp,
                                )
                                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(1.dp)) {
                                    Text(
                                        tool.label,
                                        style = MaterialTheme.typography.bodyMedium,
                                        fontWeight = FontWeight.SemiBold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    Text(
                                        tool.description,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                                if (badge != null) {
                                    Surface(
                                        shape = RoundedCornerShape(8.dp),
                                        color = lerp(MaterialTheme.colorScheme.surface, badge.second, if (isLight) 0.11f else 0.22f),
                                        border = BorderStroke(1.dp, lerp(MaterialTheme.colorScheme.surface, badge.second, 0.24f)),
                                    ) {
                                        Text(
                                            badge.first,
                                            modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp),
                                            style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                                            fontWeight = FontWeight.SemiBold,
                                            color = badge.second,
                                        )
                                    }
                                }
                                Icon(
                                    com.schooldb.mobile.ui.SchoolDbNavIcons.ChevronRight,
                                    null,
                                    Modifier.size(16.dp),
                                    tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.65f),
                                )
                            }
                        }
                    }
                }
            }
        }
        if (filteredTools.isEmpty()) item { EmptyHomeCard("No matching tools", "Try another search or review school module access.") }
        if (search.isBlank() && selectedCategory == "All") {
            item {
                Text(
                    "Account",
                    modifier = Modifier.padding(start = 2.dp, top = 4.dp),
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface,
                )
            }
            item { AdminAccountActions(school, onSwitchAccount, onSignOut) }
        }
        item { Spacer(Modifier.height(8.dp)) }
    }
}

@Composable
private fun AdminToolGroup(
    title: String,
    tools: List<AdminTool>,
    badges: Map<String, Pair<String, Color>>,
    onSection: (String) -> Unit,
) {
    val haptic = LocalHapticFeedback.current
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(
            Modifier.fillMaxWidth().padding(start = 2.dp, top = 4.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                title,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onSurface,
            )
            Text(
                "${tools.size} tools",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        AdminCard(Modifier.fillMaxWidth()) {
            tools.forEachIndexed { index, tool ->
                if (index > 0) AdminInsetDivider(startIndent = 62.dp, endIndent = 14.dp)
                val accent = tool.colors.lastOrNull() ?: MaterialTheme.colorScheme.primary
                val badge = badges[tool.destination]
                Row(
                    modifier = Modifier.fillMaxWidth().clickable {
                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        onSection(tool.destination)
                    }.padding(horizontal = 14.dp, vertical = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    com.schooldb.mobile.ui.PremiumIconBadge(
                        icon = tool.icon,
                        accent = accent,
                        size = 36.dp,
                        iconSize = 18.dp,
                        cornerRadius = 10.dp,
                    )
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(tool.label, style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(tool.description, style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 2, overflow = TextOverflow.Ellipsis)
                    }
                    if (badge != null) {
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = lerp(MaterialTheme.colorScheme.surface, badge.second, if (isLight) 0.11f else 0.22f),
                            border = BorderStroke(1.dp, lerp(MaterialTheme.colorScheme.surface, badge.second, 0.24f)),
                        ) {
                            Text(badge.first, Modifier.padding(horizontal = 7.dp, vertical = 3.dp),
                                style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                                fontWeight = FontWeight.SemiBold, color = badge.second, maxLines = 1)
                        }
                    } else {
                        Icon(
                            com.schooldb.mobile.ui.SchoolDbNavIcons.ChevronRight,
                            null,
                            Modifier.size(16.dp),
                            tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.65f),
                        )
                    }
                }
            }
        }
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
        if ("STAFF" in modules) add(AdminTool("Staff & attendance", "PAYROLL", "Today’s staff attendance register", Lucide.BriefcaseBusiness, "staff", listOf(androidx.compose.material3.MaterialTheme.colorScheme.primary, androidx.compose.material3.MaterialTheme.colorScheme.primary)))
        if ("INVENTORY" in modules) add(AdminTool("Inventory", "ASSETS", "Stock, condition and reorder alerts", Lucide.Boxes, "inventory", listOf(Color(0xFFFDE68A), Color(0xFFD97706))))
        if ("ADMISSIONS" in modules) add(AdminTool("Admissions", "FRONT DESK", "Applications awaiting front-office follow-up", Lucide.UserRoundPlus, "admissions", listOf(androidx.compose.material3.MaterialTheme.colorScheme.primary, androidx.compose.material3.MaterialTheme.colorScheme.primary)))
        if ("FRONT_OFFICE" in modules) {
            add(AdminTool("Visitors", "SECURITY", "Gate passes and visitor check-in status", Lucide.Shield, "visitors", listOf(Color(0xFF93C5FD), Color(0xFF2563EB))))
            add(AdminTool("Student health", "CARE", "Clinic visits and follow-up records", Lucide.Activity, "health", listOf(Color(0xFFFDA4AF), Color(0xFFE11D48))))
            add(AdminTool("Student pickup", "SAFETY", "Authorized pickup people and codes", Lucide.ShieldCheck, "pickup", listOf(Color(0xFF86EFAC), Color(0xFF059669))))
            add(AdminTool("Maintenance", "FACILITIES", "Open facility and equipment issues", Lucide.CircleAlert, "maintenance", listOf(Color(0xFFFDE68A), Color(0xFFD97706))))
        }
        if ("SUPPORT" in modules) add(AdminTool("Queries", "SUPPORT", "School and parent support follow-up", Lucide.MessageSquareText, "queries", listOf(androidx.compose.material3.MaterialTheme.colorScheme.primary, androidx.compose.material3.MaterialTheme.colorScheme.primary)))
        if ("SUPPORT" in modules) add(AdminTool("Strategic workflows", "ACTION CENTER", "Owned work, deadlines and interventions", Lucide.ClipboardCheck, "workflows", listOf(Color(0xFFFDA4AF), Color(0xFFBE123C))))
    }
    LazyColumn(
        modifier.fillMaxSize(),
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
        if (tools.isNotEmpty()) item("staff-tools-list") {
            AdminCard(Modifier.fillMaxWidth()) {
                tools.forEachIndexed { index, tool ->
                    if (index > 0) AdminInsetDivider()
                    AdminActionRow(tool.icon, tool.label, tool.description, accent = tool.colors.lastOrNull() ?: MaterialTheme.colorScheme.primary) {
                        onSection(tool.destination)
                    }
                }
            }
        }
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
    val prefs by com.schooldb.mobile.preferences.AppPreferences.state.collectAsStateWithLifecycle()
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        com.schooldb.mobile.ui.ThemeModeSelectorCard(
            selected = prefs.themeMode,
            onSelect = com.schooldb.mobile.preferences.AppPreferences::setThemeMode,
        )
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(16.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        ) {
            Column(Modifier.fillMaxWidth().padding(8.dp)) {
                Row(
                    Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    StudentAvatar(
                        name = school.userName,
                        imageUrl = null,
                        size = 40.dp,
                        backgroundColor = androidx.compose.material3.MaterialTheme.colorScheme.primary,
                        contentColor = Color.White,
                    )
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            school.userName,
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurface,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Surface(
                            shape = RoundedCornerShape(7.dp),
                            color = MaterialTheme.colorScheme.primaryContainer,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.2f)),
                        ) {
                            Text(
                                school.role.replace('_', ' ').lowercase().replaceFirstChar { it.uppercase() },
                                modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp),
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.SemiBold,
                                color = MaterialTheme.colorScheme.primary,
                            )
                        }
                    }
                }
                HorizontalDivider(Modifier.padding(horizontal = 8.dp), color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.65f))
                AdminAccountAction(
                    icon = Icons.Default.SwapHoriz,
                    title = "Switch account or role",
                    subtitle = "Choose another linked profile",
                    tint = MaterialTheme.colorScheme.primary,
                    onClick = onSwitchAccount,
                )
                AdminAccountAction(
                    icon = Icons.AutoMirrored.Filled.Logout,
                    title = "Sign out",
                    subtitle = "Sign out completely on this device",
                    tint = if (isLight) Color(0xFFDC2626) else Color(0xFFF87171),
                    onClick = onSignOut,
                )
            }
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
        shape = RoundedCornerShape(12.dp),
        color = Color.Transparent,
    ) {
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            com.schooldb.mobile.ui.PremiumIconBadge(
                icon = icon,
                accent = tint,
                size = 36.dp,
                iconSize = 18.dp,
                cornerRadius = 10.dp,
            )
            Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                Text(title, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold, color = tint)
                Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Icon(
                com.schooldb.mobile.ui.SchoolDbNavIcons.ChevronRight,
                null,
                tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.65f),
                modifier = Modifier.size(16.dp),
            )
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
    AdminCard(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            AdminHeading(school.schoolName, school.userName)
            AdminBadge("$toolCount available tools" + (dashboard?.academicYear?.let { " · $it" } ?: ""))
        }
    }
}

@Composable
private fun CommandHeroChip(label: String) {
    val colors = MaterialTheme.colorScheme
    Surface(
        color = colors.surface.copy(alpha = .90f),
        shape = RoundedCornerShape(50.dp),
        border = BorderStroke(1.dp, colors.outlineVariant),
    ) {
        Text(
            label,
            Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
            color = colors.primary,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
        )
    }
}

@Composable
private fun PremiumSectionTitle(title: String, subtitle: String) =
    AdminHeading(title, subtitle, Modifier.padding(top = 6.dp), divider = true)

@Composable
private fun FeaturedAdminTool(tool: AdminTool, onSection: (String) -> Unit) {
    val haptic = LocalHapticFeedback.current
    val colors = MaterialTheme.colorScheme
    val shape = RoundedCornerShape(25.dp)
    Surface(
        onClick = { haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove); onSection(tool.destination) },
        shape = shape,
        color = Color.Transparent,
        border = BorderStroke(1.dp, colors.outlineVariant),
        modifier = Modifier.fillMaxWidth()
            .shadow(10.dp, shape, ambientColor = colors.onSurface.copy(alpha = .06f)),
    ) {
        Box(
            Modifier.fillMaxWidth().background(
                Brush.linearGradient(listOf(colors.surface, colors.primaryContainer.copy(alpha = .28f))),
            ).padding(20.dp),
        ) {
            Box(
                Modifier.size(120.dp).align(Alignment.TopEnd).offset(x = 42.dp, y = (-45).dp)
                    .background(colors.primary.copy(alpha = .09f), CircleShape),
            )
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Surface(shape = RoundedCornerShape(19.dp), color = colors.primary, shadowElevation = 5.dp) {
                    Icon(tool.icon, null, tint = colors.onPrimary, modifier = Modifier.padding(15.dp).size(30.dp))
                }
                Column(Modifier.weight(1f).padding(horizontal = 16.dp)) {
                    Text(tool.eyebrow, color = colors.primary, fontSize = 9.sp,
                        fontWeight = FontWeight.Bold, letterSpacing = 1.1.sp)
                    Text(tool.label, color = colors.onSurface, fontSize = 20.sp,
                        fontWeight = FontWeight.ExtraBold)
                    Text(tool.description, color = colors.onSurfaceVariant, fontSize = 11.sp)
                }
                Icon(Lucide.ArrowRight, null, tint = colors.primary, modifier = Modifier.size(22.dp))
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
    AdminCard(Modifier.fillMaxWidth()) {
        AdminActionRow(tool.icon, tool.label, tool.description) { onSection(tool.destination) }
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
private fun ReportMetric(label: String, value: String, modifier: Modifier = Modifier) =
    AdminMetric(label, value, modifier)

@Composable
private fun ReportPanel(title: String, subtitle: String, content: @Composable () -> Unit) {
    AdminCard(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            AdminHeading(title, subtitle, divider = true)
            content()
        }
    }
}

@Composable
private fun DailyAbsenceChart(days: List<ReportDay>) {
    if (days.isEmpty()) {
        Text("No data in this period", color = MaterialTheme.colorScheme.onSurfaceVariant)
        return
    }
    val ceiling = days.maxOf { it.absent }.coerceAtLeast(1)
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Row(
            Modifier.fillMaxWidth().padding(top = 4.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.Bottom,
        ) {
            days.forEach { day ->
                val targetRatio = (day.absent.toFloat() / ceiling.toFloat()).coerceIn(0.08f, 1f)
                val animatedRatio by animateFloatAsState(
                    targetValue = targetRatio,
                    animationSpec = tween(450),
                    label = "absence-bar",
                )
                Column(
                    Modifier.weight(1f),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Text(
                        day.absent.toString(),
                        style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                        fontWeight = FontWeight.SemiBold,
                        color = if (day.absent > 0) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Box(
                        Modifier.fillMaxWidth().height(72.dp),
                        contentAlignment = Alignment.BottomCenter,
                    ) {
                        Box(
                            Modifier.fillMaxWidth(0.55f)
                                .height((72.dp * animatedRatio).coerceAtLeast(6.dp))
                                .clip(RoundedCornerShape(topStart = 6.dp, topEnd = 6.dp))
                                .background(
                                    if (day.absent > 0) Brush.verticalGradient(listOf(androidx.compose.material3.MaterialTheme.colorScheme.primary, androidx.compose.material3.MaterialTheme.colorScheme.primary))
                                    else Brush.verticalGradient(listOf(MaterialTheme.colorScheme.outlineVariant, MaterialTheme.colorScheme.outlineVariant))
                                ),
                        )
                    }
                    Text(
                        day.date.takeLast(5),
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                    )
                }
            }
        }
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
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
    val animatedFraction by animateFloatAsState(
        targetValue = fraction.coerceIn(0.0, 1.0).toFloat(),
        animationSpec = tween(450),
        label = "progress-bar",
    )
    Box(Modifier.fillMaxWidth().height(8.dp).background(MaterialTheme.colorScheme.primaryContainer,
        RoundedCornerShape(50))) {
        Box(Modifier.fillMaxWidth(animatedFraction).height(8.dp)
            .background(MaterialTheme.colorScheme.primary,
                RoundedCornerShape(50)))
    }
}

private fun formatNumber(value: Double) = if (value % 1.0 == 0.0) value.toInt().toString()
    else String.format(Locale.US, "%.1f", value)

internal fun formatPercent(value: Double) = com.schooldb.mobile.ui.formatPercent(value)

internal fun formatMoney(value: Double): String = com.schooldb.mobile.ui.formatRupee(value)

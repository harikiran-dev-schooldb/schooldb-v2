package com.schooldb.mobile.admin
import com.schooldb.mobile.ui.SchoolDbPremiumDialog

import com.schooldb.mobile.ui.WorkspaceFilterChip

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.draw.clip
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import com.schooldb.mobile.network.ApiException
import com.schooldb.mobile.network.AuthenticatedApiClient
import com.composables.icons.lucide.Activity
import com.composables.icons.lucide.ArrowLeft
import com.composables.icons.lucide.BookOpenCheck
import com.composables.icons.lucide.Boxes
import com.composables.icons.lucide.Shield
import com.composables.icons.lucide.ShieldCheck
import com.composables.icons.lucide.BriefcaseBusiness
import com.composables.icons.lucide.Bus
import com.composables.icons.lucide.Cake
import com.composables.icons.lucide.Calendar
import com.composables.icons.lucide.Check
import com.composables.icons.lucide.ChevronDown
import com.composables.icons.lucide.ChevronLeft
import com.composables.icons.lucide.ChevronRight
import com.composables.icons.lucide.CircleAlert
import com.composables.icons.lucide.ClipboardCheck
import com.composables.icons.lucide.Library
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.MessageSquareText
import com.composables.icons.lucide.Plus
import com.composables.icons.lucide.ArrowRight
import com.composables.icons.lucide.RefreshCw
import com.composables.icons.lucide.Search
import com.composables.icons.lucide.SlidersHorizontal
import com.composables.icons.lucide.UserRoundSearch
import com.composables.icons.lucide.X
import kotlin.math.abs
import java.io.IOException
import java.net.URLEncoder
import java.nio.charset.StandardCharsets
import java.time.Instant
import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.time.format.TextStyle
import java.util.Locale
import org.json.JSONObject
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private val sectionTitles = mapOf(
    "students" to "Students",
    "teachers" to "Teachers",
    "classes" to "Classes",
    "attendance" to "Attendance",
    "fees" to "Fees",
    "leave" to "Leave requests",
    "queries" to "Parent queries",
    "timetable" to "Timetable",
    "exams" to "Exams & results",
    "calendar" to "School calendar",
    "fee-collection" to "Fee collection",
    "admissions" to "Online admissions",
    "library" to "Library",
    "transport" to "Transport",
    "inventory" to "Inventory",
    "birthdays" to "Birthdays",
    "staff" to "Staff & attendance",
    "visitors" to "Visitors & gate passes",
    "health" to "Student health",
    "pickup" to "Student pickup",
    "maintenance" to "Maintenance",
    "workflows" to "Strategic workflows",
)

private val sectionDescriptions = mapOf(
    "students" to "Profiles, enrollment and current class placement",
    "teachers" to "Faculty directory and teaching assignments",
    "classes" to "Classes, sections and active student strength",
    "attendance" to "Daily sessions, absences and attendance status",
    "fees" to "Student fee assignments, payments and balances",
    "leave" to "Review and decide pending student leave requests",
    "queries" to "Parent questions and school support requests",
    "timetable" to "Current class periods, subjects and teachers",
    "exams" to "Exam cycles and published schedules",
    "calendar" to "School events, holidays and important dates",
    "fee-collection" to "Pending and partially paid installments",
    "admissions" to "Recent online admission applications",
    "library" to "Books, copies, categories and shelf locations",
    "transport" to "Routes, vehicles, stops and student assignments",
    "inventory" to "School assets, stock levels and condition",
    "birthdays" to "Student birthdays today, this week and this month",
    "staff" to "Active staff and today’s attendance status",
    "visitors" to "Visitor check-ins, gate passes and checkout status",
    "health" to "Recent clinic visits and recorded follow-up",
    "pickup" to "Authorized pickup people, validity and status",
    "maintenance" to "Facility and equipment issues requiring follow-up",
    "workflows" to "Learning, meetings, wellbeing, transport, procurement, substitutions and early warnings",
)

internal data class AdminListRow(
    val id: String,
    val title: String,
    val subtitle: String,
    val detail: String,
    val status: String,
    val locked: Boolean = false,
    val studentId: String? = null,
)

internal data class AdminStudentClass(
    val id: String,
    val name: String,
)

internal data class AdminStudentSection(
    val id: String,
    val name: String,
    val classId: String,
)

internal data class AdminSectionYear(val id: String, val name: String, val active: Boolean)
internal data class AdminSectionMetric(val label: String, val value: String)

internal data class AdminAttendanceCalendarDay(
    val date: String,
    val status: String,
    val markedSections: Int,
    val sessionsCount: Int,
    val holidayTitle: String? = null,
    val eventTitle: String? = null,
)

internal data class AdminAttendanceCalendar(
    val month: String,
    val today: String,
    val totalSections: Int,
    val days: List<AdminAttendanceCalendarDay>,
)

private val sectionFilters = mapOf(
    "attendance" to listOf("TODAY" to "Today", "UNMARKED" to "Unmarked", "LOCKED" to "Locked", "OPEN" to "Open"),
    "leave" to listOf("ALL" to "All requests", "PENDING" to "Pending", "APPROVED" to "Approved", "REJECTED" to "Rejected", "CANCELLED" to "Cancelled"),
    "fees" to listOf("ALL" to "All payments", "TODAY" to "Today"),
    "fee-collection" to listOf("ALL" to "All outstanding", "OVERDUE" to "Overdue"),
    "exams" to listOf("ALL" to "All exams", "DRAFT" to "Draft", "PUBLISHED" to "Scheduled", "COMPLETED" to "Results published", "CANCELLED" to "Cancelled"),
    "calendar" to listOf("UPCOMING" to "Upcoming", "PAST" to "Past", "ALL" to "All events"),
    "queries" to listOf("ALL" to "All queries", "ACTIVE" to "Active", "RESOLVED" to "Resolved", "CLOSED" to "Closed"),
)

internal data class AdminSectionState(
    val years: List<AdminSectionYear> = emptyList(),
    val metrics: List<AdminSectionMetric> = emptyList(),
    val selectedYearId: String = "",
    val rows: List<AdminListRow> = emptyList(),
    val total: Int = 0,
    val page: Int = 1,
    val pageSize: Int = 20,
    val loading: Boolean = true,
    val error: String? = null,
    val savingId: String? = null,
    val actionMessage: String? = null,
    val studentClasses: List<AdminStudentClass> = emptyList(),
    val studentSections: List<AdminStudentSection> = emptyList(),
    val attendanceCalendar: AdminAttendanceCalendar? = null,
)

internal class AdminSectionViewModel : ViewModel() {
    private val api = AuthenticatedApiClient()
    private val mutableState = MutableStateFlow(AdminSectionState())
    val state = mutableState.asStateFlow()
    private var loadJob: Job? = null

    fun load(
        section: String,
        page: Int = mutableState.value.page,
        query: String = "",
        period: String = "",
        classId: String = "",
        sectionId: String = "",
        gender: String = "",
        isRte: String = "",
        status: String = "ALL",
        academicYearId: String = "",
        fromDate: String = "",
        toDate: String = "",
        calendarMonth: String = "",
        forceRefresh: Boolean = false,
    ) {
        loadJob?.cancel()
        mutableState.update { current -> current.copy(loading = true, error = null) }
        loadJob = viewModelScope.launch(Dispatchers.IO) {
            try {
                val data = withContext(Dispatchers.IO) {
                    val paramMap = linkedMapOf(
                        "section" to section, "page" to page.toString(), "q" to query.trim(), "period" to period,
                        "classId" to classId, "sectionId" to sectionId, "gender" to gender, "isRte" to isRte,
                        "status" to status, "academicYearId" to academicYearId,
                    )
                    if (fromDate.isNotBlank()) paramMap["fromDate"] = fromDate
                    if (toDate.isNotBlank()) paramMap["toDate"] = toDate
                    if (calendarMonth.isNotBlank()) paramMap["calendarMonth"] = calendarMonth
                    val parameters = paramMap.entries.joinToString("&") { (key, value) ->
                        "$key=${URLEncoder.encode(value, StandardCharsets.UTF_8.toString())}"
                    }
                    api.get("api/v1/mobile/admin/sections?$parameters",
                        cacheTtlMillis = 120_000L, forceRefresh = forceRefresh)
                }
                val items = data.getJSONArray("rows")
                val classes = data.optJSONArray("classes")
                val sections = data.optJSONArray("sections")
                val parsedCalendar = data.optJSONObject("calendar")?.let { cal ->
                    val calDays = cal.optJSONArray("days")
                    AdminAttendanceCalendar(
                        month = cal.optString("month"),
                        today = cal.optString("today"),
                        totalSections = cal.optInt("totalSections"),
                        days = if (calDays == null) emptyList() else (0 until calDays.length()).map { idx ->
                            val d = calDays.getJSONObject(idx)
                            AdminAttendanceCalendarDay(
                                date = d.optString("date"),
                                status = d.optString("status"),
                                markedSections = d.optInt("markedSections"),
                                sessionsCount = d.optInt("sessionsCount"),
                                holidayTitle = d.optString("holidayTitle").takeUnless { d.isNull("holidayTitle") || it.isBlank() },
                                eventTitle = d.optString("eventTitle").takeUnless { d.isNull("eventTitle") || it.isBlank() },
                            )
                        },
                    )
                }
                mutableState.update { current -> current.copy(
                    rows = (0 until items.length()).map { index ->
                        val item = items.getJSONObject(index)
                        AdminListRow(
                            id = item.optString("id"),
                            title = item.optString("title"),
                            subtitle = item.optString("subtitle"),
                            detail = item.optString("detail"),
                            status = item.optString("status"),
                            locked = item.optBoolean("locked"),
                            studentId = item.optString("studentId").takeUnless { item.isNull("studentId") },
                        )
                    },
                    years = data.optJSONArray("years")?.let { years ->
                        (0 until years.length()).map { index ->
                            val year = years.getJSONObject(index)
                            AdminSectionYear(year.getString("id"), year.getString("name"), year.optBoolean("active"))
                        }
                    }.orEmpty(),
                    metrics = data.optJSONArray("summary")?.let { metrics ->
                        (0 until metrics.length()).map { index ->
                            val metric = metrics.getJSONObject(index)
                            AdminSectionMetric(metric.getString("label"), metric.getString("value"))
                        }
                    }.orEmpty(),
                    selectedYearId = data.optString("selectedYearId").takeUnless { data.isNull("selectedYearId") }.orEmpty(),
                    total = data.optInt("total"),
                    page = data.optInt("page", page),
                    pageSize = data.optInt("pageSize", 20),
                    loading = false,
                    error = null,
                    studentClasses = if (classes == null) mutableState.value.studentClasses else
                        (0 until classes.length()).map { index ->
                            val item = classes.getJSONObject(index)
                            AdminStudentClass(item.optString("id"), item.optString("name"))
                        },
                    studentSections = if (sections == null) mutableState.value.studentSections else
                        (0 until sections.length()).map { index ->
                            val item = sections.getJSONObject(index)
                            AdminStudentSection(
                                item.optString("id"),
                                item.optString("name"),
                                item.optString("classId"),
                            )
                        },
                    attendanceCalendar = parsedCalendar ?: current.attendanceCalendar,
                ) }
            } catch (cancel: CancellationException) {
                throw cancel
            } catch (error: Exception) {
                mutableState.update { current -> current.copy(
                    loading = false,
                    error = when (error) {
                        is ApiException -> error.message
                        is IOException -> "Could not reach SchoolDB. Check your connection."
                        else -> "Could not load this page."
                    },
                ) }
            }
        }
    }

    fun decideLeave(
        requestId: String,
        decision: String,
        note: String,
        reload: () -> Unit,
    ) {
        if (mutableState.value.savingId != null) return
        mutableState.update { current -> current.copy(
            savingId = requestId,
            error = null,
            actionMessage = null,
        ) }
        viewModelScope.launch {
            try {
                withContext(Dispatchers.IO) {
                    api.post(
                        "api/v1/mobile/admin/leave/$requestId/decision",
                        JSONObject()
                            .put("decision", decision)
                            .put("decisionNote", note.trim()),
                    )
                }
                mutableState.update { current -> current.copy(
                    savingId = null,
                    actionMessage = if (decision == "APPROVED") {
                        "Leave request approved. A parent and student notification was created."
                    } else {
                        "Leave request rejected. A parent and student notification was created."
                    },
                ) }
                reload()
            } catch (cancel: CancellationException) {
                throw cancel
            } catch (error: Exception) {
                mutableState.update { current -> current.copy(
                    savingId = null,
                    error = when (error) {
                        is ApiException -> error.message
                        is IOException -> "Could not reach SchoolDB. Check your connection."
                        else -> "Could not update this leave request."
                    },
                ) }
            }
        }
    }

    fun unlockAttendance(
        sessionId: String,
        reload: () -> Unit,
    ) {
        if (mutableState.value.savingId != null) return
        mutableState.update { current -> current.copy(
            savingId = sessionId,
            error = null,
            actionMessage = null,
        ) }
        viewModelScope.launch {
            try {
                withContext(Dispatchers.IO) {
                    api.post("api/v1/attendance/session/$sessionId/unlock", JSONObject())
                }
                mutableState.update { current -> current.copy(
                    savingId = null,
                    actionMessage = "Attendance unlocked for correction.",
                ) }
                reload()
            } catch (cancel: CancellationException) {
                throw cancel
            } catch (error: Exception) {
                mutableState.update { current -> current.copy(
                    savingId = null,
                    error = when (error) {
                        is ApiException -> error.message
                        is IOException -> "Could not reach SchoolDB. Check your connection."
                        else -> "Could not unlock this attendance session."
                    },
                ) }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun AdminSectionScreen(
    section: String,
    canUnlockAttendance: Boolean,
    onBack: () -> Unit,
    onTicket: (String) -> Unit,
    onStudent: (String) -> Unit,
    onOpenSupport: (() -> Unit)? = null,
    stateKey: String = section,
    initialStatus: String = "",
    initialAcademicYearId: String = "",
    embedded: Boolean = false,
    modifier: Modifier = Modifier,
    dashboard: AdminDashboard? = null,
    onRecord: ((String, String) -> Unit)? = null,
    canManageExams: Boolean = false,
    canDecideLeave: Boolean = false,
    canOpenStudents: Boolean = false,
) {
    val viewModel: AdminSectionViewModel = viewModel(key = "admin-section-$stateKey")
    val state by viewModel.state.collectAsStateWithLifecycle()
    val haptic = LocalHapticFeedback.current
    val title = sectionTitles[section] ?: "School data"
    var query by rememberSaveable(section) { mutableStateOf("") }
    var studentClassId by rememberSaveable(section) { mutableStateOf("") }
    var studentSectionId by rememberSaveable(section) { mutableStateOf("") }
    var studentGender by rememberSaveable(section) { mutableStateOf("") }
    var studentRte by rememberSaveable(section) { mutableStateOf("") }
    val defaultStatus = when (section) {
        "calendar" -> "UPCOMING"
        "attendance" -> "TODAY"
        else -> "ALL"
    }
    val todayIso = LocalDate.now().toString()
    var statusFilter by rememberSaveable(section) { mutableStateOf(initialStatus.ifBlank { defaultStatus }) }
    var fromDate by rememberSaveable(section) { mutableStateOf(todayIso) }
    var toDate by rememberSaveable(section) { mutableStateOf(todayIso) }
    var calendarMonth by rememberSaveable(section) { mutableStateOf(YearMonth.now().toString()) }
    var calendarSelectedDate by rememberSaveable(section) { mutableStateOf<String?>(null) }
    var activeDatePicker by rememberSaveable(section) { mutableStateOf<String?>(null) }
    var academicYearId by rememberSaveable(section, initialAcademicYearId) { mutableStateOf(initialAcademicYearId) }
    var yearManuallySelected by rememberSaveable(section, initialAcademicYearId) { mutableStateOf(initialAcademicYearId.isNotBlank()) }
    var requestedPage by rememberSaveable(section) { mutableStateOf(1) }
    var birthdayPeriod by rememberSaveable(section) { mutableStateOf("TODAY") }
    var decisionRequest by rememberSaveable(section) { mutableStateOf<String?>(null) }
    var decisionType by rememberSaveable(section) { mutableStateOf("APPROVED") }
    var decisionNote by rememberSaveable(section) { mutableStateOf("") }
    var unlockRequestId by rememberSaveable(section) { mutableStateOf<String?>(null) }
    val unlockRequest = state.rows.firstOrNull { it.id == unlockRequestId }
    val statuses = sectionFilters[section].orEmpty()
    val visibleRows = state.rows
    val period = if (section == "birthdays") birthdayPeriod else ""
    fun load(force: Boolean = false) = viewModel.load(
        section, requestedPage, query, period, studentClassId, studentSectionId, studentGender, studentRte,
        status = statusFilter,
        academicYearId = if (yearManuallySelected && academicYearId.isBlank() && section in setOf("exams", "leave")) "ALL" else academicYearId,
        fromDate = when (section) {
            "attendance" -> fromDate
            "calendar" -> calendarSelectedDate.orEmpty()
            else -> ""
        },
        toDate = when (section) {
            "attendance" -> toDate
            "calendar" -> calendarSelectedDate.orEmpty()
            else -> ""
        },
        calendarMonth = if (section == "attendance" || section == "calendar") calendarMonth else "",
        forceRefresh = force,
    )
    BackHandler(enabled = !embedded, onBack = onBack)
    LaunchedEffect(section, query, period, studentClassId, studentSectionId, studentGender, studentRte,
        statusFilter, academicYearId, fromDate, toDate, calendarMonth, calendarSelectedDate, requestedPage) {
        if (query.isNotBlank()) delay(300)
        load()
    }

    if (section == "attendance" && activeDatePicker != null) {
        val pickingFrom = activeDatePicker == "FROM"
        val initialMillis = runCatching {
            LocalDate.parse(if (pickingFrom) fromDate else toDate)
                .atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli()
        }.getOrNull()
        val datePickerState = rememberDatePickerState(initialSelectedDateMillis = initialMillis)
        DatePickerDialog(
            onDismissRequest = { activeDatePicker = null },
            confirmButton = {
                TextButton(onClick = {
                    datePickerState.selectedDateMillis?.let { millis ->
                        val picked = Instant.ofEpochMilli(millis).atZone(ZoneOffset.UTC).toLocalDate()
                        val pickedIso = picked.toString()
                        if (pickingFrom) {
                            fromDate = pickedIso
                            if (toDate < pickedIso) toDate = pickedIso
                        } else {
                            toDate = pickedIso
                            if (fromDate > pickedIso) fromDate = pickedIso
                        }
                        calendarMonth = YearMonth.from(picked).toString()
                        statusFilter = if (fromDate == todayIso && toDate == todayIso && statusFilter == "RANGE") {
                            "TODAY"
                        } else if ((fromDate != todayIso || toDate != todayIso) && statusFilter == "TODAY") {
                            "RANGE"
                        } else statusFilter
                        requestedPage = 1
                    }
                    activeDatePicker = null
                }) { Text("Apply") }
            },
            dismissButton = {
                TextButton(onClick = { activeDatePicker = null }) { Text("Cancel") }
            },
        ) {
            DatePicker(state = datePickerState)
        }
    }

    var createExam by rememberSaveable(section) { mutableStateOf(false) }
    if (createExam && canManageExams) {
        CreateAdminExamDialog(state.years, academicYearId, onClose = { createExam = false }) {
            createExam = false
            statusFilter = "ALL"
            if (requestedPage == 1) load(true) else requestedPage = 1
        }
    }

    if (decisionRequest != null) {
        val approving = decisionType == "APPROVED"
        SchoolDbPremiumDialog(
            onDismissRequest = {
                if (state.savingId == null) decisionRequest = null
            },
            icon = {
                Surface(
                    shape = CircleShape,
                    color = if (approving) Color(0xFFECFDF5) else Color(0xFFFEF2F2),
                    border = BorderStroke(
                        1.dp,
                        if (approving) Color(0xFFA7F3D0) else Color(0xFFFECACA),
                    ),
                ) {
                    Icon(
                        if (approving) Lucide.Check else Lucide.X,
                        contentDescription = null,
                        tint = if (approving) Color(0xFF059669) else Color(0xFFDC2626),
                        modifier = Modifier.padding(12.dp).size(24.dp),
                    )
                }
            },
            title = {
                Text(
                    if (approving) "Approve leave?" else "Reject leave?",
                    fontWeight = FontWeight.ExtraBold,
                )
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        if (approving) "Add a short approval note for the parent."
                        else "Explain the reason so the parent knows what to do next.",
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    OutlinedTextField(
                        value = decisionNote,
                        onValueChange = { decisionNote = it.take(1000) },
                        modifier = Modifier.fillMaxWidth(),
                        label = { Text("Decision note") },
                        minLines = 2,
                        maxLines = 5,
                        shape = RoundedCornerShape(16.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = MaterialTheme.colorScheme.surface,
                            unfocusedContainerColor = MaterialTheme.colorScheme.surface,
                            focusedBorderColor = AdminWebIndigo,
                            unfocusedBorderColor = AdminWebBorder,
                        ),
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        decisionRequest?.let {
                            viewModel.decideLeave(it, decisionType, decisionNote) { load(true) }
                        }
                        decisionRequest = null
                        decisionNote = ""
                    },
                    enabled = decisionNote.trim().length >= 3 && state.savingId == null,
                ) {
                    if (state.savingId != null) {
                        CircularProgressIndicator(Modifier.width(18.dp).height(18.dp), strokeWidth = 2.dp)
                    } else {
                        Text(if (approving) "Approve" else "Reject")
                    }
                }
            },
            dismissButton = {
                OutlinedButton(
                    onClick = { decisionRequest = null },
                    enabled = state.savingId == null,
                    shape = RoundedCornerShape(14.dp),
                ) { Text("Cancel") }
            },
            shape = RoundedCornerShape(28.dp),
            containerColor = MaterialTheme.colorScheme.surface,
        )
    }

    unlockRequest?.let { session ->
        SchoolDbPremiumDialog(
            onDismissRequest = {
                if (state.savingId == null) unlockRequestId = null
            },
            title = { Text("Unlock attendance?") },
            text = {
                Text(
                    "${session.title} on ${session.subtitle} will reopen for correction. " +
                        "This action is recorded in the audit log.",
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.unlockAttendance(session.id) { load(true) }
                        unlockRequestId = null
                    },
                    enabled = state.savingId == null,
                ) { Text("Unlock") }
            },
            dismissButton = {
                TextButton(
                    onClick = { unlockRequestId = null },
                    enabled = state.savingId == null,
                ) { Text("Cancel") }
            },
            shape = RoundedCornerShape(28.dp),
            containerColor = MaterialTheme.colorScheme.surface,
        )
    }

    Scaffold(modifier = modifier, containerColor = MaterialTheme.colorScheme.background,
        contentWindowInsets = if (embedded) androidx.compose.foundation.layout.WindowInsets(0, 0, 0, 0) else androidx.compose.material3.ScaffoldDefaults.contentWindowInsets,
        topBar = {
        if (!embedded) Column {
        AdminPremiumPageHeader(
            title = title,
            subtitle = sectionDescriptions[section] ?: "School records in this section",
            onBack = onBack,
            actionIcon = Lucide.RefreshCw,
            actionDescription = "Refresh $title",
            actionEnabled = !state.loading,
            onAction = { load(true) },
        )
        if (section == "queries" && onOpenSupport != null) {
            Button(
                onClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                    onOpenSupport()
                },
                modifier = Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 8.dp),
                shape = RoundedCornerShape(14.dp),
            ) {
                Text("Open Support Desk")
                Spacer(Modifier.width(8.dp))
                Icon(Lucide.ArrowRight, contentDescription = null, modifier = Modifier.size(16.dp))
            }
        }
        }
    }) { padding ->
        PullToRefreshBox(
            isRefreshing = state.loading && state.rows.isNotEmpty(),
            onRefresh = { load(true) },
            modifier = Modifier.fillMaxSize().padding(padding),
        ) {
        if (state.loading && state.rows.isEmpty()) {
            AdminSectionSkeleton()
        } else if (state.error != null && state.rows.isEmpty()) {
            Column(Modifier.fillMaxSize().padding(24.dp),
                verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
                Text(state.error ?: "Could not load", color = MaterialTheme.colorScheme.error)
                Spacer(Modifier.height(12.dp))
                Button(onClick = { load(true) }) { Text("Try again") }
            }
        } else {
            LazyColumn(Modifier.fillMaxSize(),
                contentPadding = PaddingValues(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                item {
                    OutlinedTextField(
                        value = query,
                        onValueChange = { query = it.take(100); requestedPage = 1 },
                        modifier = Modifier.fillMaxWidth(),
                        placeholder = { Text(if (section == "students") "Search name, admission no. or phone" else "Search $title") },
                        leadingIcon = { Icon(Lucide.Search, contentDescription = null, tint = AdminWebSlate) },
                        trailingIcon = {
                            if (query.isNotEmpty()) IconButton(onClick = { query = ""; requestedPage = 1 }) {
                                Icon(Lucide.X, contentDescription = "Clear search")
                            }
                        },
                        singleLine = true,
                        shape = RoundedCornerShape(16.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = AdminWebIndigo,
                            unfocusedBorderColor = AdminWebBorder,
                            focusedContainerColor = MaterialTheme.colorScheme.surface,
                            unfocusedContainerColor = MaterialTheme.colorScheme.surface,
                        ),
                    )
                }
                if (section == "students") item {
                    StudentDirectoryFilters(
                        state = state,
                        classId = studentClassId,
                        sectionId = studentSectionId,
                        gender = studentGender,
                        rte = studentRte,
                        onClass = { nextClassId ->
                            requestedPage = 1
                            studentClassId = nextClassId
                            if (state.studentSections.none { it.id == studentSectionId && (nextClassId.isBlank() || it.classId == nextClassId) }) {
                                studentSectionId = ""
                            }
                        },
                        onSection = { studentSectionId = it; requestedPage = 1 },
                        onGender = { studentGender = it; requestedPage = 1 },
                        onRte = { studentRte = it; requestedPage = 1 },
                    )
                }
                if (section == "birthdays") item {
                    Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf(
                            "TODAY" to "Today",
                            "WEEK" to "This week",
                            "MONTH" to "This month",
                        ).forEach { (value, label) ->
                            WorkspaceFilterChip(
                                selected = birthdayPeriod == value,
                                onClick = { birthdayPeriod = value; requestedPage = 1 },
                                label = { Text(label) },
                            )
                        }
                    }
                } else if (statuses.isNotEmpty()) item {
                    Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        statuses.forEach { (status, label) ->
                            WorkspaceFilterChip(
                                selected = statusFilter == status && (section != "calendar" || calendarSelectedDate == null),
                                onClick = {
                                    statusFilter = status
                                    if (section == "attendance" && status == "TODAY") {
                                        fromDate = todayIso
                                        toDate = todayIso
                                        calendarMonth = YearMonth.now().toString()
                                    }
                                    if (section == "calendar") {
                                        calendarSelectedDate = null
                                    }
                                    requestedPage = 1
                                },
                                label = { Text(label) },
                            )
                        }
                    }
                }
                if (section == "calendar") item {
                    AdminSchoolCalendarCard(
                        calendar = state.attendanceCalendar,
                        monthIso = calendarMonth,
                        selectedDate = calendarSelectedDate,
                        todayIso = todayIso,
                        onPreviousMonth = {
                            runCatching { YearMonth.parse(calendarMonth).minusMonths(1).toString() }
                                .onSuccess { calendarMonth = it }
                        },
                        onNextMonth = {
                            runCatching { YearMonth.parse(calendarMonth).plusMonths(1).toString() }
                                .onSuccess { calendarMonth = it }
                        },
                        onSelectDate = { dateIso ->
                            calendarSelectedDate = if (calendarSelectedDate == dateIso) null else dateIso
                            requestedPage = 1
                        },
                        onClearSelection = {
                            calendarSelectedDate = null
                            requestedPage = 1
                        },
                    )
                }
                if (section == "attendance") item {
                    AttendanceDateRangeBar(
                        fromDate = fromDate,
                        toDate = toDate,
                        todayIso = todayIso,
                        onPickFrom = { activeDatePicker = "FROM" },
                        onPickTo = { activeDatePicker = "TO" },
                        onResetToday = {
                            fromDate = todayIso
                            toDate = todayIso
                            calendarMonth = YearMonth.now().toString()
                            statusFilter = "TODAY"
                            requestedPage = 1
                        },
                    )
                }
                if (section == "attendance") item {
                    AdminAttendanceCalendarCard(
                        calendar = state.attendanceCalendar,
                        monthIso = calendarMonth,
                        fromDate = fromDate,
                        toDate = toDate,
                        todayIso = todayIso,
                        onPreviousMonth = {
                            runCatching { YearMonth.parse(calendarMonth).minusMonths(1).toString() }
                                .onSuccess { calendarMonth = it }
                        },
                        onNextMonth = {
                            runCatching { YearMonth.parse(calendarMonth).plusMonths(1).toString() }
                                .onSuccess { calendarMonth = it }
                        },
                        onSelectDate = { dateIso ->
                            fromDate = dateIso
                            toDate = dateIso
                            statusFilter = if (dateIso == todayIso) "TODAY" else "RANGE"
                            requestedPage = 1
                        },
                    )
                }
                if (state.years.isNotEmpty()) item {
                    val defaultsToCurrent = section in setOf("fees", "fee-collection", "timetable")
                    val options = state.years.map { it.id to (it.name + if (it.active) " · Active" else "") }
                    val allOptions = if (defaultsToCurrent) options else listOf("" to "All academic years") + options
                    val selectedId = if (yearManuallySelected) academicYearId else academicYearId.ifBlank { state.selectedYearId }
                    if (section == "leave" || section == "exams") {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            CompactSectionYearPill(
                                options = allOptions,
                                selected = selectedId,
                                onSelect = { yearManuallySelected = true; academicYearId = it; requestedPage = 1 },
                            )
                            if (section == "exams" && canManageExams) {
                                Button(
                                    onClick = {
                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                        createExam = true
                                    },
                                    shape = RoundedCornerShape(12.dp),
                                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 7.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = AdminWebIndigo, contentColor = Color.White),
                                ) {
                                    Icon(Lucide.Plus, contentDescription = null, modifier = Modifier.size(15.dp))
                                    Spacer(Modifier.width(5.dp))
                                    Text("Create exam", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                                }
                            }
                        }
                    } else {
                        StudentFilterDropdown(
                            "Academic year",
                            allOptions,
                            selectedId,
                            onSelect = { yearManuallySelected = true; academicYearId = it; requestedPage = 1 },
                        )
                    }
                }
                if (state.metrics.isNotEmpty()) item {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        state.metrics.chunked(2).forEach { pair ->
                            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                pair.forEach { metric -> AdminMetric(metric.label, metric.value, Modifier.weight(1f)) }
                                if (pair.size == 1) Spacer(Modifier.weight(1f))
                            }
                        }
                    }
                }
                if (section == "attendance" && dashboard != null) item {
                    Text("${dashboard.attendanceSessionsToday} sessions recorded today",
                        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                item {
                    Row(
                        Modifier.fillMaxWidth().padding(horizontal = 2.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            if (section == "students") "${state.total} ${if (state.total == 1) "student" else "students"}"
                            else "${state.total} ${if (state.total == 1) "record" else "records"}",
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.SemiBold,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        if (state.total > 0 && visibleRows.isNotEmpty()) {
                            Text(
                                "Page ${state.page} · ${visibleRows.size} shown",
                                style = MaterialTheme.typography.labelMedium,
                                color = AdminWebSlate,
                            )
                        }
                    }
                }
                state.actionMessage?.let { message ->
                    item {
                        Surface(
                            color = Color(0xFFECFDF5),
                            contentColor = Color(0xFF047857),
                            shape = RoundedCornerShape(16.dp),
                            border = BorderStroke(1.dp, Color(0xFFA7F3D0)),
                        ) {
                            Row(
                                Modifier.fillMaxWidth().padding(14.dp),
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Icon(Lucide.Check, contentDescription = null)
                                Text(message, style = MaterialTheme.typography.bodyMedium)
                            }
                        }
                    }
                }
                if (visibleRows.isEmpty()) item {
                    AdminCard(Modifier.fillMaxWidth()) {
                        Column(Modifier.fillMaxWidth().padding(24.dp), verticalArrangement = Arrangement.spacedBy(10.dp),
                            horizontalAlignment = Alignment.CenterHorizontally) {
                        Surface(
                            shape = CircleShape,
                            color = MaterialTheme.colorScheme.primaryContainer,
                            modifier = Modifier.size(48.dp),
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(Lucide.Search, null, modifier = Modifier.size(22.dp), tint = MaterialTheme.colorScheme.primary)
                            }
                        }
                        Text(if (section == "birthdays" && query.isBlank()) {
                            when (birthdayPeriod) {
                                "TODAY" -> "No birthdays today"
                                "WEEK" -> "No birthdays this week"
                                else -> "No birthdays this month"
                            }
                        } else if (query.isBlank() && statusFilter == "ALL") {
                            "No records yet"
                        } else {
                            "No matching records"
                        },
                            style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                        Text(if (query.isNotBlank() || statusFilter != "ALL") "Try a different search or adjust your filters." else "Records will appear here when they are added.",
                            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }
                items(visibleRows, key = { it.id }) { row ->
                    val openRecord: (() -> Unit)? = when (section) {
                        "queries" -> { { onTicket(row.id) } }
                        "students" -> if (canOpenStudents) { { onStudent(row.id) } } else null
                        "exams", "fees", "attendance", "teachers", "classes" ->
                            onRecord?.let { open -> { open(section, row.id) } }
                        "fee-collection" -> row.studentId?.takeIf { canOpenStudents }?.let { id -> { onStudent(id) } }
                        else -> null
                    }
                    val rowModifier = if (openRecord == null) Modifier
                        else Modifier.clickable(onClickLabel = "Open record", onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            openRecord()
                        })
                    val isLightSurface = MaterialTheme.colorScheme.surface.luminance() > 0.5f
                    AdminCard(rowModifier.fillMaxWidth()) {
                        when (section) {
                            "students", "teachers" -> {
                                val initials = row.title.trim().split(Regex("\\s+"))
                                    .filter { it.isNotEmpty() }.take(2)
                                    .joinToString("") { it.first().uppercaseChar().toString() }
                                    .ifBlank { "S" }
                                val avatarAccent = sectionAccentColor(row.title)
                                val isActiveStatus = row.status.equals("ACTIVE", ignoreCase = true)
                                val pillText = if (section == "students") row.detail.trim() else row.subtitle.trim()
                                val idText = if (section == "students") {
                                    row.subtitle.removePrefix("Admission ").trim()
                                } else {
                                    row.detail.removePrefix("Employee ").trim()
                                }
                                Row(
                                    Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp),
                                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Surface(
                                        shape = CircleShape,
                                        color = avatarAccent.copy(alpha = if (isLightSurface) 0.12f else 0.24f),
                                        modifier = Modifier.size(42.dp),
                                    ) {
                                        Box(contentAlignment = Alignment.Center) {
                                            Text(
                                                initials,
                                                style = MaterialTheme.typography.titleSmall,
                                                fontWeight = FontWeight.Bold,
                                                color = avatarAccent,
                                            )
                                        }
                                    }
                                    Column(
                                        Modifier.weight(1f),
                                        verticalArrangement = Arrangement.spacedBy(4.dp),
                                    ) {
                                        Row(
                                            Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                        ) {
                                            Text(
                                                row.title,
                                                modifier = Modifier.weight(1f, fill = false),
                                                style = MaterialTheme.typography.titleSmall,
                                                fontWeight = FontWeight.Bold,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis,
                                            )
                                            if (row.status.isNotBlank() && !isActiveStatus) {
                                                val stColor = if (row.status in setOf("CANCELLED", "REJECTED", "ABSENT", "SUSPENDED", "INACTIVE")) {
                                                    Color(0xFFE11D48)
                                                } else Color(0xFFD97706)
                                                SectionTagPill(
                                                    text = row.status.replace('_', ' ').lowercase().replaceFirstChar(Char::uppercase),
                                                    accent = stColor,
                                                    isLight = isLightSurface,
                                                )
                                            }
                                        }
                                        Row(
                                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                        ) {
                                            if (pillText.isNotBlank()) {
                                                SectionTagPill(text = pillText, accent = avatarAccent, isLight = isLightSurface)
                                            }
                                            if (idText.isNotBlank()) {
                                                Text(
                                                    idText,
                                                    style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis,
                                                )
                                            }
                                        }
                                    }
                                    if (openRecord != null) {
                                        Icon(
                                            Lucide.ChevronRight,
                                            contentDescription = null,
                                            modifier = Modifier.size(18.dp),
                                            tint = AdminWebSlate,
                                        )
                                    }
                                }
                            }

                            "leave" -> {
                                val statusColor = when (row.status.uppercase()) {
                                    "PENDING" -> Color(0xFFD97706)
                                    "APPROVED" -> Color(0xFF059669)
                                    "REJECTED", "CANCELLED" -> Color(0xFFE11D48)
                                    else -> AdminWebSlate
                                }
                                val avatarAccent = sectionAccentColor(row.title)
                                val initials = row.title.trim().split(Regex("\\s+"))
                                    .filter { it.isNotEmpty() }.take(2)
                                    .joinToString("") { it.first().uppercaseChar().toString() }
                                    .ifBlank { "L" }
                                val subParts = row.subtitle.split(" · ").map { it.trim() }.filter { it.isNotBlank() }
                                val datePart = subParts.lastOrNull { it.contains("-") } ?: ""
                                val classPart = subParts.filter { it != datePart }.joinToString(" · ")
                                val formattedDates = formatSectionDateRange(datePart)

                                Row(Modifier.fillMaxWidth()) {
                                    Box(
                                        Modifier
                                            .width(4.dp)
                                            .heightIn(min = 84.dp)
                                            .background(statusColor),
                                    )
                                    Column(
                                        Modifier.weight(1f).padding(horizontal = 14.dp, vertical = 12.dp),
                                        verticalArrangement = Arrangement.spacedBy(8.dp),
                                    ) {
                                        Row(
                                            Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                        ) {
                                            Surface(
                                                shape = CircleShape,
                                                color = avatarAccent.copy(alpha = if (isLightSurface) 0.12f else 0.24f),
                                                modifier = Modifier.size(36.dp),
                                            ) {
                                                Box(contentAlignment = Alignment.Center) {
                                                    Text(initials, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold, color = avatarAccent)
                                                }
                                            }
                                            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                                Text(
                                                    row.title,
                                                    style = MaterialTheme.typography.titleSmall,
                                                    fontWeight = FontWeight.Bold,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis,
                                                )
                                                Row(
                                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                                    verticalAlignment = Alignment.CenterVertically,
                                                ) {
                                                    if (classPart.isNotBlank()) {
                                                        SectionTagPill(text = classPart, accent = avatarAccent, isLight = isLightSurface)
                                                    }
                                                    if (formattedDates.isNotBlank()) {
                                                        Text(
                                                            formattedDates,
                                                            style = MaterialTheme.typography.labelSmall,
                                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                            maxLines = 1,
                                                            overflow = TextOverflow.Ellipsis,
                                                        )
                                                    }
                                                }
                                            }
                                            if (row.status.isNotBlank()) {
                                                SectionTagPill(
                                                    text = row.status.replace('_', ' ').lowercase().replaceFirstChar(Char::uppercase),
                                                    accent = statusColor,
                                                    isLight = isLightSurface,
                                                )
                                            }
                                        }
                                        if (row.detail.isNotBlank()) {
                                            Text(
                                                row.detail,
                                                style = MaterialTheme.typography.bodySmall,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                maxLines = 2,
                                                overflow = TextOverflow.Ellipsis,
                                            )
                                        }
                                        if (canDecideLeave && row.status == "PENDING") {
                                            Row(
                                                Modifier.fillMaxWidth().padding(top = 2.dp),
                                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                            ) {
                                                OutlinedButton(
                                                    onClick = {
                                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                                        decisionRequest = row.id
                                                        decisionType = "REJECTED"
                                                        decisionNote = ""
                                                    },
                                                    modifier = Modifier.weight(1f),
                                                    enabled = state.savingId == null,
                                                    shape = RoundedCornerShape(12.dp),
                                                    border = BorderStroke(1.dp, Color(0xFFE11D48).copy(alpha = 0.45f)),
                                                    colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFFE11D48)),
                                                    contentPadding = PaddingValues(vertical = 8.dp),
                                                ) {
                                                    Icon(Lucide.X, contentDescription = null, modifier = Modifier.size(15.dp))
                                                    Spacer(Modifier.width(5.dp))
                                                    Text("Reject", fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                                                }
                                                Button(
                                                    onClick = {
                                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                                        decisionRequest = row.id
                                                        decisionType = "APPROVED"
                                                        decisionNote = ""
                                                    },
                                                    modifier = Modifier.weight(1f),
                                                    enabled = state.savingId == null,
                                                    shape = RoundedCornerShape(12.dp),
                                                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF059669), contentColor = Color.White),
                                                    contentPadding = PaddingValues(vertical = 8.dp),
                                                ) {
                                                    Icon(Lucide.Check, contentDescription = null, modifier = Modifier.size(15.dp))
                                                    Spacer(Modifier.width(5.dp))
                                                    Text("Approve", fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                                                }
                                            }
                                        }
                                    }
                                }
                            }

                            "exams" -> {
                                val statusColor = when (row.status.uppercase()) {
                                    "COMPLETED" -> Color(0xFF059669)
                                    "PUBLISHED", "SCHEDULED" -> AdminWebIndigo
                                    "DRAFT" -> Color(0xFFD97706)
                                    "CANCELLED" -> Color(0xFFE11D48)
                                    else -> AdminWebSlate
                                }
                                val dateRange = formatSectionDateRange(row.subtitle)
                                Row(
                                    Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp),
                                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Surface(
                                        shape = RoundedCornerShape(12.dp),
                                        color = statusColor.copy(alpha = if (isLightSurface) 0.11f else 0.22f),
                                        modifier = Modifier.size(40.dp),
                                    ) {
                                        Box(contentAlignment = Alignment.Center) {
                                            Icon(Lucide.BookOpenCheck, null, modifier = Modifier.size(19.dp), tint = statusColor)
                                        }
                                    }
                                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                        Row(
                                            Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                        ) {
                                            Text(
                                                row.title,
                                                modifier = Modifier.weight(1f, fill = false),
                                                style = MaterialTheme.typography.titleSmall,
                                                fontWeight = FontWeight.Bold,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis,
                                            )
                                            if (row.status.isNotBlank()) {
                                                SectionTagPill(
                                                    text = row.status.replace('_', ' ').lowercase().replaceFirstChar(Char::uppercase),
                                                    accent = statusColor,
                                                    isLight = isLightSurface,
                                                )
                                            }
                                        }
                                        Row(
                                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                        ) {
                                            if (dateRange.isNotBlank()) {
                                                Text(
                                                    dateRange,
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis,
                                                )
                                            }
                                            if (row.detail.isNotBlank()) {
                                                SectionTagPill(
                                                    text = row.detail.replace(" exam schedules", " schedules"),
                                                    accent = AdminWebIndigo,
                                                    isLight = isLightSurface,
                                                )
                                            }
                                        }
                                    }
                                    if (openRecord != null) {
                                        Icon(Lucide.ChevronRight, null, modifier = Modifier.size(18.dp), tint = AdminWebSlate)
                                    }
                                }
                            }

                            "birthdays" -> {
                                val badgeColor = when {
                                    row.status.equals("TODAY", ignoreCase = true) -> Color(0xFFE11D48)
                                    row.status.equals("TOMORROW", ignoreCase = true) -> Color(0xFFD97706)
                                    else -> Color(0xFF2345C8)
                                }
                                val datePretty = formatSectionDateRange(row.detail)
                                Row(
                                    Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp),
                                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Surface(
                                        shape = RoundedCornerShape(12.dp),
                                        color = badgeColor.copy(alpha = if (isLightSurface) 0.11f else 0.22f),
                                        modifier = Modifier.size(42.dp),
                                    ) {
                                        Box(contentAlignment = Alignment.Center) {
                                            Icon(Lucide.Cake, null, modifier = Modifier.size(20.dp), tint = badgeColor)
                                        }
                                    }
                                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                        Text(
                                            row.title,
                                            style = MaterialTheme.typography.titleSmall,
                                            fontWeight = FontWeight.Bold,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                        Row(
                                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                        ) {
                                            if (row.subtitle.isNotBlank()) {
                                                SectionTagPill(text = row.subtitle, accent = AdminWebIndigo, isLight = isLightSurface)
                                            }
                                            if (datePretty.isNotBlank()) {
                                                Text(
                                                    datePretty,
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                )
                                            }
                                        }
                                    }
                                    if (row.status.isNotBlank()) {
                                        SectionTagPill(
                                            text = row.status.replace('_', ' ').lowercase().replaceFirstChar(Char::uppercase),
                                            accent = badgeColor,
                                            isLight = isLightSurface,
                                        )
                                    }
                                }
                            }

                            else -> {
                                val (sectionIcon, defaultAccent) = when (section) {
                                    "library" -> Lucide.Library to Color(0xFF2345C8)
                                    "transport" -> Lucide.Bus to Color(0xFF0284C7)
                                    "calendar" -> Lucide.Calendar to Color(0xFF2345C8)
                                    "inventory" -> Lucide.Boxes to Color(0xFFD97706)
                                    "visitors" -> Lucide.Shield to Color(0xFF2345C8)
                                    "health" -> Lucide.Activity to Color(0xFFE11D48)
                                    "pickup" -> Lucide.ShieldCheck to Color(0xFF059669)
                                    "maintenance" -> Lucide.CircleAlert to Color(0xFFD97706)
                                    "queries" -> Lucide.MessageSquareText to Color(0xFF2345C8)
                                    "staff" -> Lucide.BriefcaseBusiness to Color(0xFF2345C8)
                                    "workflows" -> Lucide.ClipboardCheck to Color(0xFFD97706)
                                    "attendance" -> Lucide.Calendar to Color(0xFF2345C8)
                                    else -> Lucide.ClipboardCheck to Color(0xFF2345C8)
                                }
                                val upperStatus = row.status.uppercase().replace(' ', '_')
                                val statusAccent = when (upperStatus) {
                                    "ACTIVE", "APPROVED", "COMPLETED", "RESOLVED", "CLOSED", "PRESENT", "CHECKED_OUT", "VERIFIED", "IN_STOCK", "OK", "GOOD", "EXCELLENT", "RETURNED_TO_CLASS", "SUBMITTED", "MARKED" ->
                                        if (isLightSurface) Color(0xFF059669) else Color(0xFF34D399)
                                    "PENDING", "UNDER_REVIEW", "IN_PROGRESS", "SCHEDULED", "LOW_STOCK", "LOW", "REORDER", "LATE", "OPEN", "CHECKED_IN", "ON_HOLD" ->
                                        if (isLightSurface) Color(0xFFD97706) else Color(0xFFFBBF24)
                                    "CANCELLED", "REJECTED", "ABSENT", "OVERDUE", "URGENT", "HIGH", "OUT_OF_STOCK", "CRITICAL", "LOCKED" ->
                                        if (isLightSurface) Color(0xFFDC2626) else Color(0xFFF87171)
                                    else -> defaultAccent
                                }
                                val iconAccent = when {
                                    upperStatus in setOf("CANCELLED", "REJECTED", "ABSENT", "OVERDUE", "URGENT", "CRITICAL", "OUT_OF_STOCK") ->
                                        Color(0xFFDC2626)
                                    upperStatus in setOf("LOW_STOCK", "LOW", "REORDER") ->
                                        Color(0xFFD97706)
                                    else -> defaultAccent
                                }
                                Column(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Row(
                                        Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                                        verticalAlignment = Alignment.Top,
                                    ) {
                                        com.schooldb.mobile.ui.PremiumIconBadge(
                                            icon = sectionIcon,
                                            accent = iconAccent,
                                            size = 40.dp,
                                            iconSize = 19.dp,
                                            cornerRadius = 11.dp,
                                        )
                                        Column(
                                            Modifier.weight(1f),
                                            verticalArrangement = Arrangement.spacedBy(4.dp),
                                        ) {
                                            Row(
                                                Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                                verticalAlignment = Alignment.CenterVertically,
                                            ) {
                                                Text(
                                                    row.title,
                                                    modifier = Modifier.weight(1f, fill = false),
                                                    style = MaterialTheme.typography.titleSmall,
                                                    fontWeight = FontWeight.Bold,
                                                    maxLines = 2,
                                                    overflow = TextOverflow.Ellipsis,
                                                )
                                                if (row.status.isNotBlank()) {
                                                    SectionTagPill(
                                                        text = row.status.replace('_', ' ').lowercase().replaceFirstChar(Char::uppercase),
                                                        accent = statusAccent,
                                                        isLight = isLightSurface,
                                                    )
                                                }
                                            }
                                            if (row.subtitle.isNotBlank()) {
                                                Text(
                                                    row.subtitle,
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                    maxLines = 2,
                                                    overflow = TextOverflow.Ellipsis,
                                                )
                                            }
                                            if (row.detail.isNotBlank()) {
                                                Text(
                                                    row.detail,
                                                    style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.88f),
                                                    maxLines = 3,
                                                    overflow = TextOverflow.Ellipsis,
                                                )
                                            }
                                        }
                                        if (openRecord != null) {
                                            Box(Modifier.padding(top = 10.dp)) {
                                                Icon(
                                                    com.schooldb.mobile.ui.SchoolDbNavIcons.ChevronRight,
                                                    contentDescription = null,
                                                    modifier = Modifier.size(16.dp),
                                                    tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.7f),
                                                )
                                            }
                                        }
                                    }
                                    if (section == "attendance") {
                                        Spacer(Modifier.height(14.dp))
                                        Row(
                                            Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically,
                                        ) {
                                            Column(Modifier.weight(1f)) {
                                                Text(
                                                    if (row.locked) "Attendance locked" else "Open for correction",
                                                    fontWeight = FontWeight.SemiBold,
                                                    style = MaterialTheme.typography.bodyMedium,
                                                )
                                                Text(
                                                    when {
                                                        !row.locked -> "This session can be edited."
                                                        canUnlockAttendance -> "Switch off to reopen this session."
                                                        else -> "Only a Super Admin or Principal can unlock it."
                                                    },
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = AdminWebSlate,
                                                )
                                            }
                                            Switch(
                                                checked = row.locked,
                                                onCheckedChange = { checked ->
                                                    if (!checked && row.locked && canUnlockAttendance) {
                                                        unlockRequestId = row.id
                                                    }
                                                },
                                                enabled = row.locked && canUnlockAttendance && state.savingId == null,
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                if (state.page > 1 || state.total > state.pageSize) item {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically) {
                        OutlinedButton(onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            requestedPage = state.page - 1
                        },
                            enabled = !state.loading && state.page > 1,
                            shape = RoundedCornerShape(14.dp)) { Text("Previous") }
                        Text("Page ${state.page} of ${((state.total + state.pageSize - 1) / state.pageSize).coerceAtLeast(1)}",
                            style = MaterialTheme.typography.bodySmall, color = AdminWebSlate)
                        OutlinedButton(onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            requestedPage = state.page + 1
                        },
                            enabled = !state.loading && state.page * state.pageSize < state.total,
                            shape = RoundedCornerShape(14.dp)) { Text("Next") }
                    }
                }

                state.error?.let { message -> item { Text(message, color = MaterialTheme.colorScheme.error) } }
            }
        }
        }
    }
}

@Composable
internal fun StudentDirectoryFilters(
    state: AdminSectionState,
    classId: String,
    sectionId: String,
    gender: String,
    rte: String,
    onClass: (String) -> Unit,
    onSection: (String) -> Unit,
    onGender: (String) -> Unit,
    onRte: (String) -> Unit,
) {
    var expanded by rememberSaveable { mutableStateOf(false) }
    var syllabi by androidx.compose.runtime.remember { mutableStateOf<List<AdminSyllabusOption>>(emptyList()) }
    var syllabusId by rememberSaveable { mutableStateOf("") }
    var branchId by rememberSaveable { mutableStateOf("") }
    LaunchedEffect(Unit) {
        syllabi = runCatching {
            withContext(Dispatchers.IO) { AdminContentRepository().options() }
        }.getOrDefault(emptyList())
    }
    val branches = if (syllabusId.isBlank()) syllabi.flatMap { it.branches }
    else syllabi.find { it.id == syllabusId }?.branches.orEmpty()
    val allowedClassIds = if (syllabusId.isBlank() && branchId.isBlank()) null else {
        val matchingBranches = if (branchId.isNotBlank()) branches.filter { it.id == branchId } else branches
        matchingBranches.flatMap { it.classes }.map { it.id }.toSet()
    }
    val filteredClasses = if (allowedClassIds == null) state.studentClasses
    else state.studentClasses.filter { it.id in allowedClassIds }

    val haptic = LocalHapticFeedback.current
    val filterCount = listOf(syllabusId, branchId, classId, sectionId, gender, rte).count { it.isNotBlank() }
    val visibleSections = state.studentSections.filter {
        (classId.isBlank() || it.classId == classId) &&
            (allowedClassIds == null || it.classId in allowedClassIds)
    }
    val classNames = state.studentClasses.associate { it.id to it.name }
    val sectionOptions = visibleSections.map { section ->
        val className = classNames[section.classId]
        val label = if (classId.isBlank() && !className.isNullOrBlank()) "$className · ${section.name}" else section.name
        section.id to label
    }
    AdminCard(Modifier.fillMaxWidth()) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            TextButton(onClick = {
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                expanded = !expanded
            }, modifier = Modifier.weight(1f)) {
                Icon(Lucide.SlidersHorizontal, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(Modifier.width(8.dp))
                Text(if (expanded) "Hide filters" else if (filterCount > 0) "Filters · $filterCount active" else "Filter students")
            }
            if (filterCount > 0) TextButton(onClick = {
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                syllabusId = ""; branchId = ""
                onClass(""); onSection(""); onGender(""); onRte("")
            }) { Text("Reset") }
        }
        if (expanded) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        if (expanded) Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            if (syllabi.isNotEmpty()) {
                Row(
                    Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    StudentFilterDropdown(
                        label = "Syllabus",
                        options = listOf("" to "All syllabi") + syllabi.map { it.id to it.name },
                        selected = syllabusId,
                        onSelect = {
                            syllabusId = it
                            branchId = ""
                            onClass("")
                        },
                        modifier = Modifier.weight(1f),
                    )
                    StudentFilterDropdown(
                        label = "Branch",
                        options = listOf("" to "All branches") + branches.map { it.id to it.name },
                        selected = branchId,
                        onSelect = {
                            branchId = it
                            onClass("")
                        },
                        modifier = Modifier.weight(1f),
                    )
                }
            }
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                StudentFilterDropdown(
                    label = "Class",
                    options = listOf("" to "All classes") + filteredClasses.map { it.id to it.name },
                    selected = classId,
                    onSelect = onClass,
                    modifier = Modifier.weight(1f),
                )
                StudentFilterDropdown(
                    label = "Section",
                    options = listOf("" to "All sections") + sectionOptions,
                    selected = sectionId,
                    onSelect = onSection,
                    modifier = Modifier.weight(1f),
                )
            }
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                StudentFilterDropdown(
                    label = "Gender",
                    options = listOf("" to "All genders", "MALE" to "Male", "FEMALE" to "Female", "OTHER" to "Other"),
                    selected = gender,
                    onSelect = onGender,
                    modifier = Modifier.weight(1f),
                )
                StudentFilterDropdown(
                    label = "RTE status",
                    options = listOf("" to "All students", "true" to "RTE", "false" to "Non-RTE"),
                    selected = rte,
                    onSelect = onRte,
                    modifier = Modifier.weight(1f),
                )
            }
        }
    }
}

@Composable
private fun StudentFilterDropdown(
    label: String,
    options: List<Pair<String, String>>,
    selected: String,
    modifier: Modifier = Modifier,
    onSelect: (String) -> Unit,
) {
    com.schooldb.mobile.ui.WorkspaceOptionPicker(
        label = label, value = selected, options = options, modifier = modifier,
        onSelect = onSelect, placeholder = options.firstOrNull()?.second ?: "Not available",
    )
}

@Composable
private fun AttendanceDateRangeBar(
    fromDate: String,
    toDate: String,
    todayIso: String,
    onPickFrom: () -> Unit,
    onPickTo: () -> Unit,
    onResetToday: () -> Unit,
) {
    val formatter = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH)
    fun display(iso: String): String = runCatching { LocalDate.parse(iso).format(formatter) }.getOrDefault(iso)
    AdminCard(Modifier.fillMaxWidth()) {
        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    "Date range",
                    style = MaterialTheme.typography.labelLarge,
                    fontWeight = FontWeight.SemiBold,
                    color = MaterialTheme.colorScheme.onSurface,
                )
                if (fromDate != todayIso || toDate != todayIso) {
                    TextButton(
                        onClick = onResetToday,
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp),
                    ) {
                        Text("Reset to Today", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    }
                }
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                AttendanceDateField(
                    label = "From",
                    value = display(fromDate),
                    onClick = onPickFrom,
                    modifier = Modifier.weight(1f),
                )
                AttendanceDateField(
                    label = "To",
                    value = display(toDate),
                    onClick = onPickTo,
                    modifier = Modifier.weight(1f),
                )
            }
        }
    }
}

@Composable
private fun AttendanceDateField(
    label: String,
    value: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Surface(
        onClick = onClick,
        modifier = modifier,
        shape = RoundedCornerShape(14.dp),
        color = MaterialTheme.colorScheme.background,
        border = BorderStroke(1.dp, AdminWebBorder),
    ) {
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(Lucide.Calendar, contentDescription = null, modifier = Modifier.size(16.dp), tint = AdminWebIndigo)
            Column(Modifier.weight(1f)) {
                Text(label, style = MaterialTheme.typography.labelSmall, color = AdminWebSlate)
                Text(
                    value,
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Composable
private fun AdminAttendanceCalendarCard(
    calendar: AdminAttendanceCalendar?,
    monthIso: String,
    fromDate: String,
    toDate: String,
    todayIso: String,
    onPreviousMonth: () -> Unit,
    onNextMonth: () -> Unit,
    onSelectDate: (String) -> Unit,
) {
    val yearMonth = runCatching { YearMonth.parse(monthIso) }.getOrElse { YearMonth.now() }
    val monthTitle = "${yearMonth.month.getDisplayName(TextStyle.FULL, Locale.ENGLISH)} ${yearMonth.year}"
    val daysByDate = calendar?.days?.associateBy { it.date }.orEmpty()
    val firstDay = yearMonth.atDay(1)
    val leadingBlanks = firstDay.dayOfWeek.value % 7 // Sun = 0 .. Sat = 6
    val totalDays = yearMonth.lengthOfMonth()
    val totalCells = ((leadingBlanks + totalDays + 6) / 7) * 7
    val selectedSingle = fromDate == toDate
    val selectedDayInfo = if (selectedSingle) daysByDate[fromDate] else null
    val effectiveToday = calendar?.today?.takeIf { it.isNotBlank() } ?: todayIso

    AdminCard(Modifier.fillMaxWidth()) {
        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column {
                    Text(
                        monthTitle,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        "Tap a day to check marked, unmarked or holiday status",
                        style = MaterialTheme.typography.bodySmall,
                        color = AdminWebSlate,
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    IconButton(onClick = onPreviousMonth, modifier = Modifier.size(34.dp)) {
                        Icon(Lucide.ChevronLeft, contentDescription = "Previous month", modifier = Modifier.size(18.dp))
                    }
                    IconButton(onClick = onNextMonth, modifier = Modifier.size(34.dp)) {
                        Icon(Lucide.ChevronRight, contentDescription = "Next month", modifier = Modifier.size(18.dp))
                    }
                }
            }

            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                listOf("Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat").forEachIndexed { idx, label ->
                    Text(
                        label,
                        modifier = Modifier.weight(1f),
                        textAlign = TextAlign.Center,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.SemiBold,
                        color = if (idx == 0) Color(0xFFDC2626) else AdminWebSlate,
                    )
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                for (rowStart in 0 until totalCells step 7) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        for (offset in 0 until 7) {
                            val cellIndex = rowStart + offset
                            val dayNumber = cellIndex - leadingBlanks + 1
                            if (dayNumber < 1 || dayNumber > totalDays) {
                                Spacer(Modifier.weight(1f).height(42.dp))
                            } else {
                                val dateIso = yearMonth.atDay(dayNumber).toString()
                                val info = daysByDate[dateIso]
                                val status = info?.status ?: if (offset == 0) "WEEKEND" else if (dateIso > effectiveToday) "UPCOMING" else ""
                                val inRange = dateIso >= fromDate && dateIso <= toDate
                                val isEndpoint = dateIso == fromDate || dateIso == toDate
                                val isToday = dateIso == effectiveToday
                                val (bgColor, textColor, dotColor) = when (status) {
                                    "MARKED" -> Triple(Color(0xFFECFDF5), Color(0xFF047857), Color(0xFF10B981))
                                    "PARTIAL" -> Triple(Color(0xFFFFFBEB), Color(0xFFB45309), Color(0xFFF59E0B))
                                    "UNMARKED" -> Triple(Color(0xFFFEF2F2), Color(0xFFB91C1C), Color(0xFFEF4444))
                                    "HOLIDAY" -> Triple(Color(0xFFEEF2FF), Color(0xFF4338CA), Color(0xFF6366F1))
                                    "WEEKEND" -> Triple(Color(0xFFF8FAFC), Color(0xFF94A3B8), Color.Transparent)
                                    else -> Triple(Color(0xFFF8FAFC), Color(0xFF64748B), Color.Transparent)
                                }
                                Surface(
                                    onClick = { onSelectDate(dateIso) },
                                    modifier = Modifier.weight(1f).height(42.dp),
                                    shape = RoundedCornerShape(10.dp),
                                    color = if (isEndpoint) AdminWebIndigo.copy(alpha = 0.14f) else if (inRange) AdminWebIndigo.copy(alpha = 0.08f) else bgColor,
                                    border = when {
                                        isEndpoint -> BorderStroke(1.5.dp, AdminWebIndigo)
                                        isToday -> BorderStroke(1.dp, AdminWebIndigo.copy(alpha = 0.45f))
                                        else -> BorderStroke(0.5.dp, AdminWebBorder.copy(alpha = 0.55f))
                                    },
                                ) {
                                    Column(
                                        Modifier.fillMaxSize(),
                                        verticalArrangement = Arrangement.Center,
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                    ) {
                                        Text(
                                            dayNumber.toString(),
                                            style = MaterialTheme.typography.labelMedium,
                                            fontWeight = if (isEndpoint || isToday) FontWeight.Bold else FontWeight.Medium,
                                            color = if (isEndpoint) AdminWebIndigo else textColor,
                                        )
                                        if (dotColor != Color.Transparent) {
                                            Box(
                                                Modifier.padding(top = 2.dp).size(5.dp).clip(CircleShape).background(dotColor),
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            Row(
                Modifier.fillMaxWidth().padding(top = 2.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                CalendarLegendDot("Marked", Color(0xFF10B981))
                CalendarLegendDot("Partial", Color(0xFFF59E0B))
                CalendarLegendDot("Unmarked", Color(0xFFEF4444))
                CalendarLegendDot("Holiday", Color(0xFF6366F1))
            }

            val summaryText = if (!selectedSingle) {
                "Showing attendance from ${shortDate(fromDate)} to ${shortDate(toDate)}"
            } else if (selectedDayInfo != null) {
                val totalSec = calendar?.totalSections ?: 0
                when (selectedDayInfo.status) {
                    "HOLIDAY" -> "${shortDate(fromDate)} · Holiday${selectedDayInfo.holidayTitle?.let { " — $it" } ?: ""}"
                    "MARKED" -> "${shortDate(fromDate)} · Attendance marked (${selectedDayInfo.markedSections}/${totalSec.coerceAtLeast(selectedDayInfo.markedSections)} sections)"
                    "PARTIAL" -> "${shortDate(fromDate)} · Partially marked (${selectedDayInfo.markedSections}/$totalSec sections)"
                    "UNMARKED" -> "${shortDate(fromDate)} · Not marked yet"
                    "WEEKEND" -> "${shortDate(fromDate)} · Sunday (Weekly off)"
                    "UPCOMING" -> "${shortDate(fromDate)} · Upcoming date"
                    else -> shortDate(fromDate)
                }
            } else {
                "Selected: ${shortDate(fromDate)}"
            }
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
                color = Color(0xFFF8FAFC),
                border = BorderStroke(1.dp, AdminWebBorder),
            ) {
                Text(
                    summaryText,
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
                    style = MaterialTheme.typography.bodySmall,
                    fontWeight = FontWeight.Medium,
                    color = MaterialTheme.colorScheme.onSurface,
                )
            }
        }
    }
}

@Composable
private fun AdminSchoolCalendarCard(
    calendar: AdminAttendanceCalendar?,
    monthIso: String,
    selectedDate: String?,
    todayIso: String,
    onPreviousMonth: () -> Unit,
    onNextMonth: () -> Unit,
    onSelectDate: (String) -> Unit,
    onClearSelection: () -> Unit,
) {
    val yearMonth = runCatching { YearMonth.parse(monthIso) }.getOrElse { YearMonth.now() }
    val monthTitle = "${yearMonth.month.getDisplayName(TextStyle.FULL, Locale.ENGLISH)} ${yearMonth.year}"
    val daysByDate = calendar?.days?.associateBy { it.date }.orEmpty()
    val firstDay = yearMonth.atDay(1)
    val leadingBlanks = firstDay.dayOfWeek.value % 7 // Sun = 0 .. Sat = 6
    val totalDays = yearMonth.lengthOfMonth()
    val totalCells = ((leadingBlanks + totalDays + 6) / 7) * 7
    val effectiveToday = calendar?.today?.takeIf { it.isNotBlank() } ?: todayIso
    val activeDate = selectedDate ?: effectiveToday
    val selectedDayInfo = daysByDate[activeDate]

    AdminCard(Modifier.fillMaxWidth()) {
        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(Modifier.weight(1f)) {
                    Text(
                        monthTitle,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        "Tap a day to view holidays, exams or events",
                        style = MaterialTheme.typography.bodySmall,
                        color = AdminWebSlate,
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    IconButton(onClick = onPreviousMonth, modifier = Modifier.size(34.dp)) {
                        Icon(Lucide.ChevronLeft, contentDescription = "Previous month", modifier = Modifier.size(18.dp))
                    }
                    IconButton(onClick = onNextMonth, modifier = Modifier.size(34.dp)) {
                        Icon(Lucide.ChevronRight, contentDescription = "Next month", modifier = Modifier.size(18.dp))
                    }
                }
            }

            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                listOf("Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat").forEachIndexed { idx, label ->
                    Text(
                        label,
                        modifier = Modifier.weight(1f),
                        textAlign = TextAlign.Center,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.SemiBold,
                        color = if (idx == 0) Color(0xFFDC2626) else AdminWebSlate,
                    )
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                for (rowStart in 0 until totalCells step 7) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        for (offset in 0 until 7) {
                            val cellIndex = rowStart + offset
                            val dayNumber = cellIndex - leadingBlanks + 1
                            if (dayNumber < 1 || dayNumber > totalDays) {
                                Spacer(Modifier.weight(1f).height(42.dp))
                            } else {
                                val dateIso = yearMonth.atDay(dayNumber).toString()
                                val info = daysByDate[dateIso]
                                val status = info?.status ?: if (offset == 0) "WEEKEND" else ""
                                val isSelected = selectedDate == dateIso
                                val isToday = dateIso == effectiveToday
                                val (bgColor, textColor, dotColor) = when (status) {
                                    "HOLIDAY" -> Triple(Color(0xFFEEF2FF), Color(0xFF4338CA), Color(0xFF6366F1))
                                    "EXAM" -> Triple(Color(0xFFFFFBEB), Color(0xFFB45309), Color(0xFFF59E0B))
                                    "EVENT" -> Triple(Color(0xFFECFDF5), Color(0xFF047857), Color(0xFF10B981))
                                    "WEEKEND" -> Triple(Color(0xFFF8FAFC), Color(0xFF94A3B8), Color.Transparent)
                                    else -> Triple(Color(0xFFF8FAFC), Color(0xFF475569), Color.Transparent)
                                }
                                Surface(
                                    onClick = { onSelectDate(dateIso) },
                                    modifier = Modifier.weight(1f).height(42.dp),
                                    shape = RoundedCornerShape(10.dp),
                                    color = if (isSelected) AdminWebIndigo.copy(alpha = 0.14f) else bgColor,
                                    border = when {
                                        isSelected -> BorderStroke(1.5.dp, AdminWebIndigo)
                                        isToday -> BorderStroke(1.dp, AdminWebIndigo.copy(alpha = 0.5f))
                                        else -> BorderStroke(0.5.dp, AdminWebBorder.copy(alpha = 0.55f))
                                    },
                                ) {
                                    Column(
                                        Modifier.fillMaxSize(),
                                        verticalArrangement = Arrangement.Center,
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                    ) {
                                        Text(
                                            dayNumber.toString(),
                                            style = MaterialTheme.typography.labelMedium.copy(fontFeatureSettings = "tnum"),
                                            fontWeight = if (isSelected || isToday) FontWeight.Bold else FontWeight.Medium,
                                            color = if (isSelected) AdminWebIndigo else textColor,
                                        )
                                        if (dotColor != Color.Transparent) {
                                            Box(
                                                Modifier.padding(top = 2.dp).size(5.dp).clip(CircleShape).background(dotColor),
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            Row(
                Modifier.fillMaxWidth().padding(top = 2.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                CalendarLegendDot("Holiday", Color(0xFF6366F1))
                CalendarLegendDot("Event", Color(0xFF10B981))
                CalendarLegendDot("Exam", Color(0xFFF59E0B))
                CalendarLegendDot("Sunday", Color(0xFF94A3B8))
            }

            val summaryText = when {
                selectedDayInfo?.status == "HOLIDAY" ->
                    "${shortDate(activeDate)} · Holiday${selectedDayInfo.holidayTitle?.let { " — $it" } ?: ""}"
                selectedDayInfo?.status == "EXAM" ->
                    "${shortDate(activeDate)} · Exam${selectedDayInfo.eventTitle?.let { " — $it" } ?: ""}"
                selectedDayInfo?.status == "EVENT" ->
                    "${shortDate(activeDate)} · ${selectedDayInfo.eventTitle ?: "School event"}"
                selectedDayInfo?.status == "WEEKEND" ->
                    "${shortDate(activeDate)} · Sunday (Weekly off)"
                selectedDate != null ->
                    "${shortDate(activeDate)} · No school events scheduled"
                else ->
                    "Today · ${shortDate(effectiveToday)}"
            }
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
                color = Color(0xFFF8FAFC),
                border = BorderStroke(1.dp, AdminWebBorder),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 9.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Text(
                        summaryText,
                        modifier = Modifier.weight(1f),
                        style = MaterialTheme.typography.bodySmall,
                        fontWeight = FontWeight.Medium,
                        color = MaterialTheme.colorScheme.onSurface,
                    )
                    if (selectedDate != null) {
                        Text(
                            "Clear",
                            modifier = Modifier.clickable(onClick = onClearSelection),
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            color = AdminWebIndigo,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun CalendarLegendDot(label: String, color: Color) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
        Box(Modifier.size(7.dp).clip(CircleShape).background(color))
        Text(label, style = MaterialTheme.typography.labelSmall, color = AdminWebSlate)
    }
}

private val SectionAvatarPalette = listOf(
    Color(0xFF2345C8),
    Color(0xFF334155),
    Color(0xFF1E3A8A),
    Color(0xFF475569),
)

private fun sectionAccentColor(seed: String): Color =
    SectionAvatarPalette[abs(seed.hashCode()) % SectionAvatarPalette.size]

private fun formatSectionDateRange(raw: String): String {
    val trimmed = raw.trim()
    if (trimmed.isBlank()) return ""
    val fmtDayMonth = DateTimeFormatter.ofPattern("dd MMM", Locale.ENGLISH)
    val fmtFull = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH)
    if (trimmed.contains(" to ")) {
        val parts = trimmed.split(" to ", limit = 2)
        val start = runCatching { LocalDate.parse(parts[0].trim().take(10)) }.getOrNull()
        val end = runCatching { LocalDate.parse(parts[1].trim().take(10)) }.getOrNull()
        if (start != null && end != null) {
            return when {
                start == end -> start.format(fmtFull)
                start.year == end.year -> "${start.format(fmtDayMonth)} – ${end.format(fmtFull)}"
                else -> "${start.format(fmtFull)} – ${end.format(fmtFull)}"
            }
        }
    }
    val single = runCatching { LocalDate.parse(trimmed.take(10)) }.getOrNull()
    return single?.format(fmtFull) ?: trimmed
}

@Composable
private fun SectionTagPill(text: String, accent: Color, isLight: Boolean) {
    Surface(
        shape = RoundedCornerShape(7.dp),
        color = accent.copy(alpha = if (isLight) 0.10f else 0.22f),
    ) {
        Text(
            text = text,
            modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp),
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.SemiBold,
            color = accent,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
private fun CompactSectionYearPill(
    options: List<Pair<String, String>>,
    selected: String,
    onSelect: (String) -> Unit,
) {
    var expanded by rememberSaveable { mutableStateOf(false) }
    val currentLabel = options.firstOrNull { it.first == selected }?.second
        ?: options.firstOrNull()?.second
        ?: "Academic year"
    Box {
        Surface(
            onClick = { expanded = true },
            shape = RoundedCornerShape(12.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, AdminWebBorder),
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 11.dp, vertical = 7.dp),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(Lucide.Calendar, null, modifier = Modifier.size(14.dp), tint = AdminWebIndigo)
                Text(
                    text = currentLabel,
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                )
                Icon(Lucide.ChevronDown, null, modifier = Modifier.size(14.dp), tint = AdminWebSlate)
            }
        }
        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            options.forEach { (id, label) ->
                DropdownMenuItem(
                    text = {
                        Text(
                            label,
                            fontWeight = if (id == selected) FontWeight.Bold else FontWeight.Normal,
                            color = if (id == selected) AdminWebIndigo else MaterialTheme.colorScheme.onSurface,
                        )
                    },
                    onClick = {
                        onSelect(id)
                        expanded = false
                    },
                )
            }
        }
    }
}

@Composable
internal fun AdminSectionSkeleton(modifier: Modifier = Modifier) {
    Column(
        modifier.fillMaxSize().padding(18.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        AdminListSkeletonCard(rows = 5)
    }
}

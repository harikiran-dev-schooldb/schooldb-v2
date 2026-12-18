package com.schooldb.mobile.admin

import com.schooldb.mobile.ui.WorkspaceFilterChip

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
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
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import com.schooldb.mobile.network.ApiException
import com.schooldb.mobile.network.AuthenticatedApiClient
import com.composables.icons.lucide.ArrowLeft
import com.composables.icons.lucide.Check
import com.composables.icons.lucide.ChevronDown
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.Plus
import com.composables.icons.lucide.ArrowRight
import com.composables.icons.lucide.RefreshCw
import com.composables.icons.lucide.Search
import com.composables.icons.lucide.SlidersHorizontal
import com.composables.icons.lucide.X
import java.io.IOException
import java.net.URLEncoder
import java.nio.charset.StandardCharsets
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

private val sectionFilters = mapOf(
    "attendance" to listOf("ALL" to "All sessions", "TODAY" to "Today", "UNMARKED" to "Unmarked today", "LOCKED" to "Locked", "OPEN" to "Open"),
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
        forceRefresh: Boolean = false,
    ) {
        loadJob?.cancel()
        mutableState.update { current -> current.copy(loading = true, error = null) }
        loadJob = viewModelScope.launch(Dispatchers.IO) {
            try {
                val data = withContext(Dispatchers.IO) {
                    val parameters = mapOf(
                        "section" to section, "page" to page.toString(), "q" to query.trim(), "period" to period,
                        "classId" to classId, "sectionId" to sectionId, "gender" to gender, "isRte" to isRte,
                        "status" to status, "academicYearId" to academicYearId,
                    ).entries.joinToString("&") { (key, value) ->
                        "$key=${URLEncoder.encode(value, StandardCharsets.UTF_8.toString())}"
                    }
                    api.get("api/v1/mobile/admin/sections?$parameters",
                        cacheTtlMillis = 120_000L, forceRefresh = forceRefresh)
                }
                val items = data.getJSONArray("rows")
                val classes = data.optJSONArray("classes")
                val sections = data.optJSONArray("sections")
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
    var statusFilter by rememberSaveable(section) { mutableStateOf(initialStatus.ifBlank { if (section == "calendar") "UPCOMING" else "ALL" }) }
    var academicYearId by rememberSaveable(section) { mutableStateOf("") }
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
        status = statusFilter, academicYearId = academicYearId, forceRefresh = force,
    )
    BackHandler(enabled = !embedded, onBack = onBack)
    LaunchedEffect(section, query, period, studentClassId, studentSectionId, studentGender, studentRte,
        statusFilter, academicYearId, requestedPage) {
        if (query.isNotBlank()) delay(300)
        load()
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
        AlertDialog(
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
            tonalElevation = 4.dp,
        )
    }

    unlockRequest?.let { session ->
        AlertDialog(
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
            tonalElevation = 4.dp,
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
                                selected = statusFilter == status,
                                onClick = { statusFilter = status; requestedPage = 1 },
                                label = { Text(label) },
                            )
                        }
                    }
                }
                if (state.years.isNotEmpty()) item {
                    val defaultsToCurrent = section in setOf("fees", "fee-collection", "timetable")
                    val options = state.years.map { it.id to (it.name + if (it.active) " · Active" else "") }
                    StudentFilterDropdown(
                        "Academic year",
                        if (defaultsToCurrent) options else listOf("" to "All academic years") + options,
                        academicYearId.ifBlank { state.selectedYearId },
                        onSelect = { academicYearId = it; requestedPage = 1 },
                    )
                }
                if (section == "exams" && canManageExams && state.years.isNotEmpty()) item {
                    Button(
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            createExam = true
                        },
                        shape = RoundedCornerShape(14.dp),
                    ) {
                        Icon(Lucide.Plus, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("Create exam")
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
                            if (section == "students") "${state.total} students" else "${state.total} records",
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
                    AdminCard(rowModifier.fillMaxWidth()) {
                        if (section == "students" || section == "teachers") {
                            val initials = row.title.trim().split(Regex("\\s+"))
                                .filter { it.isNotEmpty() }.take(2)
                                .joinToString("") { it.first().uppercaseChar().toString() }
                                .ifBlank { "S" }
                            val meta = if (section == "students") listOf(
                                row.subtitle.removePrefix("Admission ").trim(), row.detail.trim(),
                            ).filter { it.isNotBlank() }.joinToString(" · ") else listOf(
                                row.subtitle.trim(), row.detail.trim(),
                            ).filter { it.isNotBlank() }.joinToString(" · ")
                            Row(
                                Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 14.dp),
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Surface(
                                    shape = CircleShape,
                                    color = Color(0xFFEEF2FF),
                                    border = BorderStroke(1.dp, Color(0xFFC7D2FE)),
                                    modifier = Modifier.size(44.dp),
                                ) {
                                    Box(contentAlignment = Alignment.Center) {
                                        Text(
                                            initials,
                                            style = MaterialTheme.typography.titleSmall,
                                            fontWeight = FontWeight.Bold,
                                            color = AdminWebIndigo,
                                        )
                                    }
                                }
                                Column(
                                    Modifier.weight(1f),
                                    verticalArrangement = Arrangement.spacedBy(4.dp),
                                ) {
                                    Row(
                                        Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Text(
                                            row.title,
                                            modifier = Modifier.weight(1f, fill = false),
                                            style = MaterialTheme.typography.titleMedium,
                                            fontWeight = FontWeight.SemiBold,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                        if (row.status.isNotBlank()) {
                                            AdminBadge(
                                                row.status.replace('_', ' ').lowercase().replaceFirstChar(Char::uppercase),
                                                isError = row.status in setOf("CANCELLED", "REJECTED", "ABSENT"),
                                            )
                                        }
                                    }
                                    if (meta.isNotBlank()) {
                                        Text(
                                            meta,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                }
                                if (openRecord != null) {
                                    Surface(
                                        shape = CircleShape,
                                        color = Color(0xFFEEF2FF),
                                        modifier = Modifier.size(32.dp),
                                    ) {
                                        Box(contentAlignment = Alignment.Center) {
                                            Icon(
                                                Lucide.ArrowRight,
                                                contentDescription = null,
                                                modifier = Modifier.size(15.dp),
                                                tint = AdminWebIndigo,
                                            )
                                        }
                                    }
                                }
                            }
                        } else {
                        Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalAlignment = Alignment.CenterVertically) {
                                Text(row.title, modifier = Modifier.weight(1f), style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 2, overflow = TextOverflow.Ellipsis)
                                if (openRecord != null) {
                                    Icon(Lucide.ArrowRight, contentDescription = null, modifier = Modifier.size(16.dp),
                                        tint = MaterialTheme.colorScheme.primary)
                                }
                            }
                            if (row.subtitle.isNotBlank()) Text(row.subtitle,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant)
                            if (row.detail.isNotBlank()) {
                                Text(row.detail, style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 3, overflow = TextOverflow.Ellipsis)
                            }
                                if (row.status.isNotBlank()) {
                                    AdminBadge(
                                        row.status.replace('_', ' ').lowercase().replaceFirstChar(Char::uppercase),
                                        isError = row.status in setOf("CANCELLED", "REJECTED", "ABSENT"),
                                    )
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
                            if (section == "leave" && canDecideLeave && row.status == "PENDING") {
                                Spacer(Modifier.height(14.dp))
                                Row(
                                    Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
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
                                        shape = RoundedCornerShape(14.dp),
                                    ) {
                                        Icon(Lucide.X, contentDescription = null)
                                        Spacer(Modifier.width(7.dp))
                                        Text("Reject")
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
                                        shape = RoundedCornerShape(14.dp),
                                    ) {
                                        Icon(Lucide.Check, contentDescription = null)
                                        Spacer(Modifier.width(7.dp))
                                        Text("Approve")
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
                if (state.loading) item { CircularProgressIndicator() }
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
    val haptic = LocalHapticFeedback.current
    val filterCount = listOf(classId, sectionId, gender, rte).count { it.isNotBlank() }
    val visibleSections = state.studentSections.filter { classId.isBlank() || it.classId == classId }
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
                onClass(""); onSection(""); onGender(""); onRte("")
            }) { Text("Reset") }
        }
        if (expanded) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        if (expanded) Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                StudentFilterDropdown(
                    label = "Class",
                    options = listOf("" to "All classes") + state.studentClasses.map { it.id to it.name },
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
internal fun AdminSectionSkeleton(modifier: Modifier = Modifier) {
    val transition = rememberInfiniteTransition(label = "section-skeleton")
    val pulse by transition.animateFloat(
        initialValue = 0.42f,
        targetValue = 0.82f,
        animationSpec = infiniteRepeatable(tween(850), repeatMode = RepeatMode.Reverse),
        label = "section-skeleton-pulse",
    )
    val fill = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = pulse)
    LazyColumn(modifier.fillMaxSize(), contentPadding = PaddingValues(18.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item { Text("Loading records…", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
        items(6) {
            Column(Modifier.fillMaxWidth().height(104.dp).clip(RoundedCornerShape(18.dp))
                .background(fill).padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Box(Modifier.fillMaxWidth(0.62f).height(15.dp).clip(RoundedCornerShape(7.dp))
                    .background(MaterialTheme.colorScheme.onSurface.copy(alpha = 0.10f)))
                Box(Modifier.fillMaxWidth(0.42f).height(12.dp).clip(RoundedCornerShape(6.dp))
                    .background(MaterialTheme.colorScheme.onSurface.copy(alpha = 0.08f)))
                Box(Modifier.fillMaxWidth(0.78f).height(12.dp).clip(RoundedCornerShape(6.dp))
                    .background(MaterialTheme.colorScheme.onSurface.copy(alpha = 0.08f)))
            }
        }
    }
}

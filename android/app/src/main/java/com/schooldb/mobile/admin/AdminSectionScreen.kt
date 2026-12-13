package com.schooldb.mobile.admin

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
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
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
import com.composables.icons.lucide.RefreshCw
import com.composables.icons.lucide.Search
import com.composables.icons.lucide.X
import java.io.IOException
import java.net.URLEncoder
import java.nio.charset.StandardCharsets
import org.json.JSONObject
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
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

internal data class AdminSectionState(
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

    fun load(
        section: String,
        page: Int = mutableState.value.page,
        query: String = "",
        period: String = "",
        classId: String = "",
        sectionId: String = "",
        gender: String = "",
        isRte: String = "",
        forceRefresh: Boolean = false,
    ) {
        mutableState.value = mutableState.value.copy(loading = true, error = null)
        viewModelScope.launch {
            try {
                val data = withContext(Dispatchers.IO) {
                    val encoded = URLEncoder.encode(query.trim(), StandardCharsets.UTF_8.toString())
                    val encodedPeriod = URLEncoder.encode(period, StandardCharsets.UTF_8.toString())
                    val encodedClassId = URLEncoder.encode(classId, StandardCharsets.UTF_8.toString())
                    val encodedSectionId = URLEncoder.encode(sectionId, StandardCharsets.UTF_8.toString())
                    api.get("api/v1/mobile/admin/sections?section=$section&page=$page&q=$encoded&period=$encodedPeriod&classId=$encodedClassId&sectionId=$encodedSectionId&gender=$gender&isRte=$isRte",
                        cacheTtlMillis = 120_000L, forceRefresh = forceRefresh)
                }
                val items = data.getJSONArray("rows")
                val classes = data.optJSONArray("classes")
                val sections = data.optJSONArray("sections")
                mutableState.value = mutableState.value.copy(
                    rows = (0 until items.length()).map { index ->
                        val item = items.getJSONObject(index)
                        AdminListRow(
                            id = item.optString("id"),
                            title = item.optString("title"),
                            subtitle = item.optString("subtitle"),
                            detail = item.optString("detail"),
                            status = item.optString("status"),
                            locked = item.optBoolean("locked"),
                        )
                    },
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
                )
            } catch (error: Exception) {
                mutableState.value = mutableState.value.copy(
                    loading = false,
                    error = when (error) {
                        is ApiException -> error.message
                        is IOException -> "Could not reach SchoolDB. Check your connection."
                        else -> "Could not load this page."
                    },
                )
            }
        }
    }

    fun decideLeave(
        requestId: String,
        decision: String,
        note: String,
        page: Int,
        query: String,
    ) {
        if (mutableState.value.savingId != null) return
        mutableState.value = mutableState.value.copy(
            savingId = requestId,
            error = null,
            actionMessage = null,
        )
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
                mutableState.value = mutableState.value.copy(
                    savingId = null,
                    actionMessage = if (decision == "APPROVED") {
                        "Leave request approved. A parent and student notification was created."
                    } else {
                        "Leave request rejected. A parent and student notification was created."
                    },
                )
                load("leave", page, query, forceRefresh = true)
            } catch (error: Exception) {
                mutableState.value = mutableState.value.copy(
                    savingId = null,
                    error = when (error) {
                        is ApiException -> error.message
                        is IOException -> "Could not reach SchoolDB. Check your connection."
                        else -> "Could not update this leave request."
                    },
                )
            }
        }
    }

    fun unlockAttendance(
        sessionId: String,
        page: Int,
        query: String,
    ) {
        if (mutableState.value.savingId != null) return
        mutableState.value = mutableState.value.copy(
            savingId = sessionId,
            error = null,
            actionMessage = null,
        )
        viewModelScope.launch {
            try {
                withContext(Dispatchers.IO) {
                    api.post("api/v1/attendance/session/$sessionId/unlock", JSONObject())
                }
                mutableState.value = mutableState.value.copy(
                    savingId = null,
                    actionMessage = "Attendance unlocked for correction.",
                )
                load("attendance", page, query, forceRefresh = true)
            } catch (error: Exception) {
                mutableState.value = mutableState.value.copy(
                    savingId = null,
                    error = when (error) {
                        is ApiException -> error.message
                        is IOException -> "Could not reach SchoolDB. Check your connection."
                        else -> "Could not unlock this attendance session."
                    },
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdminSectionScreen(
    section: String,
    canUnlockAttendance: Boolean,
    onBack: () -> Unit,
    onTicket: (String) -> Unit,
    onStudent: (String) -> Unit,
    onOpenSupport: (() -> Unit)? = null,
) {
    val viewModel: AdminSectionViewModel = viewModel(key = "admin-section-$section")
    val state by viewModel.state.collectAsStateWithLifecycle()
    val title = sectionTitles[section] ?: "School data"
    var query by rememberSaveable(section) { mutableStateOf("") }
    var studentClassId by rememberSaveable(section) { mutableStateOf("") }
    var studentSectionId by rememberSaveable(section) { mutableStateOf("") }
    var studentGender by rememberSaveable(section) { mutableStateOf("") }
    var studentRte by rememberSaveable(section) { mutableStateOf("") }
    var statusFilter by rememberSaveable(section) { mutableStateOf("ALL") }
    var birthdayPeriod by rememberSaveable(section) { mutableStateOf("TODAY") }
    var decisionRequest by rememberSaveable(section) { mutableStateOf<String?>(null) }
    var decisionType by rememberSaveable(section) { mutableStateOf("APPROVED") }
    var decisionNote by rememberSaveable(section) { mutableStateOf("") }
    var unlockRequestId by rememberSaveable(section) { mutableStateOf<String?>(null) }
    val unlockRequest = state.rows.firstOrNull { it.id == unlockRequestId }
    val statuses = state.rows.map { it.status }.filter(String::isNotBlank).distinct().sorted()
    val visibleRows = if (section == "birthdays" || statusFilter == "ALL") {
        state.rows
    } else {
        state.rows.filter { it.status == statusFilter }
    }
    val period = if (section == "birthdays") birthdayPeriod else ""
    BackHandler(onBack = onBack)
    LaunchedEffect(section, query, birthdayPeriod, studentClassId, studentSectionId, studentGender, studentRte) {
        delay(if (query.isBlank()) 0 else 350)
        statusFilter = "ALL"
        viewModel.load(section, 1, query, period = period, classId = studentClassId,
            sectionId = studentSectionId, gender = studentGender, isRte = studentRte)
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
                            focusedContainerColor = Color.White,
                            unfocusedContainerColor = Color.White,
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
                            viewModel.decideLeave(it, decisionType, decisionNote, state.page, query)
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
            containerColor = Color.White,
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
                        viewModel.unlockAttendance(session.id, state.page, query)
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
            containerColor = Color.White,
            tonalElevation = 4.dp,
        )
    }

    Scaffold(containerColor = MaterialTheme.colorScheme.background, topBar = {
        Column {
        AdminPremiumPageHeader(
            title = title,
            subtitle = sectionDescriptions[section] ?: "School records in this section",
            eyebrow = "SCHOOL OPERATIONS",
            onBack = onBack,
            actionIcon = Lucide.RefreshCw,
            actionDescription = "Refresh $title",
            actionEnabled = !state.loading,
            onAction = { viewModel.load(section, state.page, query, period = period, classId = studentClassId,
                sectionId = studentSectionId, gender = studentGender, isRte = studentRte, forceRefresh = true) },
        )
        if (section == "queries" && onOpenSupport != null) {
            Button(onClick = onOpenSupport, modifier = Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 8.dp)) {
                Text("Open Support Desk")
            }
        }
        }
    }) { padding ->
        PullToRefreshBox(
            isRefreshing = state.loading && state.rows.isNotEmpty(),
            onRefresh = { viewModel.load(section, state.page, query, period = period, classId = studentClassId,
                sectionId = studentSectionId, gender = studentGender, isRte = studentRte, forceRefresh = true) },
            modifier = Modifier.fillMaxSize().padding(padding),
        ) {
        if (state.loading && state.rows.isEmpty()) {
            AdminSectionSkeleton()
        } else if (state.error != null && state.rows.isEmpty()) {
            Column(Modifier.fillMaxSize().padding(24.dp),
                verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
                Text(state.error ?: "Could not load", color = MaterialTheme.colorScheme.error)
                Spacer(Modifier.height(12.dp))
                Button(onClick = { viewModel.load(section, 1, query, period = period, classId = studentClassId,
                    sectionId = studentSectionId, gender = studentGender, isRte = studentRte, forceRefresh = true) }) { Text("Try again") }
            }
        } else {
            LazyColumn(Modifier.fillMaxSize(),
                contentPadding = PaddingValues(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                item {
                    OutlinedTextField(
                        value = query,
                        onValueChange = { query = it.take(100) },
                        modifier = Modifier.fillMaxWidth(),
                        placeholder = { Text(if (section == "students") "Search name, admission no. or phone" else "Search $title") },
                        leadingIcon = { Icon(Lucide.Search, contentDescription = null) },
                        trailingIcon = {
                            if (query.isNotEmpty()) IconButton(onClick = { query = "" }) {
                                Icon(Lucide.X, contentDescription = "Clear search")
                            }
                        },
                        singleLine = true,
                        shape = MaterialTheme.shapes.medium,
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = MaterialTheme.colorScheme.primary,
                            unfocusedBorderColor = MaterialTheme.colorScheme.outlineVariant,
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
                            studentClassId = nextClassId
                            if (state.studentSections.none { it.id == studentSectionId && (nextClassId.isBlank() || it.classId == nextClassId) }) {
                                studentSectionId = ""
                            }
                        },
                        onSection = { studentSectionId = it },
                        onGender = { studentGender = it },
                        onRte = { studentRte = it },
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
                            FilterChip(
                                selected = birthdayPeriod == value,
                                onClick = { birthdayPeriod = value },
                                label = { Text(label) },
                                colors = FilterChipDefaults.filterChipColors(
                                    containerColor = Color.White,
                                    selectedContainerColor = Color(0xFFEEF2FF),
                                    selectedLabelColor = AdminWebIndigo,
                                ),
                                border = FilterChipDefaults.filterChipBorder(
                                    enabled = true,
                                    selected = birthdayPeriod == value,
                                    borderColor = AdminWebBorder,
                                    selectedBorderColor = Color(0xFFC7D2FE),
                                ),
                            )
                        }
                    }
                } else if (statuses.size > 1) item {
                    Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("ALL") .plus(statuses).forEach { status ->
                            FilterChip(
                                selected = statusFilter == status,
                                onClick = { statusFilter = status },
                                label = { Text(status.replace('_', ' ')) },
                                colors = FilterChipDefaults.filterChipColors(
                                    containerColor = Color.White,
                                    selectedContainerColor = Color(0xFFEEF2FF),
                                    selectedLabelColor = AdminWebIndigo,
                                ),
                                border = FilterChipDefaults.filterChipBorder(
                                    enabled = true,
                                    selected = statusFilter == status,
                                    borderColor = AdminWebBorder,
                                    selectedBorderColor = Color(0xFFC7D2FE),
                                ),
                            )
                        }
                    }
                }
                item {
                    Text(if (section == "birthdays") {
                        "${state.total} ${if (state.total == 1) "birthday" else "birthdays"}"
                    } else if (statusFilter == "ALL") {
                        "${state.total} records"
                    } else {
                        "${visibleRows.size} shown"
                    },
                        style = MaterialTheme.typography.labelLarge,
                        color = AdminWebSlate)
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
                    Surface(Modifier.fillMaxWidth(), color = Color.White, shape = RoundedCornerShape(18.dp),
                        border = BorderStroke(1.dp, AdminWebBorder)) {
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
                            Modifier.padding(18.dp), color = AdminWebSlate)
                    }
                }
                items(visibleRows, key = { it.id }) { row ->
                    val rowModifier = when (section) {
                        "queries" -> Modifier.clickable { onTicket(row.id) }
                        "students" -> Modifier.clickable { onStudent(row.id) }
                        else -> Modifier
                    }
                    Surface(modifier = rowModifier,
                        color = Color.White,
                        shadowElevation = 1.dp,
                        border = BorderStroke(1.dp, AdminWebBorder),
                        shape = RoundedCornerShape(20.dp)) {
                        Column(Modifier.fillMaxWidth().padding(17.dp)) {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text(row.title, modifier = Modifier.weight(1f), fontWeight = FontWeight.Bold,
                                    maxLines = 2, overflow = TextOverflow.Ellipsis)
                                if (row.status.isNotBlank()) {
                                    Surface(
                                        color = Color(0xFFEEF2FF),
                                        contentColor = AdminWebIndigo,
                                        shape = RoundedCornerShape(50),
                                        border = BorderStroke(1.dp, Color(0xFFC7D2FE)),
                                    ) {
                                        Text(
                                            row.status.replace('_', ' '),
                                            modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                                            style = MaterialTheme.typography.labelSmall,
                                        )
                                    }
                                }
                            }
                            if (row.subtitle.isNotBlank()) Text(row.subtitle,
                                style = MaterialTheme.typography.bodySmall,
                                color = AdminWebSlate)
                            if (row.detail.isNotBlank()) {
                                Spacer(Modifier.height(7.dp))
                                Text(row.detail, style = MaterialTheme.typography.bodyMedium,
                                    maxLines = 3, overflow = TextOverflow.Ellipsis)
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
                            if (section == "leave" && row.status == "PENDING") {
                                Spacer(Modifier.height(14.dp))
                                Row(
                                    Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                ) {
                                    OutlinedButton(
                                        onClick = {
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
                item {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically) {
                        OutlinedButton(onClick = { viewModel.load(section, state.page - 1, query, period = period, classId = studentClassId,
                            sectionId = studentSectionId, gender = studentGender, isRte = studentRte) },
                            enabled = !state.loading && state.page > 1,
                            shape = RoundedCornerShape(14.dp)) { Text("Previous") }
                        Text("Page ${state.page} of ${((state.total + state.pageSize - 1) / state.pageSize).coerceAtLeast(1)}",
                            style = MaterialTheme.typography.bodySmall, color = AdminWebSlate)
                        OutlinedButton(onClick = { viewModel.load(section, state.page + 1, query, period = period, classId = studentClassId,
                            sectionId = studentSectionId, gender = studentGender, isRte = studentRte) },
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
    val visibleSections = state.studentSections.filter { classId.isBlank() || it.classId == classId }
    val classNames = state.studentClasses.associate { it.id to it.name }
    val sectionOptions = visibleSections.map { section ->
        val className = classNames[section.classId]
        val label = if (classId.isBlank() && !className.isNullOrBlank()) "$className · ${section.name}" else section.name
        section.id to label
    }
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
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

@Composable
private fun StudentFilterDropdown(
    label: String,
    options: List<Pair<String, String>>,
    selected: String,
    modifier: Modifier = Modifier,
    onSelect: (String) -> Unit,
) {
    var expanded by rememberSaveable { mutableStateOf(false) }
    val selectedLabel = options.firstOrNull { it.first == selected }?.second ?: options.first().second
    Column(modifier) {
        Text(label, style = MaterialTheme.typography.labelSmall, color = AdminWebSlate,
            fontWeight = FontWeight.SemiBold)
        Spacer(Modifier.height(5.dp))
        Box {
            OutlinedButton(
                onClick = { expanded = true },
                modifier = Modifier.fillMaxWidth().height(48.dp),
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, AdminWebBorder),
                colors = ButtonDefaults.outlinedButtonColors(
                    containerColor = Color.White,
                    contentColor = AdminWebNavy,
                ),
            ) {
                Text(selectedLabel, modifier = Modifier.weight(1f), maxLines = 1,
                    overflow = TextOverflow.Ellipsis, color = AdminWebNavy)
                Icon(Lucide.ChevronDown, contentDescription = null,
                    tint = AdminWebSlate, modifier = Modifier.size(17.dp))
            }
            DropdownMenu(
                expanded = expanded,
                onDismissRequest = { expanded = false },
                modifier = Modifier.heightIn(max = 320.dp),
                containerColor = Color.White,
            ) {
                options.forEach { (value, optionLabel) ->
                    DropdownMenuItem(
                        text = { Text(optionLabel) },
                        onClick = {
                            expanded = false
                            onSelect(value)
                        },
                        trailingIcon = {
                            if (selected == value) Icon(Lucide.Check, contentDescription = null,
                                tint = AdminWebIndigo, modifier = Modifier.size(17.dp))
                        },
                    )
                }
            }
        }
    }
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
        item { Box(Modifier.width(100.dp).height(16.dp).clip(RoundedCornerShape(8.dp)).background(fill)) }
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

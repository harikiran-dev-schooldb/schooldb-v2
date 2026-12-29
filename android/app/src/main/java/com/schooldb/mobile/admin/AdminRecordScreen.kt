package com.schooldb.mobile.admin
import com.schooldb.mobile.ui.SchoolDbPremiumDialog

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.composables.icons.lucide.ArrowRight
import com.composables.icons.lucide.Calendar
import com.composables.icons.lucide.GraduationCap
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.Plus
import com.composables.icons.lucide.RefreshCw
import com.schooldb.mobile.network.AuthenticatedApiClient
import com.schooldb.mobile.ui.ConnectionStateScreen
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.abs
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

private fun JSONObject.recordText(key: String) = if (isNull(key)) "" else optString(key)
private fun JSONObject.records(key: String): List<JSONObject> = optJSONArray(key)?.let { rows ->
    (0 until rows.length()).mapNotNull(rows::optJSONObject)
}.orEmpty()
private fun JSONObject.recordName(key: String) = optJSONObject(key)?.recordText("name").orEmpty()
private fun JSONObject.amount(key: String) = optDouble(key).takeIf(Double::isFinite)?.let(::formatMoney).orEmpty()
private fun JSONObject.percent(key: String) = optDouble(key).takeIf(Double::isFinite)?.let(::formatPercent).orEmpty()
internal fun recordStatus(status: String) = com.schooldb.mobile.ui.formatEnumLabel(status)

@Composable
internal fun AdminRecordScreen(
    section: String,
    id: String,
    canPublish: Boolean,
    onBack: () -> Unit,
    onStudent: ((String) -> Unit)?,
) {
    val path = when (section) {
        "attendance" -> "attendance/session/$id"
        "fees" -> "fee-payments/$id"
        "teachers" -> "teachers/$id/profile"
        "classes" -> "classes/$id"
        "exams" -> "exams/$id"
        else -> return
    }
    val pageTitle = when (section) {
        "attendance" -> "Attendance register"
        "fees" -> "Payment receipt"
        "teachers" -> "Teacher 360°"
        "classes" -> "Class details"
        else -> "Exam details"
    }
    val api = remember { AuthenticatedApiClient() }
    val scope = rememberCoroutineScope()
    var data by remember(id) { mutableStateOf<JSONObject?>(null) }
    var error by remember(id) { mutableStateOf<String?>(null) }
    var revision by remember(id) { mutableIntStateOf(0) }
    var loading by remember(id) { mutableStateOf(true) }
    var deciding by remember(id) { mutableStateOf(false) }
    BackHandler(onBack = onBack)
    LaunchedEffect(id, revision) {
        loading = true
        error = null
        try {
            data = withContext(Dispatchers.IO) { api.get("api/v1/$path") }
        } catch (cancel: CancellationException) {
            throw cancel
        } catch (failure: Exception) {
            error = failure.message ?: "Unable to load this record."
        } finally {
            loading = false
        }
    }

    Scaffold(topBar = {
        AdminPremiumPageHeader(pageTitle, "", onBack, actionIcon = Lucide.RefreshCw,
            actionDescription = "Refresh $pageTitle", actionEnabled = !loading, onAction = { revision++ })
    }) { padding ->
        val record = data
        when {
            record == null && loading -> AdminSectionSkeleton(Modifier.padding(padding))
            record == null -> ConnectionStateScreen(error ?: "This record is unavailable.", { revision++ }, Modifier.padding(padding))
            section == "exams" -> AdminExamRecord(record, api, canPublish, onStudent, { revision++ }, Modifier.padding(padding))
            else -> LazyColumn(Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)) {
                if (loading) item { LinearProgressIndicator(Modifier.fillMaxWidth()) }
                error?.let { message -> item { Text(message, color = MaterialTheme.colorScheme.error) } }
                when (section) {
                    "attendance" -> {
                        val session = record.optJSONObject("session")
                        val marked = session?.records("records").orEmpty()
                            .associateBy { it.recordText("studentId") }
                        val students = record.records("students")
                        item {
                            RecordFields(
                                listOfNotNull(session?.recordName("class"), session?.recordName("section")).joinToString(" · "),
                                listOf(
                                    "Date" to shortDate(session?.recordText("attendanceDate").orEmpty()),
                                    "Session" to recordStatus(session?.recordText("sessionType").orEmpty()),
                                    "Academic year" to session?.recordName("academicYear").orEmpty(),
                                    "Marked" to "${students.count { it.recordText("studentId") in marked }} of ${students.size}",
                                    "Status" to if (session?.optBoolean("locked") == true) "Locked" else "Open",
                                ),
                                hero = true,
                            )
                        }
                        val unlockReq = record.optJSONObject("unlockRequest")?.takeIf { it.optString("id").isNotBlank() }
                        val canUnlock = record.optJSONObject("permissions")?.optBoolean("canUnlockAttendance") == true
                        if (unlockReq != null && session?.optBoolean("locked") == true && canUnlock) {
                            item {
                                Surface(
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = RoundedCornerShape(14.dp),
                                    color = MaterialTheme.colorScheme.surface,
                                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                                ) {
                                    Column(
                                        modifier = Modifier.padding(14.dp),
                                        verticalArrangement = Arrangement.spacedBy(8.dp),
                                    ) {
                                        Text(
                                            "Pending unlock request",
                                            style = MaterialTheme.typography.titleSmall,
                                            fontWeight = FontWeight.Bold,
                                        )
                                        Text(
                                            "Requested by ${unlockReq.optString("makerName", "Teacher")}",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                        unlockReq.optString("requestNote").takeIf { it.isNotBlank() && it != "null" }?.let { note ->
                                            Text(note, style = MaterialTheme.typography.bodySmall)
                                        }
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                                        ) {
                                            androidx.compose.material3.OutlinedButton(
                                                onClick = {
                                                    val reqId = unlockReq.getString("id")
                                                    deciding = true
                                                    scope.launch {
                                                        try {
                                                            withContext(Dispatchers.IO) {
                                                                api.post(
                                                                    "api/v1/attendance/unlock-requests/$reqId/decide",
                                                                    JSONObject().put("decision", "REJECTED"),
                                                                )
                                                            }
                                                            revision++
                                                        } catch (failure: Exception) {
                                                            error = failure.message ?: "Unable to reject request."
                                                        } finally {
                                                            deciding = false
                                                        }
                                                    }
                                                },
                                                enabled = !deciding,
                                                modifier = Modifier.weight(1f),
                                                shape = RoundedCornerShape(10.dp),
                                            ) {
                                                Text("Reject")
                                            }
                                            Button(
                                                onClick = {
                                                    val reqId = unlockReq.getString("id")
                                                    deciding = true
                                                    scope.launch {
                                                        try {
                                                            withContext(Dispatchers.IO) {
                                                                api.post(
                                                                    "api/v1/attendance/unlock-requests/$reqId/decide",
                                                                    JSONObject().put("decision", "APPROVED"),
                                                                )
                                                            }
                                                            revision++
                                                        } catch (failure: Exception) {
                                                            error = failure.message ?: "Unable to approve request."
                                                        } finally {
                                                            deciding = false
                                                        }
                                                    }
                                                },
                                                enabled = !deciding,
                                                modifier = Modifier.weight(1f),
                                                shape = RoundedCornerShape(10.dp),
                                            ) {
                                                Text("Approve & unlock")
                                            }
                                        }
                                    }
                                }
                            }
                        }
                        item {
                            val counts = students.groupingBy { student ->
                                marked[student.recordText("studentId")]?.recordText("status")?.let(::recordStatus) ?: "Not marked"
                            }.eachCount()
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                listOf("Present", "Absent", "Late", "Leave").forEach { status ->
                                    Surface(Modifier.weight(1f), shape = RoundedCornerShape(12.dp),
                                        color = attendanceTone(status).copy(alpha = .11f)) {
                                        Column(Modifier.padding(10.dp)) {
                                            Text((counts[status] ?: 0).toString(), style = MaterialTheme.typography.titleMedium,
                                                fontWeight = FontWeight.Bold, color = attendanceTone(status))
                                            Text(status, style = MaterialTheme.typography.labelSmall, color = attendanceTone(status))
                                        }
                                    }
                                }
                            }
                        }
                        items(students, key = { it.recordText("studentId") }) { student ->
                            val studentId = student.recordText("studentId")
                            val mark = marked[studentId]
                            val status = mark?.recordText("status")?.let(::recordStatus) ?: "Not marked"
                            RecordStudent(student.recordText("fullName"), status, studentId, onStudent)
                        }
                    }
                    "fees" -> {
                        val student = record.optJSONObject("student")
                        item {
                            RecordFields(
                                record.recordText("receiptNo").ifBlank { "Payment" },
                                listOf(
                                    "Student" to student?.recordText("fullName").orEmpty(),
                                    "Academic year" to student?.recordText("academicYear").orEmpty(),
                                    "Amount" to record.amount("amount"),
                                    "Payment date" to shortDate(record.recordText("paymentDate")),
                                    "Payment mode" to recordStatus(record.recordText("paymentMode")),
                                    "Reference" to record.recordText("referenceNo"),
                                    "Status" to recordStatus(record.recordText("status")),
                                ),
                                hero = true,
                            )
                        }
                        if (record.records("allocations").isNotEmpty()) item {
                            RecordFields("Installments", record.records("allocations").map { allocation ->
                                allocation.recordText("installmentName").ifBlank { allocation.recordText("feeCategory") } to allocation.amount("amount")
                            })
                        }
                        if (student != null && onStudent != null) item {
                            TextButton(onClick = { onStudent(student.recordText("id")) }) { Text("Open student profile") }
                        }
                    }
                    "teachers" -> {
                        val allocations = record.records("allocations")
                        val classTeacher = record.records("classTeacherAssignments")
                        val attendance = record.records("staffAttendances")
                        val teacherName = record.recordText("fullName")
                        val isActive = record.optBoolean("active")
                        item {
                            AdminCard(Modifier.fillMaxWidth()) {
                                Row(
                                    Modifier.fillMaxWidth().padding(18.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                                ) {
                                    com.schooldb.mobile.ui.StudentAvatar(
                                        name = teacherName,
                                        imageUrl = record.optString("imageUrl").ifBlank { null },
                                        size = 56.dp,
                                        backgroundColor = MaterialTheme.colorScheme.primary,
                                        contentColor = MaterialTheme.colorScheme.onPrimary,
                                    )
                                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                        Text(teacherName, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                            AdminBadge(if (isActive) "Active" else "Inactive", isSuccess = isActive, isError = !isActive)
                                            record.recordText("employeeId").takeIf(String::isNotBlank)?.let {
                                                Text(it, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                            }
                                        }
                                        record.recordText("designation").takeIf(String::isNotBlank)?.let {
                                            Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                        }
                                    }
                                }
                            }
                        }
                        item {
                            RecordFields("Profile details", listOf(
                                "Qualification" to record.recordText("qualification"),
                                "Joined" to shortDate(record.recordText("joiningDate")),
                                "Academic year" to record.optJSONObject("academicYear")?.recordText("name").orEmpty(),
                            ))
                        }
                        item {
                            RecordFields("Teaching overview", listOf(
                                "Subject assignments" to allocations.size.toString(),
                                "Class teacher roles" to classTeacher.size.toString(),
                                "Attendance records" to attendance.size.toString(),
                                "Leave requests" to record.records("staffLeaveRequests").size.toString(),
                            ))
                        }
                        if (classTeacher.isNotEmpty()) item {
                            RecordFields("Class teacher", classTeacher.mapIndexed { index, assignment ->
                                val label = if (classTeacher.size == 1) "Assigned class" else "Class ${index + 1}"
                                val value = listOf(assignment.recordName("class"), assignment.recordName("section"))
                                    .filter(String::isNotBlank).joinToString(" · ")
                                label to value
                            })
                        }
                        if (allocations.isNotEmpty()) item {
                            RecordFields("Subjects and classes", allocations.map { assignment ->
                                assignment.recordName("subject") to listOf(assignment.recordName("class"), assignment.recordName("section"))
                                    .filter(String::isNotBlank).joinToString(" · ")
                            })
                        }
                        if (attendance.isNotEmpty()) item {
                            val counts = attendance.groupingBy { recordStatus(it.recordText("status")) }.eachCount()
                            RecordFields("Staff attendance", listOf(
                                "Present" to (counts["Present"] ?: 0).toString(),
                                "Absent" to (counts["Absent"] ?: 0).toString(),
                                "Leave" to (counts["Leave"] ?: 0).toString(),
                            ))
                        }
                    }
                    "classes" -> item {
                        val branch = record.optJSONObject("branch")
                        RecordFields(record.recordText("name"), listOf(
                            "Class code" to record.recordText("code"),
                            "Branch" to branch?.recordText("name").orEmpty(),
                            "Syllabus" to branch?.recordName("syllabus").orEmpty(),
                            "Status" to if (record.optBoolean("active")) "Active" else "Inactive",
                        ), hero = true)
                    }
                }
            }
        }
    }
}

private fun examClassSortKey(name: String): Pair<Int, String> {
    val norm = name.trim().uppercase(Locale.ENGLISH).replace(Regex("[\\s_-]+"), "")
    val rank = when (norm) {
        "PLAYGROUP", "PG", "NURSERY", "NUR" -> 0
        "PREKG", "PKG", "PP1" -> 1
        "LKG", "KG1", "LOWERKG" -> 2
        "UKG", "KG2", "UPPERKG", "PP2" -> 3
        "I", "1", "CLASS1", "GRADE1" -> 11
        "II", "2", "CLASS2", "GRADE2" -> 12
        "III", "3", "CLASS3", "GRADE3" -> 13
        "IV", "4", "CLASS4", "GRADE4" -> 14
        "V", "5", "CLASS5", "GRADE5" -> 15
        "VI", "6", "CLASS6", "GRADE6" -> 16
        "VII", "7", "CLASS7", "GRADE7" -> 17
        "VIII", "8", "CLASS8", "GRADE8" -> 18
        "IX", "9", "CLASS9", "GRADE9" -> 19
        "X", "10", "CLASS10", "GRADE10" -> 20
        "XI", "11", "CLASS11", "GRADE11" -> 21
        "XII", "12", "CLASS12", "GRADE12" -> 22
        else -> 50
    }
    return rank to norm
}

private val ExamSubjectPalette: List<Color>
    @Composable get() = listOf(MaterialTheme.colorScheme.primary, MaterialTheme.colorScheme.tertiary)

@Composable
private fun AdminExamRecord(
    exam: JSONObject,
    api: AuthenticatedApiClient,
    canPublish: Boolean,
    onStudent: ((String) -> Unit)?,
    onPublished: () -> Unit,
    modifier: Modifier,
) {
    val id = exam.recordText("id")
    val path = "api/v1/exams/$id"
    val status = exam.recordText("status")
    val schedules = remember(exam) {
        exam.records("schedules").sortedWith(
            compareBy<JSONObject>(
                { it.recordText("examDate") },
                { examClassSortKey(it.recordName("class")).first },
                { examClassSortKey(it.recordName("class")).second },
                { it.recordText("startTime") },
                { it.recordName("subject") },
            ),
        )
    }
    val classes = remember(schedules) {
        schedules.mapNotNull { row ->
            row.optJSONObject("class")?.let { it.recordText("id") to it.recordText("name") }
        }.distinctBy { it.first }
            .sortedWith(compareBy({ examClassSortKey(it.second).first }, { examClassSortKey(it.second).second }))
    }
    var tab by rememberSaveable(id) { mutableStateOf("Timetable") }
    var timetableClassId by rememberSaveable(id) { mutableStateOf(classes.firstOrNull()?.first.orEmpty()) }
    var perfClassId by rememberSaveable(id) { mutableStateOf(classes.firstOrNull()?.first.orEmpty()) }
    var subjectId by rememberSaveable(id) { mutableStateOf("") }
    var data by remember(id) { mutableStateOf<JSONObject?>(null) }
    var loading by remember(id) { mutableStateOf(false) }
    var saving by remember(id) { mutableStateOf(false) }
    var publishStatus by remember(id) { mutableStateOf<String?>(null) }
    var addSchedule by rememberSaveable(id) { mutableStateOf(false) }
    var error by remember(id) { mutableStateOf<String?>(null) }
    var revision by remember(id) { mutableIntStateOf(0) }
    val haptic = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f

    LaunchedEffect(classes) {
        if (perfClassId.isBlank() && classes.isNotEmpty()) {
            perfClassId = classes.first().first
        }
    }

    LaunchedEffect(id, tab, perfClassId, status, revision) {
        data = null
        error = null
        val endpoint = when {
            tab == "Performance" && perfClassId.isNotBlank() ->
                "$path/subject-performance?classId=${android.net.Uri.encode(perfClassId)}"
            tab == "Publish review" && canPublish && status == "PUBLISHED" -> "$path/publish-checklist"
            else -> return@LaunchedEffect
        }
        loading = true
        try {
            data = withContext(Dispatchers.IO) { api.get(endpoint) }
        } catch (cancel: CancellationException) {
            throw cancel
        } catch (failure: Exception) {
            error = failure.message ?: "Unable to load this view."
        } finally {
            loading = false
        }
    }

    if (addSchedule && canPublish) AddAdminExamScheduleDialog(
        id, exam.recordText("academicYearId"), exam.recordText("startDate"), exam.recordText("endDate"),
        onClose = { addSchedule = false },
        onSaved = { addSchedule = false; onPublished() },
    )

    publishStatus?.let { target ->
        val publishingResults = target == "COMPLETED"
        val action = if (publishingResults) "Publish results" else "Publish timetable"
        SchoolDbPremiumDialog(
            onDismissRequest = { if (!saving) publishStatus = null },
            title = { Text("$action?") },
            text = {
                Text(
                    if (publishingResults) "Students and families will be able to view these results."
                    else "Students and families will be able to view this exam schedule.",
                )
            },
            confirmButton = {
                Button(enabled = !saving, onClick = {
                    saving = true
                    scope.launch {
                        try {
                            withContext(Dispatchers.IO) { api.patch(path, JSONObject().put("status", target)) }
                            tab = if (publishingResults) "Performance" else "Timetable"
                            onPublished()
                        } catch (cancel: CancellationException) {
                            throw cancel
                        } catch (failure: Exception) {
                            error = failure.message ?: "Unable to publish the exam."
                        } finally {
                            saving = false
                            publishStatus = null
                        }
                    }
                }) { Text(action) }
            },
            dismissButton = { TextButton(enabled = !saving, onClick = { publishStatus = null }) { Text("Cancel") } },
        )
    }

    val statusColor = when (status) {
        "COMPLETED" -> Color(0xFF059669)
        "PUBLISHED" -> AdminWebIndigo
        "DRAFT" -> Color(0xFFD97706)
        "CANCELLED" -> Color(0xFFE11D48)
        else -> Color(0xFF64748B)
    }
    val statusLabel = when (status) {
        "COMPLETED" -> "Results published"
        "PUBLISHED" -> "Scheduled"
        else -> recordStatus(status)
    }

    val filteredSchedules = remember(schedules, timetableClassId) {
        if (timetableClassId.isBlank()) schedules
        else schedules.filter { it.optJSONObject("class")?.recordText("id") == timetableClassId }
    }

    LazyColumn(
        modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        // Compact Exam Hero Card
        item {
            AdminCard(Modifier.fillMaxWidth()) {
                Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Top,
                    ) {
                        Text(
                            exam.recordText("name"),
                            modifier = Modifier.weight(1f),
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Spacer(Modifier.width(8.dp))
                        ExamPill(text = statusLabel, accent = statusColor, isLight = isLight)
                    }
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        val yearName = exam.recordName("academicYear")
                        if (yearName.isNotBlank()) {
                            ExamPill(text = yearName, accent = AdminWebIndigo, isLight = isLight)
                        }
                        Text(
                            "${schedules.size} schedules · ${classes.size} classes",
                            style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
        }

        // Sleek segmented tab bar
        item {
            val options = listOf("Timetable", "Performance") +
                if (canPublish && status == "PUBLISHED") listOf("Publish review") else emptyList()
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp),
                color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = if (isLight) 0.55f else 0.35f),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f)),
            ) {
                Row(Modifier.fillMaxWidth().padding(3.dp), horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                    options.forEach { name ->
                        val selected = tab == name
                        Surface(
                            onClick = {
                                if (!selected) {
                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    if (name == "Performance" && timetableClassId.isNotBlank()) {
                                        perfClassId = timetableClassId
                                    }
                                    tab = name
                                }
                            },
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(11.dp),
                            color = if (selected) MaterialTheme.colorScheme.surface else Color.Transparent,
                            shadowElevation = if (selected) 1.dp else 0.dp,
                        ) {
                            Box(Modifier.padding(vertical = 8.dp), contentAlignment = Alignment.Center) {
                                Text(
                                    name,
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                    color = if (selected) AdminWebIndigo else MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                )
                            }
                        }
                    }
                }
            }
        }

        if (loading || saving) item { LinearProgressIndicator(Modifier.fillMaxWidth()) }
        error?.let { message ->
            item {
                AdminCard(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(message, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
                        TextButton(onClick = { revision++ }) { Text("Reload") }
                    }
                }
            }
        }

        when (tab) {
            "Timetable" -> {
                // Sorted horizontal Class filter pills
                if (classes.isNotEmpty()) {
                    item {
                        Row(
                            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            ExamClassChip(
                                label = "All (${schedules.size})",
                                selected = timetableClassId.isBlank(),
                                isLight = isLight,
                                onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    timetableClassId = ""
                                },
                            )
                            classes.forEach { (cId, cName) ->
                                ExamClassChip(
                                    label = cName,
                                    selected = timetableClassId == cId,
                                    isLight = isLight,
                                    onClick = {
                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                        timetableClassId = cId
                                    },
                                )
                            }
                        }
                    }
                }

                if (canPublish && status in setOf("DRAFT", "PUBLISHED")) {
                    item {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                            Button(
                                onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    addSchedule = true
                                },
                                shape = RoundedCornerShape(12.dp),
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = AdminWebIndigo, contentColor = Color.White),
                            ) {
                                Icon(Lucide.Plus, null, modifier = Modifier.size(15.dp))
                                Spacer(Modifier.width(5.dp))
                                Text("Add schedule", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                            }
                            if (status == "DRAFT" && schedules.isNotEmpty()) {
                                TextButton(onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    publishStatus = "PUBLISHED"
                                }) { Text("Publish timetable", fontWeight = FontWeight.SemiBold) }
                            }
                        }
                    }
                }

                if (filteredSchedules.isEmpty()) {
                    item {
                        AdminCard(Modifier.fillMaxWidth()) {
                            Text(
                                "No schedules for this class.",
                                modifier = Modifier.padding(16.dp),
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                }

                items(filteredSchedules, key = { it.recordText("id") }) { schedule ->
                    ExamTimetableCard(schedule = schedule, showClassBadge = timetableClassId.isBlank(), isLight = isLight)
                }
            }

            "Performance" -> {
                if (classes.isEmpty()) {
                    item {
                        AdminCard(Modifier.fillMaxWidth()) {
                            Text(
                                "Add an exam schedule to open class performance.",
                                modifier = Modifier.padding(16.dp),
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                } else {
                    // Sorted horizontal Class selector pills
                    item {
                        Row(
                            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            classes.forEach { (cId, cName) ->
                                ExamClassChip(
                                    label = cName,
                                    selected = perfClassId == cId,
                                    isLight = isLight,
                                    onClick = {
                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                        perfClassId = cId
                                        subjectId = ""
                                    },
                                )
                            }
                        }
                    }
                }

                val subjects = data?.records("subjects").orEmpty()
                if (subjects.isNotEmpty()) {
                    // Compact horizontal Subject filter pills
                    item {
                        Row(
                            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            ExamClassChip(
                                label = "All subjects (${subjects.size})",
                                selected = subjectId.isBlank(),
                                isLight = isLight,
                                accent = androidx.compose.material3.MaterialTheme.colorScheme.tertiary,
                                onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    subjectId = ""
                                },
                            )
                            subjects.forEach { sub ->
                                val sId = sub.recordText("id")
                                ExamClassChip(
                                    label = sub.recordText("name"),
                                    selected = subjectId == sId,
                                    isLight = isLight,
                                    accent = androidx.compose.material3.MaterialTheme.colorScheme.tertiary,
                                    onClick = {
                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                        subjectId = sId
                                    },
                                )
                            }
                        }
                    }

                    items(subjects.filter { subjectId.isBlank() || it.recordText("id") == subjectId }, key = { it.recordText("id") }) { subject ->
                        ExamPerformanceCard(subject = subject, isLight = isLight)
                    }

                    val students = data?.records("students").orEmpty()
                    val support = students.filter { student ->
                        student.records("results").any { cell ->
                            (subjectId.isBlank() || cell.recordText("subjectId") == subjectId) &&
                                cell.recordText("status") in setOf("FAIL", "ABSENT", "PENDING")
                        }
                    }
                    item {
                        Row(
                            Modifier.fillMaxWidth().padding(top = 4.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text("Students needing review", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                            if (support.isNotEmpty()) {
                                ExamPill(text = "${support.size}", accent = Color(0xFFE11D48), isLight = isLight)
                            }
                        }
                    }
                    if (support.isEmpty()) {
                        item {
                            AdminCard(Modifier.fillMaxWidth()) {
                                Text(
                                    "No failed, absent, or pending entries in this view.",
                                    modifier = Modifier.padding(14.dp),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }
                    }
                    items(support, key = { it.recordText("studentId") }) { student ->
                        val subjectNames = subjects.associate { it.recordText("id") to it.recordText("name") }
                        val review = student.records("results").filter { cell ->
                            (subjectId.isBlank() || cell.recordText("subjectId") == subjectId) &&
                                cell.recordText("status") in setOf("FAIL", "ABSENT", "PENDING")
                        }.joinToString(" · ") { cell ->
                            "${subjectNames[cell.recordText("subjectId")].orEmpty()} ${recordStatus(cell.recordText("status"))}"
                        }
                        RecordStudent(student.recordText("fullName"), review, student.recordText("studentId"), onStudent)
                    }
                } else if (data != null) {
                    item {
                        AdminCard(Modifier.fillMaxWidth()) {
                            Text(
                                "No assessment data for this class.",
                                modifier = Modifier.padding(16.dp),
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                }
            }

            "Publish review" -> data?.let { checklist ->
                val expected = checklist.optInt("expectedCount")
                val missing = checklist.optInt("missingCount")
                item {
                    RecordFields("Marks checklist", listOf(
                        "Expected marks or grades" to expected.toString(),
                        "Missing entries" to missing.toString(),
                        "Schedules" to checklist.recordText("scheduleCount"),
                    ))
                }
                items(checklist.records("groups"), key = { "${it.recordText("scheduleId")}:${it.recordText("sectionId")}" }) { group ->
                    RecordFields(group.recordText("subjectName"), listOf(
                        "Class" to "${group.recordText("className")} · ${group.recordText("sectionName")}",
                        "Missing" to "${group.recordText("missingCount")} of ${group.recordText("expectedCount")}",
                    ))
                }
                item {
                    if (expected > 0 && missing == 0) Button(
                        enabled = !saving && !loading,
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            publishStatus = "COMPLETED"
                        },
                        shape = RoundedCornerShape(14.dp),
                    ) { Text("Publish results") }
                    else Text("Complete missing entries before publishing.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
    }
}

@Composable
private fun ExamTimetableCard(schedule: JSONObject, showClassBadge: Boolean, isLight: Boolean) {
    val subject = schedule.recordName("subject").ifBlank { "Subject" }
    val classLabel = listOf(schedule.recordName("class"), schedule.recordName("section"))
        .filter(String::isNotBlank).joinToString(" · ")
    val isoDate = schedule.recordText("examDate").take(10)
    val parsedDate = runCatching { LocalDate.parse(isoDate) }.getOrNull()
    val dayNum = parsedDate?.dayOfMonth?.toString()?.padStart(2, '0') ?: "—"
    val monthShort = parsedDate?.format(DateTimeFormatter.ofPattern("MMM", Locale.ENGLISH))?.uppercase(Locale.ENGLISH) ?: ""
    val timeRange = listOf(schedule.recordText("startTime"), schedule.recordText("endTime"))
        .filter(String::isNotBlank).joinToString(" – ")
    val assessment = if (schedule.recordText("assessmentType") == "GRADE") "Grade" else "${schedule.recordText("maxMarks")} marks"
    val accent = ExamSubjectPalette[abs(subject.hashCode()) % ExamSubjectPalette.size]

    AdminCard(Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = accent.copy(alpha = if (isLight) 0.10f else 0.22f),
                modifier = Modifier.width(48.dp),
            ) {
                Column(
                    modifier = Modifier.padding(vertical = 7.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(
                        dayNum,
                        style = MaterialTheme.typography.titleSmall.copy(fontFeatureSettings = "tnum"),
                        fontWeight = FontWeight.Bold,
                        color = accent,
                    )
                    if (monthShort.isNotBlank()) {
                        Text(
                            monthShort,
                            style = MaterialTheme.typography.labelSmall,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = accent.copy(alpha = 0.85f),
                        )
                    }
                }
            }

            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    subject,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (showClassBadge && classLabel.isNotBlank()) {
                        ExamPill(text = classLabel, accent = accent, isLight = isLight)
                    }
                    if (timeRange.isNotBlank()) {
                        Text(
                            timeRange,
                            style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    } else if (parsedDate != null) {
                        Text(
                            parsedDate.format(DateTimeFormatter.ofPattern("EEE, dd MMM", Locale.ENGLISH)),
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }

            ExamPill(text = assessment, accent = Color(0xFF64748B), isLight = isLight)
        }
    }
}

@Composable
private fun ExamPerformanceCard(subject: JSONObject, isLight: Boolean) {
    val name = subject.recordText("name")
    val avgPct = subject.optDouble("averagePercentage").takeIf { it.isFinite() } ?: 0.0
    val passPct = subject.optDouble("passRate").takeIf { it.isFinite() } ?: 0.0
    val passed = subject.optInt("passedStudents")
    val failed = subject.optInt("failedStudents")
    val pending = subject.optInt("pendingStudents")
    val tone = when {
        passPct >= 85.0 -> Color(0xFF059669)
        passPct >= 65.0 -> Color(0xFFD97706)
        else -> Color(0xFFE11D48)
    }

    AdminCard(Modifier.fillMaxWidth()) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    name,
                    modifier = Modifier.weight(1f),
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        "Avg ${formatPercent(avgPct)}",
                        style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        fontWeight = FontWeight.SemiBold,
                    )
                    ExamPill(text = "${formatPercent(passPct)} pass", accent = tone, isLight = isLight)
                }
            }

            Box(
                Modifier
                    .fillMaxWidth()
                    .height(6.dp)
                    .clip(RoundedCornerShape(3.dp))
                    .background(tone.copy(alpha = if (isLight) 0.14f else 0.24f)),
            ) {
                Box(
                    Modifier
                        .fillMaxWidth((passPct / 100.0).toFloat().coerceIn(0f, 1f))
                        .fillMaxHeight()
                        .clip(RoundedCornerShape(3.dp))
                        .background(tone),
                )
            }

            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                ExamPill(text = "$passed passed", accent = Color(0xFF059669), isLight = isLight)
                ExamPill(
                    text = "$failed review",
                    accent = if (failed > 0) Color(0xFFE11D48) else Color(0xFF64748B),
                    isLight = isLight,
                )
                if (pending > 0) {
                    ExamPill(text = "$pending pending", accent = Color(0xFFD97706), isLight = isLight)
                }
            }
        }
    }
}

@Composable
private fun ExamClassChip(
    label: String,
    selected: Boolean,
    isLight: Boolean,
    accent: Color = AdminWebIndigo,
    onClick: () -> Unit,
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(11.dp),
        color = if (selected) accent else MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, if (selected) accent else AdminWebBorder),
    ) {
        Text(
            text = label,
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
            style = MaterialTheme.typography.labelMedium,
            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
            color = if (selected) Color.White else MaterialTheme.colorScheme.onSurface,
            maxLines = 1,
        )
    }
}

@Composable
private fun ExamPill(text: String, accent: Color, isLight: Boolean) {
    Surface(
        shape = RoundedCornerShape(7.dp),
        color = accent.copy(alpha = if (isLight) 0.10f else 0.22f),
    ) {
        Text(
            text = text,
            modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp),
            style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
            fontWeight = FontWeight.SemiBold,
            color = accent,
            maxLines = 1,
        )
    }
}

@Composable
private fun RecordFields(title: String, fields: List<Pair<String, String>>, hero: Boolean = false) {
    val content: @Composable () -> Unit = {
        Column(
            Modifier
                .fillMaxWidth()
                .then(
                    if (hero) Modifier.background(Brush.linearGradient(listOf(MaterialTheme.colorScheme.primaryContainer.copy(alpha = .35f), MaterialTheme.colorScheme.surface)))
                    else Modifier
                )
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(9.dp),
        ) {
            Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            fields.filter { it.second.isNotBlank() }.forEach { (label, value) ->
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(label, Modifier.weight(1f), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(value, Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Medium)
                }
            }
        }
    }
    if (hero) {
        Surface(
            Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(20.dp),
            color = MaterialTheme.colorScheme.surface,
            shadowElevation = 2.dp,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        ) { content() }
    } else {
        AdminCard(Modifier.fillMaxWidth()) { content() }
    }
}

@Composable
private fun attendanceTone(status: String): Color = when (status.lowercase()) {
    "present" -> Color(0xFF087F66)
    "absent" -> Color(0xFFC62828)
    "late" -> Color(0xFF9A6700)
    "leave" -> Color(0xFF315CAD)
    else -> Color(0xFF64748B)
}

@Composable
private fun RecordStudent(name: String, summary: String, id: String, onStudent: ((String) -> Unit)?) {
    val canOpen = onStudent != null && id.isNotBlank()
    AdminCard(Modifier.fillMaxWidth().then(if (canOpen) Modifier.clickable { onStudent.invoke(id) } else Modifier)) {
        Row(Modifier.fillMaxWidth().padding(14.dp), horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically) {
            Surface(shape = RoundedCornerShape(12.dp), color = attendanceTone(summary).copy(alpha = .10f)) {
                Icon(Lucide.GraduationCap, null, Modifier.padding(10.dp).size(20.dp), tint = attendanceTone(summary))
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                Text(name, style = MaterialTheme.typography.titleSmall)
                Surface(shape = RoundedCornerShape(7.dp), color = attendanceTone(summary).copy(alpha = .10f)) {
                    Text(summary, Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                        style = MaterialTheme.typography.labelSmall, color = attendanceTone(summary))
                }
            }
            if (canOpen) Icon(Lucide.ArrowRight, null, Modifier.size(18.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

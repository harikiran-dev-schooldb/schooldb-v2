package com.schooldb.mobile.admin

import com.schooldb.mobile.ui.WorkspaceFilterChip

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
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
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.composables.icons.lucide.GraduationCap
import com.composables.icons.lucide.ArrowRight
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.RefreshCw
import com.schooldb.mobile.network.AuthenticatedApiClient
import com.schooldb.mobile.ui.ConnectionStateScreen
import com.schooldb.mobile.ui.WorkspaceOptionPicker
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
private fun recordStatus(status: String) = status.replace('_', ' ').lowercase().replaceFirstChar(Char::uppercase)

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
    var data by remember(id) { mutableStateOf<JSONObject?>(null) }
    var error by remember(id) { mutableStateOf<String?>(null) }
    var revision by remember(id) { mutableIntStateOf(0) }
    var loading by remember(id) { mutableStateOf(true) }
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
                        item {
                            RecordFields(record.recordText("fullName"), listOf(
                                "Employee ID" to record.recordText("employeeId"),
                                "Designation" to record.recordText("designation"),
                                "Qualification" to record.recordText("qualification"),
                                "Joined" to shortDate(record.recordText("joiningDate")),
                                "Status" to if (record.optBoolean("active")) "Active" else "Inactive",
                                "Academic year" to record.optJSONObject("academicYear")?.recordText("name").orEmpty(),
                            ), hero = true)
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
                            RecordFields("Class teacher", classTeacher.map { assignment ->
                                assignment.recordName("class") to assignment.recordName("section")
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
    val schedules = exam.records("schedules")
    val classes = schedules.mapNotNull { row ->
        row.optJSONObject("class")?.let { it.recordText("id") to it.recordText("name") }
    }.distinctBy { it.first }
    var tab by rememberSaveable(id) { mutableStateOf("Timetable") }
    var classId by rememberSaveable(id) { mutableStateOf("") }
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

    LaunchedEffect(id, tab, classId, status, revision) {
        data = null
        error = null
        val endpoint = when {
            tab == "Performance" && classId.isNotBlank() ->
                "$path/subject-performance?classId=${android.net.Uri.encode(classId)}"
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
        AlertDialog(
            onDismissRequest = { if (!saving) publishStatus = null },
            title = { Text("$action?") },
            text = { Text(if (publishingResults) "Students and families will be able to view these results."
                else "Students and families will be able to view this exam schedule.") },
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

    LazyColumn(modifier.fillMaxSize(), contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            RecordFields(exam.recordText("name"), listOf(
                "Academic year" to exam.recordName("academicYear"),
                "Status" to when (status) {
                    "COMPLETED" -> "Results published"
                    "PUBLISHED" -> "Scheduled"
                    else -> recordStatus(status)
                },
            ), hero = true)
        }
        item {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                val options = listOf("Timetable", "Performance") +
                    if (canPublish && status == "PUBLISHED") listOf("Publish review") else emptyList()
                options.forEach { name ->
                    WorkspaceFilterChip(selected = tab == name, onClick = {
                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        tab = name
                    }, label = { Text(name) })
                }
            }
        }
        if (loading || saving) item { LinearProgressIndicator(Modifier.fillMaxWidth()) }
        error?.let { message -> item {
            Text(message, color = MaterialTheme.colorScheme.error)
            TextButton(onClick = { revision++ }) { Text("Reload review") }
        } }
        when (tab) {
            "Timetable" -> {
                if (canPublish && status in setOf("DRAFT", "PUBLISHED")) item {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            addSchedule = true
                        }, shape = RoundedCornerShape(14.dp)) { Text("Add schedule") }
                        if (status == "DRAFT" && schedules.isNotEmpty()) {
                            TextButton(onClick = {
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                publishStatus = "PUBLISHED"
                            }) { Text("Publish timetable") }
                        }
                    }
                }
                if (schedules.isEmpty()) item { Text("No schedules have been added.") }
                items(schedules, key = { it.recordText("id") }) { schedule ->
                    RecordFields(schedule.recordName("subject"), listOf(
                        "Class" to listOf(schedule.recordName("class"), schedule.recordName("section")).filter(String::isNotBlank).joinToString(" · "),
                        "Exam date" to shortDate(schedule.recordText("examDate")),
                        "Time" to listOf(schedule.recordText("startTime"), schedule.recordText("endTime")).filter(String::isNotBlank).joinToString(" – "),
                        "Assessment" to if (schedule.recordText("assessmentType") == "GRADE") "Grade" else "${schedule.recordText("maxMarks")} marks",
                    ))
                }
            }
            "Performance" -> {
                if (classes.isEmpty()) item { Text("Add an exam schedule to open class performance.") }
                else item {
                    WorkspaceOptionPicker("Class", classId, classes, modifier = Modifier.fillMaxWidth(),
                        onSelect = { classId = it; subjectId = "" }, placeholder = "Select class")
                }
                val subjects = data?.records("subjects").orEmpty()
                if (subjects.isNotEmpty()) {
                    item {
                        WorkspaceOptionPicker("Subject", subjectId, listOf("" to "All subjects") +
                            subjects.map { it.recordText("id") to it.recordText("name") }, modifier = Modifier.fillMaxWidth(),
                            onSelect = { subjectId = it }, placeholder = "All subjects")
                    }
                    items(subjects.filter { subjectId.isBlank() || it.recordText("id") == subjectId }, key = { it.recordText("id") }) { subject ->
                        RecordFields(subject.recordText("name"), listOf(
                            "Average" to subject.percent("averagePercentage"),
                            "Pass rate" to subject.percent("passRate"),
                            "Passed" to subject.recordText("passedStudents"),
                            "Need review" to subject.recordText("failedStudents"),
                            "Pending" to subject.recordText("pendingStudents"),
                        ))
                    }
                    val students = data?.records("students").orEmpty()
                    val support = students.filter { student ->
                        student.records("results").any { cell -> (subjectId.isBlank() || cell.recordText("subjectId") == subjectId) &&
                            cell.recordText("status") in setOf("FAIL", "ABSENT", "PENDING") }
                    }
                    item { AdminHeading("Students needing review") }
                    if (support.isEmpty()) item { Text("No failed, absent, or pending entries in this view.") }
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
                } else if (data != null) item { Text("No assessment data for this class.") }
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
                    if (expected > 0 && missing == 0) Button(enabled = !saving && !loading, onClick = {
                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        publishStatus = "COMPLETED"
                    }, shape = RoundedCornerShape(14.dp)) { Text("Publish results") }
                    else Text("Complete missing entries before publishing.")
                }
            }
        }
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
    AdminCard(Modifier.fillMaxWidth().then(if (canOpen) Modifier.clickable { onStudent?.invoke(id) } else Modifier)) {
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

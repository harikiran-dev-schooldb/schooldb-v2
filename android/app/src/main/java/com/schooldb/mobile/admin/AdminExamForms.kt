package com.schooldb.mobile.admin
import com.schooldb.mobile.ui.SchoolDbPremiumDialog

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.schooldb.mobile.network.AuthenticatedApiClient
import com.schooldb.mobile.ui.WorkspaceOptionPicker
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId

private fun dateOrNull(value: String) = runCatching { LocalDate.parse(value) }.getOrNull()
private fun timeOrNull(value: String) = runCatching { LocalTime.parse(value) }.getOrNull()

@Composable
internal fun CreateAdminExamDialog(years: List<AdminSectionYear>, selectedYear: String, onClose: () -> Unit, onSaved: () -> Unit) {
    val today = remember { LocalDate.now(ZoneId.of("Asia/Kolkata")).toString() }
    var year by rememberSaveable { mutableStateOf(selectedYear.ifBlank { years.firstOrNull { it.active }?.id.orEmpty() }) }
    var name by rememberSaveable { mutableStateOf("") }
    var start by rememberSaveable { mutableStateOf(today) }
    var end by rememberSaveable { mutableStateOf(today) }
    val startDate = dateOrNull(start)
    val endDate = dateOrNull(end)
    AdminExamForm(
        title = "Create exam",
        action = "Create draft",
        canSave = year.isNotBlank() && name.trim().isNotEmpty() && startDate != null && endDate != null && endDate >= startDate,
        onClose = onClose,
        onSaved = onSaved,
        save = { api -> api.post("api/v1/exams", JSONObject().put("academicYearId", year)
            .put("name", name.trim()).put("startDate", start).put("endDate", end)) },
    ) {
        WorkspaceOptionPicker("Academic year", year, years.map { it.id to it.name }, onSelect = { year = it })
        ExamField("Exam name", name) { name = it.take(100) }
        ExamField("Start date (YYYY-MM-DD)", start) { start = it.take(10) }
        ExamField("End date (YYYY-MM-DD)", end) { end = it.take(10) }
    }
}

@Composable
internal fun AddAdminExamScheduleDialog(
    examId: String,
    yearId: String,
    startDate: String,
    endDate: String,
    onClose: () -> Unit,
    onSaved: () -> Unit,
) {
    val api = remember { AuthenticatedApiClient() }
    val contentRepo = remember { AdminContentRepository(api) }
    var syllabi by remember { mutableStateOf<List<AdminSyllabusOption>>(emptyList()) }
    var classes by remember { mutableStateOf<List<Pair<String, String>>>(emptyList()) }
    var sections by remember { mutableStateOf<List<Pair<String, String>>>(emptyList()) }
    var subjects by remember { mutableStateOf<List<Pair<String, String>>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var loadError by remember { mutableStateOf<String?>(null) }
    var syllabusId by rememberSaveable { mutableStateOf("") }
    var branchId by rememberSaveable { mutableStateOf("") }
    var classId by rememberSaveable { mutableStateOf("") }
    var sectionId by rememberSaveable { mutableStateOf("") }
    var subjectId by rememberSaveable { mutableStateOf("") }
    var type by rememberSaveable { mutableStateOf("MARKS") }
    var date by rememberSaveable { mutableStateOf(startDate.take(10)) }
    var start by rememberSaveable { mutableStateOf("") }
    var end by rememberSaveable { mutableStateOf("") }
    var max by rememberSaveable { mutableStateOf("") }
    var pass by rememberSaveable { mutableStateOf("") }

    LaunchedEffect(classId, yearId) {
        loading = true
        loadError = null
        try {
            val encodedClass = android.net.Uri.encode(classId)
            val encodedYear = android.net.Uri.encode(yearId)
            withContext(Dispatchers.IO) {
                if (syllabi.isEmpty()) {
                    syllabi = runCatching { contentRepo.options() }.getOrDefault(emptyList())
                }
                if (classes.isEmpty()) classes = api.examOptions("classes/options?academicYearId=$encodedYear")
                if (classId.isNotBlank()) coroutineScope {
                    val sectionOptions = async { api.examOptions("sections/options?classId=$encodedClass&academicYearId=$encodedYear") }
                    val subjectOptions = async { api.examOptions("class-subjects/options?classId=$encodedClass&academicYearId=$encodedYear") }
                    val nextSections = sectionOptions.await()
                    val nextSubjects = subjectOptions.await()
                    sections = nextSections
                    subjects = nextSubjects
                }
            }
        } catch (cancel: CancellationException) {
            throw cancel
        } catch (error: Exception) {
            loadError = error.message ?: "Unable to load schedule options."
        } finally {
            loading = false
        }
    }

    val branches = remember(syllabi, syllabusId) {
        if (syllabusId.isBlank()) syllabi.flatMap { it.branches }
        else syllabi.find { it.id == syllabusId }?.branches.orEmpty()
    }
    val allowedClassIds = remember(syllabi, syllabusId, branchId) {
        if (syllabusId.isBlank() && branchId.isBlank()) null
        else {
            val matchingBranches = if (branchId.isNotBlank()) branches.filter { it.id == branchId } else branches
            matchingBranches.flatMap { it.classes }.map { it.id }.toSet()
        }
    }
    val filteredClasses = remember(classes, allowedClassIds) {
        if (allowedClassIds == null) classes else classes.filter { it.first in allowedClassIds }
    }

    val scheduledDate = dateOrNull(date)
    val firstDate = dateOrNull(startDate.take(10))
    val lastDate = dateOrNull(endDate.take(10))
    val startTime = timeOrNull(start)
    val endTime = timeOrNull(end)
    val validTimes = (start.isBlank() && end.isBlank()) ||
        (startTime != null && endTime != null && endTime > startTime)
    val maximum = max.toDoubleOrNull()?.takeIf { it.isFinite() && it > 0 }
    val passMarks = pass.toDoubleOrNull()?.takeIf { it.isFinite() && it >= 0 }
    val validMarks = type == "GRADE" || (maximum != null && (pass.isBlank() || (passMarks != null && passMarks <= maximum)))

    AdminExamForm(
        title = "Add exam schedule",
        action = "Save schedule",
        canSave = !loading && loadError == null && classId.isNotBlank() && subjectId.isNotBlank() &&
            scheduledDate != null && (firstDate == null || scheduledDate >= firstDate) &&
            (lastDate == null || scheduledDate <= lastDate) && validTimes && validMarks,
        onClose = onClose,
        onSaved = onSaved,
        save = { client -> client.post("api/v1/exams/$examId/schedules", JSONObject()
            .put("classId", classId).put("sectionId", sectionId.ifBlank { null } ?: JSONObject.NULL)
            .put("subjectId", subjectId).put("examDate", date)
            .put("startTime", start.ifBlank { null } ?: JSONObject.NULL)
            .put("endTime", end.ifBlank { null } ?: JSONObject.NULL)
            .put("assessmentType", type)
            .put("maxMarks", if (type == "GRADE") 1 else maximum)
            .put("passMarks", if (type == "MARKS") passMarks ?: JSONObject.NULL else JSONObject.NULL)) },
    ) {
        if (loading) LinearProgressIndicator(Modifier.fillMaxWidth())
        loadError?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        if (syllabi.isNotEmpty()) {
            WorkspaceOptionPicker(
                "Syllabus",
                syllabusId,
                listOf("" to "All syllabi") + syllabi.map { it.id to it.name },
                onSelect = {
                    syllabusId = it
                    branchId = ""
                    classId = ""
                    sectionId = ""
                    subjectId = ""
                },
                placeholder = "All syllabi",
            )
            WorkspaceOptionPicker(
                "Academic branch",
                branchId,
                listOf("" to "All branches") + branches.map { it.id to it.name },
                onSelect = {
                    branchId = it
                    classId = ""
                    sectionId = ""
                    subjectId = ""
                },
                placeholder = "All branches",
            )
        }
        WorkspaceOptionPicker("Class", classId, filteredClasses, onSelect = {
            classId = it
            sectionId = ""
            subjectId = ""
        })
        if (classId.isNotBlank()) {
            WorkspaceOptionPicker("Section", sectionId, listOf("" to "All sections") + sections,
                onSelect = { sectionId = it }, placeholder = "All sections")
            WorkspaceOptionPicker("Subject", subjectId, subjects, onSelect = { subjectId = it })
            if (!loading && subjects.isEmpty()) Text("No subjects are assigned to this class for the exam year.")
        }
        WorkspaceOptionPicker("Assessment", type, listOf("MARKS" to "Marks", "GRADE" to "Grade"), onSelect = { type = it })
        ExamField("Exam date (YYYY-MM-DD)", date) { date = it.take(10) }
        ExamField("Start time (HH:MM, optional)", start) { start = it.take(5) }
        ExamField("End time (HH:MM, optional)", end) { end = it.take(5) }
        if (type == "MARKS") {
            ExamField("Maximum marks", max) { max = it.take(8) }
            ExamField("Pass marks (optional)", pass) { pass = it.take(8) }
        }
    }
}

private suspend fun AuthenticatedApiClient.examOptions(path: String): List<Pair<String, String>> {
    val rows = get("api/v1/$path").optJSONArray("items") ?: return emptyList()
    return (0 until rows.length()).mapNotNull { index ->
        rows.optJSONObject(index)?.let { row ->
            val id = row.optString("id")
            val label = row.optString("name").ifBlank { row.optString("label") }
            if (id.isNotBlank() && label.isNotBlank()) id to label else null
        }
    }
}

@Composable
private fun ExamField(label: String, value: String, onChange: (String) -> Unit) {
    OutlinedTextField(
        value,
        onChange,
        Modifier.fillMaxWidth(),
        label = { Text(label) },
        singleLine = true,
        shape = RoundedCornerShape(14.dp),
        colors = OutlinedTextFieldDefaults.colors(
            focusedContainerColor = MaterialTheme.colorScheme.surface,
            unfocusedContainerColor = MaterialTheme.colorScheme.surface,
            focusedBorderColor = MaterialTheme.colorScheme.primary,
            unfocusedBorderColor = MaterialTheme.colorScheme.outlineVariant,
        ),
    )
}

@Composable
private fun AdminExamForm(
    title: String,
    action: String,
    canSave: Boolean,
    onClose: () -> Unit,
    onSaved: () -> Unit,
    save: suspend (AuthenticatedApiClient) -> JSONObject,
    content: @Composable () -> Unit,
) {
    val scope = rememberCoroutineScope()
    val haptic = LocalHapticFeedback.current
    val api = remember { AuthenticatedApiClient() }
    var saving by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    SchoolDbPremiumDialog(
        onDismissRequest = { if (!saving) onClose() },
        title = { Text(title, fontWeight = FontWeight.Bold) },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(16.dp)) {
                content()
                error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            }
        },
        confirmButton = {
            Button(enabled = canSave && !saving, shape = RoundedCornerShape(14.dp), onClick = {
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                saving = true
                error = null
                scope.launch {
                    try {
                        withContext(Dispatchers.IO) { save(api) }
                        onSaved()
                    } catch (cancel: CancellationException) {
                        throw cancel
                    } catch (failure: Exception) {
                        error = failure.message ?: "Unable to save this exam."
                    } finally {
                        saving = false
                    }
                }
            }) { Text(if (saving) "Saving…" else action) }
        },
        dismissButton = { TextButton(enabled = !saving, onClick = onClose) { Text("Cancel") } },
        shape = RoundedCornerShape(28.dp),
        containerColor = MaterialTheme.colorScheme.surface,
    )
}

package com.schooldb.mobile.family

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.ArrowDropDown
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

internal data class FamilyWorkspaceActions(
    val year: (String) -> Unit,
    val filter: (String, String) -> Unit,
    val page: (Int) -> Unit,
)
internal val LocalFamilyWorkspaceActions = compositionLocalOf { FamilyWorkspaceActions({}, { _, _ -> }, {}) }

internal fun familyReadable(value: String) = value.lowercase().replace('_', ' ').replaceFirstChar(Char::uppercase)

@Composable
internal fun WorkspaceDropdown(
    label: String,
    value: String?,
    options: List<FamilyOption>,
    onSelect: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    com.schooldb.mobile.ui.WorkspaceOptionPicker(
        label = label, value = value, options = options.map { it.id to it.name },
        onSelect = onSelect, modifier = modifier,
    )
}

@Composable
internal fun FamilyWorkspaceControls(state: FamilyUiState, details: FamilyStudentDetails) {
    val meta = details.workspace ?: return
    val actions = LocalFamilyWorkspaceActions.current
    val yearViews = setOf("ATTENDANCE", "HOMEWORK", "EXAMS", "RESULTS", "REPORT_CARD", "TIMETABLE", "FEES", "LEAVE")
    val filters = meta.view in yearViews || meta.view in setOf("LIBRARY", "DOCUMENTS", "CALENDAR")
    if (!filters) return
    var showFilters by rememberSaveable(meta.view) { mutableStateOf(false) }
    Card(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 4.dp),
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Column(Modifier.padding(horizontal = 12.dp, vertical = 4.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("Filters", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
                    if (meta.view in yearViews) {
                        val yearName = details.attendanceAcademicYears.firstOrNull { it.id == details.selectedAttendanceAcademicYearId }?.name
                        val examName = if (meta.view in setOf("EXAMS", "RESULTS")) meta.examOptions.firstOrNull { it.id == meta.selectedExamId }?.name else null
                        Text(listOfNotNull(yearName, examName).joinToString(" · ").ifBlank { "Choose academic year" },
                            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    } else {
                        Text(if (showFilters) "Choose options" else "Show available options", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
                IconButton(onClick = { showFilters = !showFilters }) {
                    Icon(if (showFilters) Icons.Default.KeyboardArrowUp else Icons.Default.KeyboardArrowDown,
                        if (showFilters) "Hide filters" else "Show filters")
                }
            }
            if (showFilters) {
                if (meta.view in yearViews) WorkspaceDropdown(
                    "Academic year", details.selectedAttendanceAcademicYearId,
                    details.attendanceAcademicYears.map { FamilyOption(it.id, it.name + if (it.id == meta.currentAcademicYearId) " · Active" else "") },
                    actions.year,
                )
                if (meta.view in setOf("EXAMS", "RESULTS")) WorkspaceDropdown("Examination", meta.selectedExamId,
                    meta.examOptions.mapIndexed { index, option -> if (index == 0) option.copy(name = option.name + " · Latest") else option },
                    { actions.filter("exam", it) })
                if (meta.view == "HOMEWORK") {
                    WorkspaceDropdown("Subject", state.workspaceSubject, listOf(FamilyOption("ALL", "All subjects")) + meta.subjectOptions, { actions.filter("subject", it) })
                    WorkspaceDropdown("Due date", state.workspaceStatus, listOf(FamilyOption("ALL", "All assignments"), FamilyOption("CURRENT", "Upcoming / no due date"), FamilyOption("PAST", "Past due date")), { actions.filter("status", it) })
                }
                if (meta.view == "LEAVE") WorkspaceDropdown("History status", state.workspaceStatus,
                    listOf("ALL", "PENDING", "APPROVED", "REJECTED", "CANCELLED").map { FamilyOption(it, if (it == "ALL") "All statuses" else familyReadable(it)) }, { actions.filter("status", it) })
                if (meta.view == "LIBRARY") WorkspaceDropdown("Loan status", state.workspaceStatus,
                    listOf(FamilyOption("BORROWED", "Currently borrowed"), FamilyOption("RETURNED", "Return history"), FamilyOption("ALL", "All loans")), { actions.filter("status", it) })
                if (meta.view == "DOCUMENTS") WorkspaceDropdown("Document type", state.workspaceType,
                    listOf(FamilyOption("ALL", "All documents")) + meta.documentTypes.map { FamilyOption(it, familyReadable(it)) }, { actions.filter("type", it) })
                if (meta.view == "CALENDAR") {
                    WorkspaceDropdown("Period", state.workspacePeriod, listOf(FamilyOption("UPCOMING", "Upcoming events"), FamilyOption("PAST", "Past events")), { actions.filter("period", it) })
                    WorkspaceDropdown("Category", state.workspaceCategory, listOf(FamilyOption("ALL", "All categories")) + meta.eventCategories.map { FamilyOption(it, familyReadable(it)) }, { actions.filter("category", it) })
                }
                Spacer(Modifier.height(4.dp))
            }
        }
    }
}

@Composable
internal fun FamilyWorkspacePagination(meta: FamilyWorkspaceMetadata) {
    val actions = LocalFamilyWorkspaceActions.current
    if (meta.page <= 1 && !meta.hasNext) return
    Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
        OutlinedButton(onClick = { actions.page(meta.page - 1) }, enabled = meta.page > 1) { Text("Previous") }
        Text("Page " + meta.page, style = MaterialTheme.typography.labelMedium)
        OutlinedButton(onClick = { actions.page(meta.page + 1) }, enabled = meta.hasNext) { Text("Next") }
    }
}

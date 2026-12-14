package com.schooldb.mobile.family

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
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
    var expanded by remember { mutableStateOf(false) }
    Column(modifier, verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Box {
            OutlinedButton(
                onClick = { expanded = true },
                enabled = options.isNotEmpty(),
                modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp),
                shape = RoundedCornerShape(11.dp),
                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
            ) {
                Text(options.firstOrNull { it.id == value }?.name ?: "Not available", Modifier.weight(1f), color = MaterialTheme.colorScheme.onSurface, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Text("⌄", color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
                options.forEach { option ->
                    DropdownMenuItem(
                        text = { Text(option.name, fontWeight = if (option.id == value) FontWeight.Bold else FontWeight.Normal) },
                        onClick = { expanded = false; onSelect(option.id) },
                    )
                }
            }
        }
    }
}

@Composable
internal fun FamilyWorkspaceControls(state: FamilyUiState, details: FamilyStudentDetails) {
    val meta = details.workspace ?: return
    val actions = LocalFamilyWorkspaceActions.current
    val yearViews = setOf("ATTENDANCE", "HOMEWORK", "EXAMS", "RESULTS", "REPORT_CARD", "TIMETABLE", "FEES", "LEAVE")
    val filters = meta.view in yearViews || meta.view in setOf("LIBRARY", "DOCUMENTS", "CALENDAR")
    if (!filters) return
    Card(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 6.dp),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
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

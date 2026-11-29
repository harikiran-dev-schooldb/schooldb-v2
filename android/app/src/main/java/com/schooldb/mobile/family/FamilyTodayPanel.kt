package com.schooldb.mobile.family

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import java.time.LocalDate

internal fun homeworkDueOn(items: List<FamilyHomeworkDetails>, day: LocalDate): List<FamilyHomeworkDetails> =
    items.filter { it.dueDate?.take(10) == day.toString() }

internal fun classesOn(items: List<FamilyTimetableEntry>, day: LocalDate): List<FamilyTimetableEntry> =
    items.filter { it.day.equals(day.dayOfWeek.name, ignoreCase = true) }.sortedBy { it.displayOrder }

@Composable
internal fun FamilyTodayPanel(
    student: FamilyStudent,
    state: FamilyUiState,
    today: LocalDate,
    isParent: Boolean,
    onAttendance: () -> Unit,
    onHomework: () -> Unit,
    onTimetable: () -> Unit,
    onFees: () -> Unit,
    onRefresh: () -> Unit,
) {
    val details = state.details
    Card(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp),
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(if (isParent) "Today for " + student.fullName.substringBefore(' ') else "My day",
                style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
            if (state.detailsLoading) LinearProgressIndicator(Modifier.fillMaxWidth())
            if (state.detailsError != null) {
                Text("Unable to update today's details. Check the connection and refresh.",
                    color = MaterialTheme.colorScheme.onSurfaceVariant)
                TextButton(onClick = onRefresh) { Text("Refresh") }
            }
            if (details != null) {
                val due = homeworkDueOn(details.homework, today)
                val periods = classesOn(details.timetable, today)
                val records = details.attendance?.records.orEmpty().filter { it.date.take(10) == today.toString() }
                AgendaRow("Classes today", if (periods.isEmpty()) "No scheduled classes" else "${periods.size} classes · ${periods.first().subjectName} first", onTimetable)
                AgendaRow("Homework due today", if (due.isEmpty()) "No assignments with today's due date" else "${due.size} · ${due.first().title}", onHomework)
                AgendaRow("Today's attendance", if (records.isEmpty()) "No record available yet" else records.map { it.status.lowercase().replaceFirstChar(Char::uppercase) }.distinct().joinToString(" · "), onAttendance)
                run {
                    val next = details.fees.installments.filter { it.outstanding > 0 }.minByOrNull { it.dueDate }
                    AgendaRow("Fees", next?.let { "Next outstanding installment · " + runCatching { LocalDate.parse(it.dueDate.take(10)).format(java.time.format.DateTimeFormatter.ofPattern("dd-MM-yyyy")) }.getOrDefault(it.dueDate.take(10)) } ?: "No outstanding installments", onFees)
                }
            } else if (!state.detailsLoading && state.detailsError == null) {
                Text("Today's details are not available.")
                TextButton(onClick = onRefresh) { Text("Refresh") }
            }
        }
    }
}

@Composable
private fun AgendaRow(title: String, detail: String, onClick: () -> Unit) {
    Surface(onClick = onClick, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(12.dp),
        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = .45f)) {
        Row(Modifier.padding(12.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            Column(Modifier.weight(1f)) {
                Text(title, fontWeight = FontWeight.SemiBold)
                Text(detail, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Text("View", color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.labelLarge)
        }
    }
}

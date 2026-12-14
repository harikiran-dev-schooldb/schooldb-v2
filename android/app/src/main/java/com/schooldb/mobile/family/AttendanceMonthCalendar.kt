package com.schooldb.mobile.family

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

@Composable
private fun attendanceColor(status: AttendanceDayStatus): Color {
    val dark = MaterialTheme.colorScheme.surface.luminance() < .4f
    return when (status) {
        AttendanceDayStatus.PRESENT -> if (dark) Color(0xFF6EE7B7) else Color(0xFF047857)
        AttendanceDayStatus.ABSENT -> if (dark) Color(0xFFFDA4AF) else Color(0xFFBE123C)
        AttendanceDayStatus.LEAVE -> if (dark) Color(0xFFFDE047) else Color(0xFF854D0E)
        AttendanceDayStatus.LATE -> if (dark) Color(0xFFFDBA74) else Color(0xFFC2410C)
        AttendanceDayStatus.UNKNOWN, AttendanceDayStatus.UNRECORDED -> MaterialTheme.colorScheme.onSurfaceVariant
    }
}

@Composable
internal fun AttendanceMonthCalendar(
    month: YearMonth,
    months: List<YearMonth>,
    records: List<FamilyAttendanceRecord>,
    studentId: String,
    onMonthSelect: (YearMonth) -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val weeks = remember(month, records) { attendanceCalendarWeeks(month, records) }
    var selectedDate by rememberSaveable(studentId, month.toString()) { mutableStateOf(records.map { it.date.take(10) }.filter { it.startsWith(month.toString()) }.maxOrNull() ?: month.atDay(1).toString()) }
    val selectedDay = weeks.flatten().filterNotNull().firstOrNull { it.date.toString() == selectedDate }
    val today = LocalDate.now(ZoneId.of("Asia/Kolkata"))
    val monthFormat = DateTimeFormatter.ofPattern("MMMM yyyy", Locale.ENGLISH)
    Card(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp),
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(containerColor = colors.surface),
        border = BorderStroke(1.dp, colors.outlineVariant),
    ) {
        Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Attendance calendar", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            Text("Monthly overview · select a date", style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant)
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.Bottom) {
                IconButton(onClick = { onMonthSelect(month.minusMonths(1)) }, enabled = month.minusMonths(1) in months) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, "Previous month")
                }
                WorkspaceDropdown("Month", month.toString(), months.map { FamilyOption(it.toString(), it.format(monthFormat)) }, { onMonthSelect(YearMonth.parse(it)) }, Modifier.weight(1f))
                IconButton(onClick = { onMonthSelect(month.plusMonths(1)) }, enabled = month.plusMonths(1) in months) {
                    Icon(Icons.AutoMirrored.Filled.ArrowForward, "Next month")
                }
            }
            Row(Modifier.fillMaxWidth().background(colors.surfaceVariant.copy(alpha = .35f), RoundedCornerShape(8.dp)).padding(vertical = 9.dp), horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                listOf("Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat").forEach { label ->
                    Text(label, Modifier.weight(1f), textAlign = TextAlign.Center, color = colors.onSurfaceVariant, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                }
            }
            weeks.forEach { week ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                    week.forEach { day ->
                        if (day == null) Spacer(Modifier.weight(1f).heightIn(min = 56.dp))
                        else {
                            val status = day.primary
                            val color = attendanceColor(status)
                            val recorded = status != AttendanceDayStatus.UNRECORDED
                            val mixed = day.statuses.size > 1
                            val description = day.date.format(DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.ENGLISH)) + ", " +
                                (if (recorded) day.statuses.joinToString { it.label } else status.label) + ", " + day.records.size + " sessions"
                            Surface(
                                modifier = Modifier.weight(1f).heightIn(min = 56.dp)
                                    .clip(RoundedCornerShape(10.dp))
                                    .selectable(selected = selectedDate == day.date.toString(), role = Role.Button, onClick = { selectedDate = day.date.toString() })
                                    .semantics { contentDescription = description },
                                shape = RoundedCornerShape(10.dp),
                                color = if (recorded) color.copy(alpha = .07f) else colors.surface,
                                border = BorderStroke(if (selectedDate == day.date.toString() || day.date == today) 1.5.dp else 1.dp, if (selectedDate == day.date.toString() || day.date == today) colors.primary else if (recorded) color.copy(alpha = .35f) else colors.outlineVariant.copy(alpha = .65f)),
                            ) {
                                Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                                    Box(Modifier.fillMaxWidth().height(2.dp).background(if (recorded) color else Color.Transparent))
                                    Spacer(Modifier.height(4.dp))
                                    Box(Modifier.background(if (day.date == today) colors.primary else Color.Transparent, RoundedCornerShape(50)).padding(horizontal = 5.dp), contentAlignment = Alignment.Center) {
                                        Text(day.date.dayOfMonth.toString(), color = if (day.date == today) colors.onPrimary else colors.onSurface, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                                    }
                                    Box(Modifier.background(if (recorded) color.copy(alpha = .12f) else Color.Transparent, RoundedCornerShape(4.dp)).padding(horizontal = 3.dp, vertical = 1.dp)) {
                                        Text(if (mixed) status.marker + "+" else status.marker, color = color, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                                    }
                                    Spacer(Modifier.height(4.dp))
                                }
                            }
                        }
                    }
                }
            }
            HorizontalDivider(color = colors.outlineVariant)
            listOf(
                listOf(AttendanceDayStatus.PRESENT, AttendanceDayStatus.ABSENT),
                listOf(AttendanceDayStatus.LEAVE, AttendanceDayStatus.LATE),
                listOf(AttendanceDayStatus.UNRECORDED, AttendanceDayStatus.UNKNOWN),
            ).forEach { row ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    row.forEach { status ->
                        val color = attendanceColor(status)
                        Row(Modifier.weight(1f), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                            Box(Modifier.size(11.dp).background(color, RoundedCornerShape(3.dp)))
                            Text(status.label, color = colors.onSurfaceVariant, fontSize = 11.sp)
                        }
                    }
                }
            }
            Text("+ Mixed statuses · — Not recorded. Missing records are not absences.", color = colors.onSurfaceVariant, fontSize = 11.sp, lineHeight = 16.sp)
        }
    }
    selectedDay?.let { day ->
        Card(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 4.dp), shape = MaterialTheme.shapes.large,
            colors = CardDefaults.cardColors(containerColor = colors.surface), border = BorderStroke(1.dp, colors.outlineVariant)) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                Text("SELECTED DAY", style = MaterialTheme.typography.labelSmall, color = colors.onSurfaceVariant)
                Text(day.date.format(DateTimeFormatter.ofPattern("EEEE, d MMMM yyyy", Locale.ENGLISH)), fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                Text("${day.records.size} recorded sessions", style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant)
                if (day.records.isEmpty()) Text("No attendance recorded for this date.", style = MaterialTheme.typography.bodySmall)
                else day.records.forEach { record ->
                    HorizontalDivider(color = colors.outlineVariant)
                    val status = AttendanceCalendarDay(day.date, listOf(record)).primary
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Column(Modifier.weight(1f)) {
                            Text(record.subjectName ?: record.sessionType.replace('_', ' ').lowercase(Locale.ROOT).replaceFirstChar { it.titlecase(Locale.ROOT) }, fontWeight = FontWeight.SemiBold)
                            if (record.subjectName != null) Text(record.sessionType.replace('_', ' '), style = MaterialTheme.typography.bodySmall)
                            record.remarks?.takeIf { it.isNotBlank() }?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
                        }
                        Text(status.label, Modifier.background(attendanceColor(status).copy(alpha = .1f), RoundedCornerShape(6.dp)).padding(6.dp), color = attendanceColor(status), fontWeight = FontWeight.Bold, fontSize = 11.sp)
                    }
                }
            }
        }
    }
}

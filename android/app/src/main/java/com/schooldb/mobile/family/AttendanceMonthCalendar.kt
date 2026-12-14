package com.schooldb.mobile.family

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
        AttendanceDayStatus.ABSENT -> if (dark) Color(0xFFFCA5A5) else Color(0xFFB91C1C)
        AttendanceDayStatus.LEAVE -> if (dark) Color(0xFFFDE047) else Color(0xFF946200)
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
    var selectedDate by rememberSaveable(studentId, month.toString()) { mutableStateOf<String?>(null) }
    val selectedDay = weeks.flatten().filterNotNull().firstOrNull { it.date.toString() == selectedDate }
    val today = LocalDate.now(ZoneId.of("Asia/Kolkata"))
    val monthLabel = month.format(DateTimeFormatter.ofPattern("MMMM yyyy", Locale.ENGLISH))
    Card(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp),
        shape = RoundedCornerShape(22.dp),
        colors = CardDefaults.cardColors(containerColor = colors.surface),
        border = BorderStroke(1.dp, colors.outlineVariant),
    ) {
        Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = { onMonthSelect(month.minusMonths(1)) }, enabled = month.minusMonths(1) in months) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, "Previous month")
                }
                Text(monthLabel, Modifier.weight(1f), textAlign = TextAlign.Center, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                IconButton(onClick = { onMonthSelect(month.plusMonths(1)) }, enabled = month.plusMonths(1) in months) {
                    Icon(Icons.AutoMirrored.Filled.ArrowForward, "Next month")
                }
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                listOf("Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat").forEach { label ->
                    Text(label, Modifier.weight(1f), textAlign = TextAlign.Center, color = colors.onSurfaceVariant, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                }
            }
            weeks.forEach { week ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                    week.forEach { day ->
                        if (day == null) Spacer(Modifier.weight(1f).height(52.dp))
                        else {
                            val status = day.primary
                            val color = attendanceColor(status)
                            val recorded = status != AttendanceDayStatus.UNRECORDED
                            val mixed = day.statuses.size > 1
                            val description = day.date.format(DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.ENGLISH)) + ", " +
                                (if (recorded) day.statuses.joinToString { it.label } else status.label) + ", " + day.records.size + " sessions"
                            Surface(
                                modifier = Modifier.weight(1f).height(52.dp)
                                    .clip(RoundedCornerShape(10.dp))
                                    .clickable { selectedDate = day.date.toString() }
                                    .semantics { contentDescription = description },
                                shape = RoundedCornerShape(10.dp),
                                color = if (recorded) color.copy(alpha = .14f) else colors.surfaceVariant.copy(alpha = .35f),
                                border = if (day.date == today) BorderStroke(1.5.dp, colors.primary) else null,
                            ) {
                                Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                                    Text(day.date.dayOfMonth.toString(), color = if (recorded) color else colors.onSurface, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                                    Text(if (mixed) status.marker + "+" else status.marker, color = color, fontSize = 9.sp, fontWeight = FontWeight.SemiBold)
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
            Text("Tap a date for session details. + means mixed statuses. Unrecorded dates are not counted as absences.", color = colors.onSurfaceVariant, fontSize = 11.sp, lineHeight = 16.sp)
        }
    }
    selectedDay?.let { day ->
        AlertDialog(
            onDismissRequest = { selectedDate = null },
            title = { Text(day.date.format(DateTimeFormatter.ofPattern("EEEE, d MMMM yyyy", Locale.ENGLISH))) },
            text = {
                androidx.compose.foundation.lazy.LazyColumn(
                    Modifier.heightIn(max = 340.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    if (day.records.isEmpty()) item { Text("No attendance recorded for this date.") }
                    else items(day.records.size) { index ->
                        val record = day.records[index]
                        val status = AttendanceCalendarDay(day.date, listOf(record)).primary
                        Column(Modifier.fillMaxWidth()) {
                            Text(record.subjectName ?: record.sessionType.replace('_', ' ').lowercase(Locale.ROOT).replaceFirstChar { it.titlecase(Locale.ROOT) }, fontWeight = FontWeight.SemiBold)
                            if (record.subjectName != null) Text(record.sessionType.replace('_', ' '), style = MaterialTheme.typography.bodySmall)
                            Text(status.label, color = attendanceColor(status), fontWeight = FontWeight.Bold)
                            record.remarks?.takeIf { it.isNotBlank() }?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
                        }
                        HorizontalDivider()
                    }
                }
            },
            confirmButton = { TextButton(onClick = { selectedDate = null }) { Text("Close") } },
        )
    }
}

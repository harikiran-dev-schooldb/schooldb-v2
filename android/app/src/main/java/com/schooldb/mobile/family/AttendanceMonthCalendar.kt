package com.schooldb.mobile.family

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.composables.icons.lucide.Calendar
import com.composables.icons.lucide.Check
import com.composables.icons.lucide.ChevronDown
import com.composables.icons.lucide.ChevronLeft
import com.composables.icons.lucide.ChevronRight
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.X
import com.schooldb.mobile.ui.WorkspaceCard
import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

private val monthFormat = DateTimeFormatter.ofPattern("MMMM yyyy", Locale.ENGLISH)
private val shortMonthFormat = DateTimeFormatter.ofPattern("MMM", Locale.ENGLISH)
private val rangeMonthFormat = DateTimeFormatter.ofPattern("MMM yyyy", Locale.ENGLISH)
private val dayFormat = DateTimeFormatter.ofPattern("EEEE, d MMMM yyyy", Locale.ENGLISH)
private val weekdayLabels = listOf("Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat")

@Composable
private fun attendanceColor(status: AttendanceDayStatus): Color {
    val dark = MaterialTheme.colorScheme.surface.luminance() < .4f
    return when (status) {
        AttendanceDayStatus.PRESENT -> if (dark) Color(0xFF6EE7B7) else Color(0xFF047857)
        AttendanceDayStatus.ABSENT -> if (dark) Color(0xFFFDA4AF) else Color(0xFFBE123C)
        AttendanceDayStatus.LEAVE -> if (dark) Color(0xFFFDE047) else Color(0xFF854D0E)
        AttendanceDayStatus.LATE -> if (dark) Color(0xFFFDBA74) else Color(0xFFC2410C)
        AttendanceDayStatus.UNKNOWN -> MaterialTheme.colorScheme.primary
        AttendanceDayStatus.UNRECORDED -> MaterialTheme.colorScheme.onSurfaceVariant
    }
}

@Composable
internal fun AttendanceMonthCalendar(
    month: YearMonth,
    months: List<YearMonth>,
    records: List<FamilyAttendanceRecord>,
    studentId: String,
    loadingMonth: YearMonth? = null,
    monthError: String? = null,
    modifier: Modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp),
    onRetry: () -> Unit,
    onMonthSelect: (YearMonth) -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val weeks = remember(month, records) { attendanceCalendarWeeks(month, records) }
    val days = remember(weeks) { weeks.flatten().filterNotNull() }
    val recordedDays = remember(days) { days.count { it.records.isNotEmpty() } }
    val today = LocalDate.now(ZoneId.of("Asia/Kolkata"))
    var selectedDate by rememberSaveable(studentId, month) {
        val recentDay = days.lastOrNull { it.records.isNotEmpty() }?.date
        mutableStateOf((recentDay ?: today.takeIf { YearMonth.from(it) == month } ?: month.atDay(1)).toString())
    }
    val selected = days.firstOrNull { it.date.toString() == selectedDate }
    val hasOtherStatus = remember(days) { days.any { AttendanceDayStatus.UNKNOWN in it.statuses } }

    WorkspaceCard(modifier) {
        Column(
            Modifier.fillMaxWidth().padding(14.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Column(Modifier.widthIn(max = 520.dp).fillMaxWidth()) {
                CalendarMonthNavigation(month, months, loadingMonth == null, onMonthSelect)
                Column(
                    Modifier.fillMaxWidth().padding(top = 5.dp).semantics { liveRegion = LiveRegionMode.Polite },
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Text(
                        loadingMonth?.let { "Loading ${it.format(monthFormat)}…" }
                            ?: "$recordedDays recorded ${if (recordedDays == 1) "day" else "days"}",
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.onSurfaceVariant,
                        textAlign = TextAlign.Center,
                    )
                    Box(Modifier.fillMaxWidth().height(3.dp)) {
                        if (loadingMonth != null) LinearProgressIndicator(Modifier.fillMaxWidth())
                    }
                }
                if (monthError != null) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(monthError, Modifier.weight(1f), color = colors.error, style = MaterialTheme.typography.bodySmall)
                        TextButton(onClick = onRetry) { Text("Retry month") }
                    }
                }

                Surface(
                    modifier = Modifier.fillMaxWidth().padding(top = 6.dp),
                    shape = MaterialTheme.shapes.medium,
                    color = colors.surfaceContainerLow,
                ) {
                    Row(Modifier.padding(vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                        weekdayLabels.forEach { label ->
                            Text(label, Modifier.weight(1f), color = colors.onSurfaceVariant,
                                style = MaterialTheme.typography.labelSmall, textAlign = TextAlign.Center)
                        }
                    }
                }
                weeks.forEach { week ->
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                        week.forEach { day ->
                            if (day == null) Spacer(Modifier.weight(1f).height(46.dp))
                            else CalendarDate(
                                day = day,
                                selected = selected?.date == day.date,
                                today = today == day.date,
                                modifier = Modifier.weight(1f),
                                onSelect = { selectedDate = day.date.toString() },
                            )
                        }
                    }
                }
            }

            FlowRow(
                modifier = Modifier.widthIn(max = 520.dp).fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterHorizontally),
                verticalArrangement = Arrangement.spacedBy(5.dp),
            ) {
                AttendanceDayStatus.entries.forEach { status ->
                    if (status != AttendanceDayStatus.UNKNOWN || hasOtherStatus) {
                        AttendanceStatusChip(status)
                    }
                }
            }
            if (selected != null) SelectedAttendanceDay(selected)
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun CalendarMonthNavigation(
    month: YearMonth,
    months: List<YearMonth>,
    enabled: Boolean,
    onMonthSelect: (YearMonth) -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val isLight = colors.surface.luminance() > 0.5f
    var open by remember { mutableStateOf(false) }
    val label = month.format(monthFormat)
    Surface(shape = MaterialTheme.shapes.large, color = colors.primaryContainer.copy(alpha = .5f)) {
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 4.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = { onMonthSelect(month.minusMonths(1)) }, enabled = enabled && month.minusMonths(1) in months) {
                Icon(Lucide.ChevronLeft, "Previous month", modifier = Modifier.size(21.dp))
            }
            Box(Modifier.weight(1f), contentAlignment = Alignment.Center) {
                TextButton(
                    onClick = { open = true },
                    enabled = enabled && months.size > 1,
                    modifier = Modifier.semantics { contentDescription = "Month: $label" },
                    contentPadding = PaddingValues(horizontal = 6.dp, vertical = 6.dp),
                ) {
                    Column(Modifier.weight(1f, fill = false), horizontalAlignment = Alignment.CenterHorizontally) {
                        Text("Attendance calendar", style = MaterialTheme.typography.labelSmall,
                            color = colors.onSurfaceVariant, textAlign = TextAlign.Center)
                        Text(label, Modifier.semantics { heading() }, style = MaterialTheme.typography.titleLarge,
                            color = colors.onSurface, textAlign = TextAlign.Center)
                    }
                    if (months.size > 1) Icon(Lucide.ChevronDown, null, Modifier.padding(start = 4.dp).size(18.dp))
                }
            }
            IconButton(onClick = { onMonthSelect(month.plusMonths(1)) }, enabled = enabled && month.plusMonths(1) in months) {
                Icon(Lucide.ChevronRight, "Next month", modifier = Modifier.size(21.dp))
            }
        }
    }

    if (open && enabled) {
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        val todayMonth = remember { YearMonth.now(ZoneId.of("Asia/Kolkata")) }
        val groupedByYear = remember(months) { months.groupBy { it.year } }
        val rangeSubtitle = remember(months) {
            if (months.size > 1) "${months.first().format(rangeMonthFormat)} – ${months.last().format(rangeMonthFormat)}"
            else label
        }

        ModalBottomSheet(
            onDismissRequest = { open = false },
            sheetState = sheetState,
            shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
            containerColor = colors.surface,
            contentColor = colors.onSurface,
            dragHandle = {
                Box(
                    modifier = Modifier
                        .padding(top = 12.dp, bottom = 4.dp)
                        .size(width = 38.dp, height = 4.dp)
                        .clip(CircleShape)
                        .background(colors.outlineVariant.copy(alpha = 0.7f)),
                )
            },
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .padding(horizontal = 20.dp)
                    .padding(top = 8.dp, bottom = 20.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                // Header
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Surface(
                        modifier = Modifier.size(40.dp),
                        shape = RoundedCornerShape(12.dp),
                        color = colors.primary.copy(alpha = if (isLight) 0.10f else 0.18f),
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(Lucide.Calendar, contentDescription = null, tint = colors.primary, modifier = Modifier.size(20.dp))
                        }
                    }
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            "Select month",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold,
                            color = colors.onSurface,
                        )
                        Text(
                            rangeSubtitle,
                            style = MaterialTheme.typography.bodySmall,
                            color = colors.onSurfaceVariant,
                        )
                    }
                    Surface(
                        modifier = Modifier
                            .size(34.dp)
                            .clip(CircleShape)
                            .clickable(role = Role.Button) { open = false },
                        shape = CircleShape,
                        color = colors.surfaceContainerHigh,
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(Lucide.X, contentDescription = "Close", tint = colors.onSurfaceVariant, modifier = Modifier.size(16.dp))
                        }
                    }
                }

                // Grouped 3-column month grid
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 360.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(16.dp),
                ) {
                    groupedByYear.forEach { (year, yearMonths) ->
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(
                                year.toString(),
                                style = MaterialTheme.typography.labelLarge,
                                fontWeight = FontWeight.Bold,
                                color = colors.onSurfaceVariant,
                            )
                            yearMonths.chunked(3).forEach { rowMonths ->
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    rowMonths.forEach { option ->
                                        val isSelected = option == month
                                        val isTodayMonth = option == todayMonth
                                        Surface(
                                            modifier = Modifier
                                                .weight(1f)
                                                .height(50.dp)
                                                .clip(RoundedCornerShape(14.dp))
                                                .selectable(
                                                    selected = isSelected,
                                                    role = Role.Button,
                                                    onClick = {
                                                        open = false
                                                        if (!isSelected) onMonthSelect(option)
                                                    },
                                                )
                                                .semantics {
                                                    selected = isSelected
                                                    contentDescription = option.format(monthFormat)
                                                },
                                            shape = RoundedCornerShape(14.dp),
                                            color = when {
                                                isSelected -> colors.primary
                                                isTodayMonth -> colors.primary.copy(alpha = if (isLight) 0.08f else 0.16f)
                                                else -> colors.surfaceContainerLow
                                            },
                                            border = when {
                                                isSelected -> null
                                                isTodayMonth -> BorderStroke(1.25.dp, colors.primary.copy(alpha = 0.45f))
                                                else -> BorderStroke(1.dp, colors.outlineVariant.copy(alpha = 0.45f))
                                            },
                                        ) {
                                            Row(
                                                modifier = Modifier.fillMaxSize().padding(horizontal = 8.dp),
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(5.dp, Alignment.CenterHorizontally),
                                            ) {
                                                if (isSelected) {
                                                    Icon(
                                                        Lucide.Check,
                                                        contentDescription = null,
                                                        tint = colors.onPrimary,
                                                        modifier = Modifier.size(15.dp),
                                                    )
                                                }
                                                Text(
                                                    option.format(shortMonthFormat),
                                                    style = MaterialTheme.typography.labelLarge,
                                                    fontWeight = if (isSelected || isTodayMonth) FontWeight.Bold else FontWeight.Medium,
                                                    color = when {
                                                        isSelected -> colors.onPrimary
                                                        isTodayMonth -> colors.primary
                                                        else -> colors.onSurface
                                                    },
                                                )
                                            }
                                        }
                                    }
                                    repeat(3 - rowMonths.size) {
                                        Spacer(Modifier.weight(1f))
                                    }
                                }
                            }
                        }
                    }
                }

                // Quick jump to current month if available and not selected
                if (todayMonth in months && todayMonth != month) {
                    OutlinedButton(
                        onClick = {
                            open = false
                            onMonthSelect(todayMonth)
                        },
                        modifier = Modifier.fillMaxWidth().height(46.dp),
                        shape = RoundedCornerShape(14.dp),
                        border = BorderStroke(1.dp, colors.primary.copy(alpha = 0.4f)),
                    ) {
                        Text(
                            "Jump to ${todayMonth.format(monthFormat)}",
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.SemiBold,
                            color = colors.primary,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun CalendarDate(
    day: AttendanceCalendarDay,
    selected: Boolean,
    today: Boolean,
    modifier: Modifier = Modifier,
    onSelect: () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val status = day.primary
    val accent = attendanceColor(status)
    val statuses = day.statuses.ifEmpty { listOf(status) }.joinToString { it.label }
    Box(
        modifier.height(46.dp).clip(MaterialTheme.shapes.medium)
            .selectable(selected = selected, role = Role.Button, onClick = onSelect)
            .semantics { contentDescription = "${day.date.format(dayFormat)}, $statuses" },
        contentAlignment = Alignment.Center,
    ) {
        Surface(
            modifier = Modifier.widthIn(max = 37.dp).aspectRatio(1f),
            shape = CircleShape,
            color = if (status == AttendanceDayStatus.UNRECORDED) colors.surface else accent.copy(alpha = .14f),
            border = when {
                selected -> BorderStroke(1.5.dp, colors.primary)
                today -> BorderStroke(1.dp, colors.outline)
                else -> null
            },
        ) {
            Box(contentAlignment = Alignment.Center) {
                Text(day.date.dayOfMonth.toString(), color = accent,
                    style = MaterialTheme.typography.labelLarge.copy(fontFeatureSettings = "tnum"))
            }
        }
    }
}

@Composable
private fun AttendanceStatusChip(status: AttendanceDayStatus) {
    val accent = attendanceColor(status)
    Surface(shape = CircleShape, color = accent.copy(alpha = .09f)) {
        Row(
            Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            Box(Modifier.size(7.dp).background(accent, CircleShape))
            Text(status.label, color = accent, style = MaterialTheme.typography.labelSmall)
        }
    }
}

@Composable
private fun SelectedAttendanceDay(day: AttendanceCalendarDay) {
    val colors = MaterialTheme.colorScheme
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        color = colors.surfaceContainerLow,
        border = BorderStroke(1.dp, colors.outlineVariant),
    ) {
        Column(Modifier.padding(13.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            val count = day.records.size
            Text(day.date.format(dayFormat), Modifier.semantics { heading() },
                style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
            Text(
                if (count == 0) "No attendance recorded for this date."
                else "$count recorded ${if (count == 1) "session" else "sessions"}",
                color = colors.onSurfaceVariant,
                style = MaterialTheme.typography.bodySmall,
            )
            day.records.forEach { record ->
                HorizontalDivider(color = colors.outlineVariant)
                val status = AttendanceCalendarDay(day.date, listOf(record)).primary
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Column(Modifier.weight(1f)) {
                        val session = record.sessionType.replace('_', ' ').lowercase(Locale.ROOT)
                            .replaceFirstChar { it.titlecase(Locale.ROOT) }
                        Text(record.subjectName ?: session, style = MaterialTheme.typography.titleSmall)
                        if (record.subjectName != null) Text(session, style = MaterialTheme.typography.bodySmall)
                        record.remarks?.takeIf(String::isNotBlank)?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
                    }
                    AttendanceStatusChip(status)
                }
            }
        }
    }
}

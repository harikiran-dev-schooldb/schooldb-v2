package com.schooldb.mobile.admin

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.composables.icons.lucide.Calendar
import com.composables.icons.lucide.ChevronLeft
import com.composables.icons.lucide.ChevronRight
import com.composables.icons.lucide.Lucide
import com.schooldb.mobile.ui.theme.semanticColors
import java.time.LocalDate
import java.time.YearMonth
import java.time.format.DateTimeFormatter
import java.time.format.TextStyle
import java.util.Locale

@Composable
internal fun AttendanceDateRangeBar(
    fromDate: String,
    toDate: String,
    todayIso: String,
    onPickFrom: () -> Unit,
    onPickTo: () -> Unit,
    onResetToday: () -> Unit,
) {
    val formatter = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH)
    fun display(iso: String): String = runCatching { LocalDate.parse(iso).format(formatter) }.getOrDefault(iso)
    AdminCard(Modifier.fillMaxWidth()) {
        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    "Date range",
                    style = MaterialTheme.typography.labelLarge,
                    fontWeight = FontWeight.SemiBold,
                    color = MaterialTheme.colorScheme.onSurface,
                )
                if (fromDate != todayIso || toDate != todayIso) {
                    TextButton(
                        onClick = onResetToday,
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp),
                    ) {
                        Text("Reset to Today", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    }
                }
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                AttendanceDateField(
                    label = "From",
                    value = display(fromDate),
                    onClick = onPickFrom,
                    modifier = Modifier.weight(1f),
                )
                AttendanceDateField(
                    label = "To",
                    value = display(toDate),
                    onClick = onPickTo,
                    modifier = Modifier.weight(1f),
                )
            }
        }
    }
}

@Composable
private fun AttendanceDateField(
    label: String,
    value: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Surface(
        onClick = onClick,
        modifier = modifier,
        shape = RoundedCornerShape(14.dp),
        color = MaterialTheme.colorScheme.surfaceContainerLow,
        border = BorderStroke(1.dp, AdminWebBorder),
    ) {
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(Lucide.Calendar, contentDescription = null, modifier = Modifier.size(16.dp), tint = AdminWebIndigo)
            Column(Modifier.weight(1f)) {
                Text(
                    label,
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = FontWeight.Medium,
                    color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.72f),
                )
                Text(
                    value,
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Composable
internal fun AdminAttendanceCalendarCard(
    calendar: AdminAttendanceCalendar?,
    monthIso: String,
    fromDate: String,
    toDate: String,
    todayIso: String,
    onPreviousMonth: () -> Unit,
    onNextMonth: () -> Unit,
    onSelectDate: (String) -> Unit,
) {
    val semantics = MaterialTheme.semanticColors
    val colors = MaterialTheme.colorScheme
    val yearMonth = runCatching { YearMonth.parse(monthIso) }.getOrElse { YearMonth.now() }
    val monthTitle = "${yearMonth.month.getDisplayName(TextStyle.FULL, Locale.ENGLISH)} ${yearMonth.year}"
    val daysByDate = calendar?.days?.associateBy { it.date }.orEmpty()
    val firstDay = yearMonth.atDay(1)
    val leadingBlanks = firstDay.dayOfWeek.value % 7 // Sun = 0 .. Sat = 6
    val totalDays = yearMonth.lengthOfMonth()
    val totalCells = ((leadingBlanks + totalDays + 6) / 7) * 7
    val selectedSingle = fromDate == toDate
    val selectedDayInfo = if (selectedSingle) daysByDate[fromDate] else null
    val effectiveToday = calendar?.today?.takeIf { it.isNotBlank() } ?: todayIso

    AdminCard(Modifier.fillMaxWidth()) {
        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(Modifier.weight(1f)) {
                    Text(
                        monthTitle,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        "Tap a day to check marked, unmarked or holiday status",
                        style = MaterialTheme.typography.bodySmall,
                        color = AdminWebSlate,
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    IconButton(onClick = onPreviousMonth, modifier = Modifier.size(34.dp)) {
                        Icon(Lucide.ChevronLeft, contentDescription = "Previous month", modifier = Modifier.size(18.dp))
                    }
                    IconButton(onClick = onNextMonth, modifier = Modifier.size(34.dp)) {
                        Icon(Lucide.ChevronRight, contentDescription = "Next month", modifier = Modifier.size(18.dp))
                    }
                }
            }

            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                listOf("Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat").forEachIndexed { idx, label ->
                    Text(
                        label,
                        modifier = Modifier.weight(1f),
                        textAlign = TextAlign.Center,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.SemiBold,
                        color = if (idx == 0) semantics.danger.accent else AdminWebSlate,
                    )
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                for (rowStart in 0 until totalCells step 7) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        for (offset in 0 until 7) {
                            val cellIndex = rowStart + offset
                            val dayNumber = cellIndex - leadingBlanks + 1
                            if (dayNumber < 1 || dayNumber > totalDays) {
                                Spacer(Modifier.weight(1f).height(42.dp))
                            } else {
                                val dateIso = yearMonth.atDay(dayNumber).toString()
                                val info = daysByDate[dateIso]
                                val status = info?.status ?: if (offset == 0) "WEEKEND" else if (dateIso > effectiveToday) "UPCOMING" else ""
                                val inRange = dateIso >= fromDate && dateIso <= toDate
                                val isEndpoint = dateIso == fromDate || dateIso == toDate
                                val isToday = dateIso == effectiveToday
                                val (bgColor, textColor, dotColor) = when (status) {
                                    "MARKED" -> Triple(semantics.success.container, semantics.success.onContainer, semantics.success.accent)
                                    "PARTIAL" -> Triple(semantics.warning.container, semantics.warning.onContainer, semantics.warning.accent)
                                    "UNMARKED" -> Triple(semantics.danger.container, semantics.danger.onContainer, semantics.danger.accent)
                                    "HOLIDAY" -> Triple(semantics.info.container, semantics.info.onContainer, semantics.info.accent)
                                    "WEEKEND" -> Triple(colors.surfaceContainerLow, colors.onSurfaceVariant.copy(alpha = 0.65f), Color.Transparent)
                                    else -> Triple(colors.surfaceContainerLow, colors.onSurfaceVariant, Color.Transparent)
                                }
                                Surface(
                                    onClick = { onSelectDate(dateIso) },
                                    modifier = Modifier.weight(1f).height(42.dp),
                                    shape = RoundedCornerShape(10.dp),
                                    color = if (isEndpoint) AdminWebIndigo.copy(alpha = 0.14f) else if (inRange) AdminWebIndigo.copy(alpha = 0.08f) else bgColor,
                                    border = when {
                                        isEndpoint -> BorderStroke(1.5.dp, AdminWebIndigo)
                                        isToday -> BorderStroke(1.dp, AdminWebIndigo.copy(alpha = 0.45f))
                                        else -> BorderStroke(0.5.dp, AdminWebBorder.copy(alpha = 0.55f))
                                    },
                                ) {
                                    Column(
                                        Modifier.fillMaxSize(),
                                        verticalArrangement = Arrangement.Center,
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                    ) {
                                        Text(
                                            dayNumber.toString(),
                                            style = MaterialTheme.typography.labelMedium.copy(fontFeatureSettings = "tnum"),
                                            fontWeight = if (isEndpoint || isToday) FontWeight.Bold else FontWeight.Medium,
                                            color = if (isEndpoint) AdminWebIndigo else textColor,
                                        )
                                        if (dotColor != Color.Transparent) {
                                            Box(
                                                Modifier.padding(top = 2.dp).size(5.dp).clip(CircleShape).background(dotColor),
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            Row(
                Modifier.fillMaxWidth().padding(top = 2.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                CalendarLegendDot("Marked", semantics.success.accent)
                CalendarLegendDot("Partial", semantics.warning.accent)
                CalendarLegendDot("Unmarked", semantics.danger.accent)
                CalendarLegendDot("Holiday", semantics.info.accent)
            }

            val summaryText = if (!selectedSingle) {
                "Showing attendance from ${shortDate(fromDate)} to ${shortDate(toDate)}"
            } else if (selectedDayInfo != null) {
                val totalSec = calendar?.totalSections ?: 0
                when (selectedDayInfo.status) {
                    "HOLIDAY" -> "${shortDate(fromDate)} · Holiday${selectedDayInfo.holidayTitle?.let { " — $it" } ?: ""}"
                    "MARKED" -> "${shortDate(fromDate)} · Attendance marked (${selectedDayInfo.markedSections}/${totalSec.coerceAtLeast(selectedDayInfo.markedSections)} sections)"
                    "PARTIAL" -> "${shortDate(fromDate)} · Partially marked (${selectedDayInfo.markedSections}/$totalSec sections)"
                    "UNMARKED" -> "${shortDate(fromDate)} · Not marked yet"
                    "WEEKEND" -> "${shortDate(fromDate)} · Sunday (Weekly off)"
                    "UPCOMING" -> "${shortDate(fromDate)} · Upcoming date"
                    else -> shortDate(fromDate)
                }
            } else {
                "Selected: ${shortDate(fromDate)}"
            }
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
                color = colors.surfaceContainerLow,
                border = BorderStroke(1.dp, AdminWebBorder),
            ) {
                AnimatedContent(
                    targetState = summaryText,
                    transitionSpec = { fadeIn() togetherWith fadeOut() },
                    label = "attendance_day_summary",
                ) { text ->
                    Text(
                        text,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
                        style = MaterialTheme.typography.bodySmall,
                        fontWeight = FontWeight.Medium,
                        color = colors.onSurface,
                    )
                }
            }
        }
    }
}

@Composable
internal fun AdminSchoolCalendarCard(
    calendar: AdminAttendanceCalendar?,
    monthIso: String,
    selectedDate: String?,
    todayIso: String,
    onPreviousMonth: () -> Unit,
    onNextMonth: () -> Unit,
    onSelectDate: (String) -> Unit,
    onClearSelection: () -> Unit,
) {
    val semantics = MaterialTheme.semanticColors
    val colors = MaterialTheme.colorScheme
    val yearMonth = runCatching { YearMonth.parse(monthIso) }.getOrElse { YearMonth.now() }
    val monthTitle = "${yearMonth.month.getDisplayName(TextStyle.FULL, Locale.ENGLISH)} ${yearMonth.year}"
    val daysByDate = calendar?.days?.associateBy { it.date }.orEmpty()
    val firstDay = yearMonth.atDay(1)
    val leadingBlanks = firstDay.dayOfWeek.value % 7 // Sun = 0 .. Sat = 6
    val totalDays = yearMonth.lengthOfMonth()
    val totalCells = ((leadingBlanks + totalDays + 6) / 7) * 7
    val effectiveToday = calendar?.today?.takeIf { it.isNotBlank() } ?: todayIso
    val activeDate = selectedDate ?: effectiveToday
    val selectedDayInfo = daysByDate[activeDate]

    AdminCard(Modifier.fillMaxWidth()) {
        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(Modifier.weight(1f)) {
                    Text(
                        monthTitle,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        "Tap a day to view holidays, exams or events",
                        style = MaterialTheme.typography.bodySmall,
                        color = AdminWebSlate,
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    IconButton(onClick = onPreviousMonth, modifier = Modifier.size(34.dp)) {
                        Icon(Lucide.ChevronLeft, contentDescription = "Previous month", modifier = Modifier.size(18.dp))
                    }
                    IconButton(onClick = onNextMonth, modifier = Modifier.size(34.dp)) {
                        Icon(Lucide.ChevronRight, contentDescription = "Next month", modifier = Modifier.size(18.dp))
                    }
                }
            }

            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                listOf("Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat").forEachIndexed { idx, label ->
                    Text(
                        label,
                        modifier = Modifier.weight(1f),
                        textAlign = TextAlign.Center,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.SemiBold,
                        color = if (idx == 0) semantics.danger.accent else AdminWebSlate,
                    )
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                for (rowStart in 0 until totalCells step 7) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        for (offset in 0 until 7) {
                            val cellIndex = rowStart + offset
                            val dayNumber = cellIndex - leadingBlanks + 1
                            if (dayNumber < 1 || dayNumber > totalDays) {
                                Spacer(Modifier.weight(1f).height(42.dp))
                            } else {
                                val dateIso = yearMonth.atDay(dayNumber).toString()
                                val info = daysByDate[dateIso]
                                val status = info?.status ?: if (offset == 0) "WEEKEND" else ""
                                val isSelected = selectedDate == dateIso
                                val isToday = dateIso == effectiveToday
                                val (bgColor, textColor, dotColor) = when (status) {
                                    "HOLIDAY" -> Triple(semantics.info.container, semantics.info.onContainer, semantics.info.accent)
                                    "EXAM" -> Triple(semantics.warning.container, semantics.warning.onContainer, semantics.warning.accent)
                                    "EVENT" -> Triple(semantics.success.container, semantics.success.onContainer, semantics.success.accent)
                                    "WEEKEND" -> Triple(colors.surfaceContainerLow, colors.onSurfaceVariant.copy(alpha = 0.65f), Color.Transparent)
                                    else -> Triple(colors.surfaceContainerLow, colors.onSurfaceVariant, Color.Transparent)
                                }
                                Surface(
                                    onClick = { onSelectDate(dateIso) },
                                    modifier = Modifier.weight(1f).height(42.dp),
                                    shape = RoundedCornerShape(10.dp),
                                    color = if (isSelected) AdminWebIndigo.copy(alpha = 0.14f) else bgColor,
                                    border = when {
                                        isSelected -> BorderStroke(1.5.dp, AdminWebIndigo)
                                        isToday -> BorderStroke(1.dp, AdminWebIndigo.copy(alpha = 0.5f))
                                        else -> BorderStroke(0.5.dp, AdminWebBorder.copy(alpha = 0.55f))
                                    },
                                ) {
                                    Column(
                                        Modifier.fillMaxSize(),
                                        verticalArrangement = Arrangement.Center,
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                    ) {
                                        Text(
                                            dayNumber.toString(),
                                            style = MaterialTheme.typography.labelMedium.copy(fontFeatureSettings = "tnum"),
                                            fontWeight = if (isSelected || isToday) FontWeight.Bold else FontWeight.Medium,
                                            color = if (isSelected) AdminWebIndigo else textColor,
                                        )
                                        if (dotColor != Color.Transparent) {
                                            Box(
                                                Modifier.padding(top = 2.dp).size(5.dp).clip(CircleShape).background(dotColor),
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            Row(
                Modifier.fillMaxWidth().padding(top = 2.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                CalendarLegendDot("Holiday", semantics.info.accent)
                CalendarLegendDot("Event", semantics.success.accent)
                CalendarLegendDot("Exam", semantics.warning.accent)
                CalendarLegendDot("Sunday", colors.onSurfaceVariant.copy(alpha = 0.65f))
            }

            val summaryText = when {
                selectedDayInfo?.status == "HOLIDAY" ->
                    "${shortDate(activeDate)} · Holiday${selectedDayInfo.holidayTitle?.let { " — $it" } ?: ""}"
                selectedDayInfo?.status == "EXAM" ->
                    "${shortDate(activeDate)} · Exam${selectedDayInfo.eventTitle?.let { " — $it" } ?: ""}"
                selectedDayInfo?.status == "EVENT" ->
                    "${shortDate(activeDate)} · ${selectedDayInfo.eventTitle ?: "School event"}"
                selectedDayInfo?.status == "WEEKEND" ->
                    "${shortDate(activeDate)} · Sunday (Weekly off)"
                selectedDate != null ->
                    "${shortDate(activeDate)} · No school events scheduled"
                else ->
                    "Today · ${shortDate(effectiveToday)}"
            }
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
                color = colors.surfaceContainerLow,
                border = BorderStroke(1.dp, AdminWebBorder),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 9.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    AnimatedContent(
                        targetState = summaryText,
                        transitionSpec = { fadeIn() togetherWith fadeOut() },
                        modifier = Modifier.weight(1f),
                        label = "school_calendar_summary",
                    ) { text ->
                        Text(
                            text,
                            style = MaterialTheme.typography.bodySmall,
                            fontWeight = FontWeight.Medium,
                            color = colors.onSurface,
                        )
                    }
                    if (selectedDate != null) {
                        Text(
                            "Clear",
                            modifier = Modifier.clickable(onClick = onClearSelection),
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            color = AdminWebIndigo,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun CalendarLegendDot(label: String, color: Color) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
        Box(Modifier.size(7.dp).clip(CircleShape).background(color))
        Text(label, style = MaterialTheme.typography.labelSmall, color = AdminWebSlate)
    }
}

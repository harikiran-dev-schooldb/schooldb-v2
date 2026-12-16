package com.schooldb.mobile.family

import com.schooldb.mobile.ui.WorkspacePanel
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import java.time.LocalDate

internal fun homeworkDueOn(items: List<FamilyHomeworkDetails>, day: LocalDate): List<FamilyHomeworkDetails> =
    items.filter { it.dueDate?.take(10) == day.toString() }

internal fun classesOn(items: List<FamilyTimetableEntry>, day: LocalDate): List<FamilyTimetableEntry> =
    items.filter { it.day.equals(day.dayOfWeek.name, ignoreCase = true) }.sortedBy { it.displayOrder }

internal enum class FamilyTimelineDestination { TIMETABLE, ATTENDANCE, HOMEWORK, NOTICES, FEES, RESULTS, TRANSPORT, CALENDAR }

internal data class FamilyTimelineItem(
    val eyebrow: String,
    val title: String,
    val detail: String,
    val destination: FamilyTimelineDestination,
    val urgent: Boolean = false,
)

internal fun familyTimeline(
    details: FamilyStudentDetails,
    notifications: List<FamilyNotification>,
    today: LocalDate,
    isParent: Boolean,
): List<FamilyTimelineItem> = buildList {
    val periods = classesOn(details.timetable, today)
    periods.firstOrNull()?.let {
        add(FamilyTimelineItem(it.startTime, it.subjectName, "${it.periodName} · ${it.teacherName}", FamilyTimelineDestination.TIMETABLE))
    }
    val records = details.attendance?.records.orEmpty().filter { it.date.take(10) == today.toString() }
    add(FamilyTimelineItem("TODAY", "Attendance", if (records.isEmpty()) "Awaiting today's attendance" else records.map { it.status.lowercase().replaceFirstChar(Char::uppercase) }.distinct().joinToString(" · "), FamilyTimelineDestination.ATTENDANCE))
    val due = homeworkDueOn(details.homework, today)
    add(FamilyTimelineItem("DUE TODAY", "Homework", if (due.isEmpty()) "Nothing due today" else "${due.size} assignment${if (due.size == 1) "" else "s"} · ${due.first().title}", FamilyTimelineDestination.HOMEWORK, due.isNotEmpty()))
    notifications.firstOrNull { !it.read }?.let {
        add(FamilyTimelineItem("NOTICE", it.title, it.body, FamilyTimelineDestination.NOTICES, it.priority == "URGENT" || it.priority == "HIGH"))
    }
    if (isParent) {
        val next = details.fees.installments.filter { it.outstanding > 0 }.minByOrNull { it.dueDate }
        next?.let {
            val overdue = it.dueDate.take(10) < today.toString()
            add(FamilyTimelineItem(if (overdue) "OVERDUE" else "FEE", it.name, "₹${it.outstanding.toLong()} outstanding · due ${it.dueDate.take(10)}", FamilyTimelineDestination.FEES, overdue))
        }
    }
    details.results.flatMap { it.subjects }.filter { it.examDate.take(10) >= today.toString() }
        .minByOrNull { it.examDate }?.let {
            add(FamilyTimelineItem("UPCOMING EXAM", it.subjectName, it.examDate.take(10), FamilyTimelineDestination.RESULTS))
        }
    details.transport?.let {
        val time = if (it.pickupEnabled) it.stop.pickupTime else it.stop.dropTime
        add(FamilyTimelineItem(time ?: "TRANSPORT", it.routeName, "${it.stop.name}${it.vehicle?.registrationNo?.let { no -> " · $no" }.orEmpty()}", FamilyTimelineDestination.TRANSPORT))
    }
    details.calendarEvents.filter { it.endDate.take(10) >= today.toString() }.minByOrNull { it.startDate }?.let {
        add(FamilyTimelineItem("EVENT", it.title, it.startDate.take(10), FamilyTimelineDestination.CALENDAR))
    }
}

@Composable
internal fun FamilyTodayPanel(
    student: FamilyStudent,
    state: FamilyUiState,
    today: LocalDate,
    isParent: Boolean,
    onOpen: (FamilyTimelineDestination) -> Unit,
    onRefresh: () -> Unit,
) {
    WorkspacePanel(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp),
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Column(Modifier.padding(17.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(if (isParent) "Today for ${student.fullName.substringBefore(' ')}" else "My school day", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                    Text("One timeline for classes, work and school updates", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                Surface(shape = CircleShape, color = MaterialTheme.colorScheme.primaryContainer) {
                    Text("TODAY", Modifier.padding(horizontal = 10.dp, vertical = 6.dp), color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                }
            }
            if (state.detailsLoading) LinearProgressIndicator(Modifier.fillMaxWidth())
            state.detailsError?.let {
                Text("Unable to update today's timeline.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                TextButton(onClick = onRefresh) { Text("Refresh") }
            }
            state.details?.let { details ->
                val items = familyTimeline(details, state.notifications, today, isParent).take(8)
                if (items.isEmpty()) Text("Nothing scheduled yet.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                items.forEachIndexed { index, item -> TimelineRow(item, index == items.lastIndex) { onOpen(item.destination) } }
                details.agenda?.let { agenda ->
                    val localSchoolDay = LocalDate.now(java.time.ZoneId.of("Asia/Kolkata")).toString()
                    HorizontalDivider()
                    Text("Next 7 days",style=MaterialTheme.typography.titleMedium,fontWeight=FontWeight.SemiBold)
                    Text("${agenda.asOf} – ${agenda.through} IST · Published schedule, not completion status",style=MaterialTheme.typography.bodySmall)
                    if(agenda.asOf!=localSchoolDay) {
                        Text("Agenda date has changed. Refresh for the current week.",style=MaterialTheme.typography.bodySmall)
                        TextButton(onClick=onRefresh) { Text("Refresh agenda") }
                    } else {
                        agenda.dueToday?.let { Text("$it dated today",style=MaterialTheme.typography.bodySmall,fontWeight=FontWeight.SemiBold) }
                        if(isParent && (agenda.overdueFees ?: 0)>0) TextButton(onClick={onOpen(FamilyTimelineDestination.FEES)}) { Text("${agenda.overdueFees} overdue fee installments · Review fees") }
                        val visible=agenda.items.filter { isParent || it.kind!="FEE" }
                        if(visible.isEmpty()) Text("No dated items in this window.",style=MaterialTheme.typography.bodySmall)
                        visible.take(6).forEachIndexed { index, entry ->
                            val destination=when(entry.kind) {
                                "HOMEWORK" -> FamilyTimelineDestination.HOMEWORK
                                "FEE" -> FamilyTimelineDestination.FEES
                                else -> FamilyTimelineDestination.CALENDAR
                            }
                            TimelineRow(FamilyTimelineItem(entry.date,entry.title,entry.kind,destination),index==minOf(visible.size,6)-1) { onOpen(destination) }
                        }
                        if(agenda.total>6) TextButton(onClick={onOpen(FamilyTimelineDestination.CALENDAR)}) { Text("View full calendar") }
                    }
                }
            }
        }
    }
}

@Composable
private fun TimelineRow(item: FamilyTimelineItem, last: Boolean, onClick: () -> Unit) {
    Surface(onClick = onClick, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp), color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = .42f)) {
        Row(Modifier.padding(12.dp), verticalAlignment = Alignment.Top) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Box(Modifier.size(10.dp).background(if (item.urgent) Color(0xFFDC2626) else MaterialTheme.colorScheme.primary, CircleShape))
                if (!last) Box(Modifier.padding(top = 3.dp).width(2.dp).height(38.dp).background(MaterialTheme.colorScheme.outlineVariant))
            }
            Column(Modifier.weight(1f).padding(start = 11.dp)) {
                Text(item.eyebrow, color = if (item.urgent) Color(0xFFDC2626) else MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                Text(item.title, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(item.detail, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2, overflow = TextOverflow.Ellipsis)
            }
            Text("View", color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.labelMedium)
        }
    }
}

package com.schooldb.mobile.admin

import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.composables.icons.lucide.BookOpen
import com.composables.icons.lucide.CalendarDays
import com.composables.icons.lucide.Clock3
import com.composables.icons.lucide.GraduationCap
import com.composables.icons.lucide.LayoutGrid
import com.composables.icons.lucide.List
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.RefreshCw
import com.composables.icons.lucide.Users
import com.schooldb.mobile.network.ApiException
import com.schooldb.mobile.network.AuthenticatedApiClient
import com.schooldb.mobile.ui.WorkspaceFilterChip
import com.schooldb.mobile.ui.WorkspaceOptionPicker
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.IOException

private data class TimetableYearOption(val id: String, val name: String, val active: Boolean)
private data class TimetableSectionOption(val id: String, val name: String)
private data class TimetableClassOption(val id: String, val name: String, val sections: List<TimetableSectionOption>)
private data class TimetableTeacherOption(val id: String, val fullName: String)
private data class TimetablePeriod(
    val id: String,
    val name: String,
    val displayOrder: Int,
    val startTime: String,
    val endTime: String,
)
private data class TimetableEntry(
    val id: String,
    val day: String,
    val periodId: String,
    val periodName: String,
    val periodOrder: Int,
    val startTime: String,
    val endTime: String,
    val subjectId: String,
    val subjectName: String,
    val teacherId: String,
    val teacherName: String,
    val classId: String,
    val className: String,
    val sectionId: String,
    val sectionName: String,
)

private val TIMETABLE_DAYS = listOf(
    "MONDAY" to "Mon",
    "TUESDAY" to "Tue",
    "WEDNESDAY" to "Wed",
    "THURSDAY" to "Thu",
    "FRIDAY" to "Fri",
    "SATURDAY" to "Sat",
)

private fun fullDayName(day: String): String = when (day.uppercase()) {
    "MONDAY" -> "Monday"
    "TUESDAY" -> "Tuesday"
    "WEDNESDAY" -> "Wednesday"
    "THURSDAY" -> "Thursday"
    "FRIDAY" -> "Friday"
    "SATURDAY" -> "Saturday"
    else -> day
}

@Composable
internal fun AdminTimetableScreen(onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val api = remember { AuthenticatedApiClient() }
    val haptic = LocalHapticFeedback.current

    var mode by rememberSaveable { mutableStateOf("class") }
    var layoutStyle by rememberSaveable { mutableStateOf("grid") }
    var academicYearId by rememberSaveable { mutableStateOf("") }
    var classId by rememberSaveable { mutableStateOf("") }
    var sectionId by rememberSaveable { mutableStateOf("") }
    var teacherId by rememberSaveable { mutableStateOf("") }
    var selectedDay by rememberSaveable { mutableStateOf("") }
    var focusedDay by rememberSaveable { mutableStateOf("") }
    var todayKey by rememberSaveable { mutableStateOf("MONDAY") }
    var refreshKey by remember { mutableIntStateOf(0) }

    var years by remember { mutableStateOf<List<TimetableYearOption>>(emptyList()) }
    var classes by remember { mutableStateOf<List<TimetableClassOption>>(emptyList()) }
    var teachers by remember { mutableStateOf<List<TimetableTeacherOption>>(emptyList()) }
    var periods by remember { mutableStateOf<List<TimetablePeriod>>(emptyList()) }
    var entries by remember { mutableStateOf<List<TimetableEntry>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(mode, academicYearId, classId, sectionId, teacherId, selectedDay, refreshKey) {
        loading = true
        error = null
        try {
            val query = buildList {
                add("mode=${Uri.encode(mode)}")
                if (academicYearId.isNotBlank()) add("academicYearId=${Uri.encode(academicYearId)}")
                if (mode == "class") {
                    if (classId.isNotBlank()) add("classId=${Uri.encode(classId)}")
                    if (sectionId.isNotBlank()) add("sectionId=${Uri.encode(sectionId)}")
                } else if (mode == "teacher") {
                    if (teacherId.isNotBlank()) add("teacherId=${Uri.encode(teacherId)}")
                } else if (mode == "daily") {
                    if (selectedDay.isNotBlank()) add("day=${Uri.encode(selectedDay)}")
                }
            }.joinToString("&")

            val data = withContext(Dispatchers.IO) {
                api.get(
                    "api/v1/mobile/admin/timetable?$query",
                    cacheTtlMillis = 60_000L,
                    forceRefresh = refreshKey > 0,
                )
            }

            todayKey = data.optString("today", "MONDAY").ifBlank { "MONDAY" }
            val selected = data.optJSONObject("selected")
            if (selected != null) {
                val resolvedYear = selected.optString("academicYearId")
                val resolvedClass = selected.optString("classId")
                val resolvedSection = selected.optString("sectionId")
                val resolvedTeacher = selected.optString("teacherId")
                val resolvedDay = selected.optString("day")
                if (academicYearId.isBlank() && resolvedYear.isNotBlank()) academicYearId = resolvedYear
                if (classId.isBlank() && resolvedClass.isNotBlank()) classId = resolvedClass
                if (sectionId.isBlank() && resolvedSection.isNotBlank()) sectionId = resolvedSection
                if (teacherId.isBlank() && resolvedTeacher.isNotBlank()) teacherId = resolvedTeacher
                if (selectedDay.isBlank() && resolvedDay.isNotBlank()) selectedDay = resolvedDay
                if (focusedDay.isBlank()) focusedDay = todayKey
            }

            val options = data.optJSONObject("options")
            if (options != null) {
                val yearArray = options.optJSONArray("academicYears")
                years = (0 until (yearArray?.length() ?: 0)).mapNotNull { i ->
                    yearArray?.optJSONObject(i)?.let {
                        TimetableYearOption(it.optString("id"), it.optString("name"), it.optBoolean("active"))
                    }
                }
                val classArray = options.optJSONArray("classes")
                classes = (0 until (classArray?.length() ?: 0)).mapNotNull { i ->
                    classArray?.optJSONObject(i)?.let { c ->
                        val secArray = c.optJSONArray("sections")
                        val secs = (0 until (secArray?.length() ?: 0)).mapNotNull { j ->
                            secArray?.optJSONObject(j)?.let { s ->
                                TimetableSectionOption(s.optString("id"), s.optString("name"))
                            }
                        }
                        TimetableClassOption(c.optString("id"), c.optString("name"), secs)
                    }
                }
                val teacherArray = options.optJSONArray("teachers")
                teachers = (0 until (teacherArray?.length() ?: 0)).mapNotNull { i ->
                    teacherArray?.optJSONObject(i)?.let {
                        TimetableTeacherOption(it.optString("id"), it.optString("fullName"))
                    }
                }
            }

            val periodArray = data.optJSONArray("periods")
            periods = (0 until (periodArray?.length() ?: 0)).mapNotNull { i ->
                periodArray?.optJSONObject(i)?.let { p ->
                    TimetablePeriod(
                        id = p.optString("id"),
                        name = p.optString("name"),
                        displayOrder = p.optInt("displayOrder"),
                        startTime = p.optString("startTime"),
                        endTime = p.optString("endTime"),
                    )
                }
            }

            val entryArray = data.optJSONArray("entries")
            entries = (0 until (entryArray?.length() ?: 0)).mapNotNull { i ->
                entryArray?.optJSONObject(i)?.let(::parseTimetableEntry)
            }
        } catch (cancel: CancellationException) {
            throw cancel
        } catch (failure: Exception) {
            error = when (failure) {
                is ApiException -> failure.message
                is IOException -> "Could not reach SchoolDB. Check your connection."
                else -> "Unable to load timetable."
            }
        } finally {
            loading = false
        }
    }

    val currentClass = classes.firstOrNull { it.id == classId }
    val currentSections = currentClass?.sections.orEmpty()
    val effectivePeriods = remember(periods, entries) {
        val usedIds = entries.map { it.periodId }.toSet()
        if (periods.isNotEmpty()) periods else entries
            .distinctBy { it.periodId }
            .map { TimetablePeriod(it.periodId, it.periodName, it.periodOrder, it.startTime, it.endTime) }
            .sortedBy { it.displayOrder }
            .filter { it.id in usedIds }
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            AdminPremiumPageHeader(
                title = "Timetable",
                subtitle = when (mode) {
                    "teacher" -> "Weekly teaching schedule by teacher"
                    "daily" -> "Complete daily school schedule"
                    else -> "Weekly class schedule by period"
                },
                onBack = onBack,
                actionIcon = Lucide.RefreshCw,
                actionDescription = "Refresh timetable",
                onAction = { refreshKey++ },
            )
        },
    ) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            // Mode tabs matching web: Class / Teacher / Daily
            item {
                Row(
                    Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    listOf(
                        "class" to "By Class",
                        "teacher" to "By Teacher",
                        "daily" to "Daily",
                    ).forEach { (key, label) ->
                        WorkspaceFilterChip(
                            selected = mode == key,
                            onClick = {
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                mode = key
                            },
                            label = { Text(label) },
                        )
                    }
                }
            }

            // Filter workspace card matching web
            item {
                AdminCard(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        if (years.isNotEmpty()) {
                            WorkspaceOptionPicker(
                                label = "Academic year",
                                value = academicYearId,
                                options = years.map { it.id to (it.name + if (it.active) " · Active" else "") },
                                modifier = Modifier.fillMaxWidth(),
                                onSelect = { academicYearId = it },
                            )
                        }
                        when (mode) {
                            "class" -> {
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                    WorkspaceOptionPicker(
                                        label = "Class",
                                        value = classId,
                                        options = classes.map { it.id to it.name },
                                        modifier = Modifier.weight(1f),
                                        onSelect = { nextClassId ->
                                            classId = nextClassId
                                            val firstSec = classes.firstOrNull { it.id == nextClassId }?.sections?.firstOrNull()?.id.orEmpty()
                                            sectionId = firstSec
                                        },
                                    )
                                    WorkspaceOptionPicker(
                                        label = "Section",
                                        value = sectionId,
                                        options = currentSections.map { it.id to it.name },
                                        modifier = Modifier.weight(1f),
                                        onSelect = { sectionId = it },
                                    )
                                }
                            }
                            "teacher" -> {
                                WorkspaceOptionPicker(
                                    label = "Teacher",
                                    value = teacherId,
                                    options = teachers.map { it.id to it.fullName },
                                    modifier = Modifier.fillMaxWidth(),
                                    onSelect = { teacherId = it },
                                )
                            }
                            "daily" -> {
                                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Text(
                                        "Day",
                                        style = MaterialTheme.typography.labelMedium,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                    Row(
                                        Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    ) {
                                        TIMETABLE_DAYS.forEach { (key, shortLabel) ->
                                            val isToday = key == todayKey
                                            WorkspaceFilterChip(
                                                selected = selectedDay == key,
                                                onClick = {
                                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                                    selectedDay = key
                                                },
                                                label = {
                                                    Text(if (isToday) "$shortLabel • Today" else shortLabel)
                                                },
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            if (loading) {
                item {
                    LinearProgressIndicator(Modifier.fillMaxWidth().clip(RoundedCornerShape(4.dp)))
                }
            }

            error?.let { message ->
                item {
                    AdminCard(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(message, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodyMedium)
                            TextButton(onClick = { refreshKey++ }) { Text("Try again") }
                        }
                    }
                }
            }

            if (!loading && error == null && entries.isEmpty()) {
                item {
                    AdminCard(Modifier.fillMaxWidth()) {
                        Column(
                            Modifier.fillMaxWidth().padding(28.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Surface(
                                shape = RoundedCornerShape(14.dp),
                                color = MaterialTheme.colorScheme.surfaceVariant,
                            ) {
                                Icon(
                                    Lucide.CalendarDays,
                                    contentDescription = null,
                                    modifier = Modifier.padding(14.dp).size(24.dp),
                                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                            Text("No timetable entries", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                            Text(
                                when (mode) {
                                    "teacher" -> "No teaching periods are assigned to this teacher for the selected academic year."
                                    "daily" -> "No classes are scheduled for ${fullDayName(selectedDay)}."
                                    else -> "No timetable has been configured for the selected class and section."
                                },
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                textAlign = TextAlign.Center,
                            )
                        }
                    }
                }
            }

            if (entries.isNotEmpty()) {
                // Summary KPI row matching web
                item {
                    val subjectCount = entries.map { it.subjectId }.distinct().size
                    val teacherCount = entries.map { it.teacherId }.distinct().size
                    val classCount = entries.map { "${it.classId}:${it.sectionId}" }.distinct().size
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        TimetableStatPill("Periods", entries.size.toString(), Modifier.weight(1f))
                        TimetableStatPill(
                            label = if (mode == "daily") "Classes" else "Subjects",
                            value = if (mode == "daily") classCount.toString() else subjectCount.toString(),
                            modifier = Modifier.weight(1f),
                        )
                        TimetableStatPill(
                            label = if (mode == "teacher") "Classes" else "Teachers",
                            value = if (mode == "teacher") classCount.toString() else teacherCount.toString(),
                            modifier = Modifier.weight(1f),
                        )
                    }
                }

                if (mode == "class" || mode == "teacher") {
                    // Toggle between Web Weekly Grid and Day-by-Day timeline
                    item {
                        Row(
                            Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                if (mode == "class") "Weekly Schedule" else "Weekly Teaching Schedule",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                WorkspaceFilterChip(
                                    selected = layoutStyle == "grid",
                                    onClick = { layoutStyle = "grid" },
                                    label = {
                                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                            Icon(Lucide.LayoutGrid, null, Modifier.size(14.dp))
                                            Text("Grid")
                                        }
                                    },
                                )
                                WorkspaceFilterChip(
                                    selected = layoutStyle == "day",
                                    onClick = { layoutStyle = "day" },
                                    label = {
                                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                            Icon(Lucide.List, null, Modifier.size(14.dp))
                                            Text("Day")
                                        }
                                    },
                                )
                            }
                        }
                    }

                    if (layoutStyle == "grid") {
                        item {
                            WeeklyTimetableGridCard(
                                mode = mode,
                                periods = effectivePeriods,
                                entries = entries,
                                todayKey = todayKey,
                            )
                        }
                        item {
                            // Legend matching web
                            Row(
                                Modifier.fillMaxWidth().padding(horizontal = 4.dp),
                                horizontalArrangement = Arrangement.spacedBy(14.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Box(Modifier.size(8.dp).clip(CircleShape).background(MaterialTheme.colorScheme.primary))
                                    Text("Scheduled", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Box(Modifier.size(8.dp).clip(CircleShape).background(MaterialTheme.colorScheme.outlineVariant))
                                    Text("Free period", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                                Text(
                                    "Swipe grid left/right →",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }
                    } else {
                        item {
                            Row(
                                Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                            ) {
                                TIMETABLE_DAYS.forEach { (key, shortLabel) ->
                                    val isToday = key == todayKey
                                    WorkspaceFilterChip(
                                        selected = focusedDay == key,
                                        onClick = { focusedDay = key },
                                        label = { Text(if (isToday) "$shortLabel • Today" else shortLabel) },
                                    )
                                }
                            }
                        }
                        items(effectivePeriods, key = { it.id }) { period ->
                            val lesson = entries.firstOrNull { it.periodId == period.id && it.day == focusedDay }
                            DayTimelinePeriodCard(mode = mode, period = period, entry = lesson)
                        }
                    }
                } else {
                    // Daily mode: grouped by period
                    val grouped = entries.groupBy { it.periodId }
                    effectivePeriods.forEach { period ->
                        val periodEntries = grouped[period.id].orEmpty()
                        if (periodEntries.isNotEmpty()) {
                            item(key = "daily-header-${period.id}") {
                                Row(
                                    Modifier.fillMaxWidth().padding(top = 4.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                ) {
                                    Surface(
                                        shape = RoundedCornerShape(10.dp),
                                        color = MaterialTheme.colorScheme.primaryContainer,
                                    ) {
                                        Text(
                                            "#${period.displayOrder}",
                                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                                            style = MaterialTheme.typography.labelMedium,
                                            fontWeight = FontWeight.Bold,
                                            color = MaterialTheme.colorScheme.primary,
                                        )
                                    }
                                    Column(Modifier.weight(1f)) {
                                        Text(period.name, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                        if (period.startTime.isNotBlank() && period.endTime.isNotBlank()) {
                                            Text(
                                                "${period.startTime} — ${period.endTime}",
                                                style = MaterialTheme.typography.bodySmall,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            )
                                        }
                                    }
                                    Text(
                                        "${periodEntries.size} classes",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                            }
                            items(periodEntries, key = { it.id }) { item ->
                                DailyEntryCard(item)
                            }
                        }
                    }
                }
            }
            item { Spacer(Modifier.height(12.dp)) }
        }
    }
}

@Composable
private fun TimetableStatPill(label: String, value: String, modifier: Modifier = Modifier) {
    AdminCard(modifier) {
        Column(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(
                label,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                value,
                style = MaterialTheme.typography.titleLarge.copy(fontFeatureSettings = "tnum"),
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onSurface,
            )
        }
    }
}

@Composable
private fun WeeklyTimetableGridCard(
    mode: String,
    periods: List<TimetablePeriod>,
    entries: List<TimetableEntry>,
    todayKey: String,
) {
    val gridHorizontalScroll = rememberScrollState()
    val periodColumnWidth = 108.dp
    val dayColumnWidth = 140.dp
    val headerHeight = 52.dp
    val rowHeight = 96.dp
    val borderColor = MaterialTheme.colorScheme.outlineVariant
    val primary = MaterialTheme.colorScheme.primary

    AdminCard(Modifier.fillMaxWidth()) {
        Row(Modifier.fillMaxWidth()) {
            // Sticky Period Column on the left (matching web sticky left-0)
            Column(Modifier.width(periodColumnWidth)) {
                Box(
                    Modifier.fillMaxWidth().height(headerHeight)
                        .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f))
                        .padding(horizontal = 10.dp),
                    contentAlignment = Alignment.CenterStart,
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                        Icon(Lucide.Clock3, null, Modifier.size(13.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(
                            "PERIOD",
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
                periods.forEach { period ->
                    HorizontalDivider(color = borderColor)
                    Column(
                        Modifier.fillMaxWidth().height(rowHeight).padding(horizontal = 10.dp, vertical = 10.dp),
                        verticalArrangement = Arrangement.Center,
                    ) {
                        Text(
                            period.name,
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                        if (period.startTime.isNotBlank() && period.endTime.isNotBlank()) {
                            Text(
                                "${period.startTime}–${period.endTime}",
                                modifier = Modifier.padding(top = 4.dp),
                                fontSize = 10.sp,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                            )
                        }
                    }
                }
            }

            // Vertical divider between sticky Period column and scrollable Mon–Sat grid
            Box(Modifier.width(1.dp).height(headerHeight + (rowHeight + 1.dp) * periods.size).background(borderColor))

            // Horizontally scrollable Mon–Sat columns
            Row(Modifier.weight(1f).horizontalScroll(gridHorizontalScroll)) {
                TIMETABLE_DAYS.forEachIndexed { dayIndex, (dayKey, shortLabel) ->
                    val isToday = dayKey == todayKey
                    Column(Modifier.width(dayColumnWidth)) {
                        Box(
                            Modifier.fillMaxWidth().height(headerHeight)
                                .background(
                                    if (isToday) primary.copy(alpha = 0.08f)
                                    else MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                                ),
                            contentAlignment = Alignment.Center,
                        ) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text(
                                    shortLabel.uppercase(),
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = if (isToday) primary else MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                                if (isToday) {
                                    Surface(shape = RoundedCornerShape(50), color = primary) {
                                        Text(
                                            "TODAY",
                                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 1.dp),
                                            fontSize = 8.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = MaterialTheme.colorScheme.onPrimary,
                                        )
                                    }
                                }
                            }
                        }

                        periods.forEach { period ->
                            HorizontalDivider(color = borderColor)
                            val item = entries.firstOrNull { it.periodId == period.id && it.day == dayKey }
                            Box(
                                Modifier.fillMaxWidth().height(rowHeight)
                                    .background(if (isToday) primary.copy(alpha = 0.025f) else Color.Transparent)
                                    .padding(6.dp),
                            ) {
                                if (item != null) {
                                    Surface(
                                        modifier = Modifier.fillMaxSize(),
                                        shape = RoundedCornerShape(10.dp),
                                        color = MaterialTheme.colorScheme.surface,
                                        border = BorderStroke(1.dp, borderColor),
                                        shadowElevation = 0.5.dp,
                                    ) {
                                        Row(Modifier.fillMaxSize()) {
                                            Box(Modifier.width(3.dp).fillMaxHeight().background(primary))
                                            Column(
                                                Modifier.weight(1f).fillMaxHeight().padding(horizontal = 8.dp, vertical = 7.dp),
                                                verticalArrangement = Arrangement.SpaceBetween,
                                            ) {
                                                Text(
                                                    item.subjectName,
                                                    style = MaterialTheme.typography.labelMedium,
                                                    fontWeight = FontWeight.SemiBold,
                                                    maxLines = 2,
                                                    overflow = TextOverflow.Ellipsis,
                                                    lineHeight = 15.sp,
                                                )
                                                Row(
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                                                ) {
                                                    Icon(
                                                        if (mode == "teacher") Lucide.GraduationCap else Lucide.Users,
                                                        contentDescription = null,
                                                        modifier = Modifier.size(11.dp),
                                                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                                    )
                                                    Text(
                                                        if (mode == "teacher") "${item.className} · ${item.sectionName}"
                                                        else item.teacherName,
                                                        fontSize = 10.sp,
                                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                        maxLines = 1,
                                                        overflow = TextOverflow.Ellipsis,
                                                    )
                                                }
                                            }
                                        }
                                    }
                                } else {
                                    Box(
                                        Modifier.fillMaxSize()
                                            .clip(RoundedCornerShape(10.dp))
                                            .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.22f))
                                            .border(1.dp, borderColor.copy(alpha = 0.45f), RoundedCornerShape(10.dp)),
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        Text(
                                            "FREE",
                                            fontSize = 9.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.45f),
                                        )
                                    }
                                }
                            }
                        }
                    }
                    if (dayIndex < TIMETABLE_DAYS.lastIndex) {
                        Box(Modifier.width(1.dp).height(headerHeight + (rowHeight + 1.dp) * periods.size).background(borderColor.copy(alpha = 0.6f)))
                    }
                }
            }
        }
    }
}

@Composable
private fun DayTimelinePeriodCard(mode: String, period: TimetablePeriod, entry: TimetableEntry?) {
    AdminCard(Modifier.fillMaxWidth()) {
        Row(
            Modifier.fillMaxWidth().padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = if (entry != null) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surfaceVariant,
            ) {
                Column(
                    Modifier.width(68.dp).padding(vertical = 8.dp, horizontal = 6.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(
                        period.name,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = if (entry != null) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    if (period.startTime.isNotBlank()) {
                        Text(
                            period.startTime,
                            fontSize = 10.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
            if (entry != null) {
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text(entry.subjectName, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
                    Text(
                        if (mode == "teacher") "${entry.className} · ${entry.sectionName}" else entry.teacherName,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    if (period.startTime.isNotBlank() && period.endTime.isNotBlank()) {
                        Text(
                            "${period.startTime} — ${period.endTime}",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            } else {
                Text(
                    "Free period",
                    modifier = Modifier.weight(1f),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
    }
}

@Composable
private fun DailyEntryCard(item: TimetableEntry) {
    AdminCard(Modifier.fillMaxWidth()) {
        Row(
            Modifier.fillMaxWidth().padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = MaterialTheme.colorScheme.primaryContainer,
            ) {
                Icon(
                    Lucide.BookOpen,
                    contentDescription = null,
                    modifier = Modifier.padding(10.dp).size(18.dp),
                    tint = MaterialTheme.colorScheme.primary,
                )
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(item.subjectName, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
                Text(
                    "${item.className} · ${item.sectionName}  •  ${item.teacherName}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

private fun parseTimetableEntry(obj: JSONObject) = TimetableEntry(
    id = obj.optString("id"),
    day = obj.optString("day"),
    periodId = obj.optString("periodId"),
    periodName = obj.optString("periodName"),
    periodOrder = obj.optInt("periodOrder"),
    startTime = obj.optString("startTime"),
    endTime = obj.optString("endTime"),
    subjectId = obj.optString("subjectId"),
    subjectName = obj.optString("subjectName"),
    teacherId = obj.optString("teacherId"),
    teacherName = obj.optString("teacherName"),
    classId = obj.optString("classId"),
    className = obj.optString("className"),
    sectionId = obj.optString("sectionId"),
    sectionName = obj.optString("sectionName"),
)

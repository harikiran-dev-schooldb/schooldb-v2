package com.schooldb.mobile.admin
import com.schooldb.mobile.ui.SchoolDbPremiumDialog

import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.composables.icons.lucide.ArrowRight
import com.composables.icons.lucide.BookOpen
import com.composables.icons.lucide.CalendarDays
import com.composables.icons.lucide.ChevronDown
import com.composables.icons.lucide.Clock3
import com.composables.icons.lucide.GraduationCap
import com.composables.icons.lucide.LayoutGrid
import com.composables.icons.lucide.List
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.RefreshCw
import com.composables.icons.lucide.Users
import com.schooldb.mobile.network.ApiException
import com.schooldb.mobile.network.AuthenticatedApiClient
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.IOException
import java.time.LocalTime
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import kotlin.math.abs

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

private sealed interface TimetableRow {
    data class PeriodRow(val period: TimetablePeriod, val isLive: Boolean) : TimetableRow
    data class BreakRow(val startTime: String, val endTime: String, val minutes: Int) : TimetableRow
}

private data class SubjectPalette(val accent: Color, val surface: Color, val border: Color)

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

private fun parseTimeOrNull(value: String): LocalTime? = runCatching {
    val clean = value.trim()
    if (clean.length == 5 && clean[2] == ':') LocalTime.parse(clean) else null
}.getOrNull()

private fun buildTimetableRows(periods: List<TimetablePeriod>, isTodayActive: Boolean): List<TimetableRow> {
    val nowIst = runCatching { LocalTime.now(ZoneId.of("Asia/Kolkata")) }.getOrNull()
    return buildList {
        periods.forEachIndexed { index, period ->
            val start = parseTimeOrNull(period.startTime)
            val end = parseTimeOrNull(period.endTime)
            val live = isTodayActive && nowIst != null && start != null && end != null &&
                !nowIst.isBefore(start) && nowIst.isBefore(end)
            add(TimetableRow.PeriodRow(period, live))
            if (index < periods.lastIndex) {
                val nextStart = parseTimeOrNull(periods[index + 1].startTime)
                if (end != null && nextStart != null) {
                    val gap = ChronoUnit.MINUTES.between(end, nextStart).toInt()
                    if (gap >= 5) {
                        add(TimetableRow.BreakRow(period.endTime, periods[index + 1].startTime, gap))
                    }
                }
            }
        }
    }
}

@Composable
private fun subjectPaletteFor(subjectName: String): SubjectPalette {
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f
    val accents = listOf(
        Color(0xFF4F46E5), // Indigo
        Color(0xFF0284C7), // Sky
        Color(0xFFE11D48), // Rose
        Color(0xFF059669), // Emerald
        Color(0xFFD97706), // Amber
        Color(0xFF7C3AED), // Violet
        Color(0xFF0D9488), // Teal
        Color(0xFFEA580C), // Orange
    )
    val key = subjectName.trim().lowercase()
    val idx = abs(key.hashCode()) % accents.size
    val accent = accents[idx]
    return SubjectPalette(
        accent = accent,
        surface = accent.copy(alpha = if (isLight) 0.08f else 0.16f),
        border = accent.copy(alpha = if (isLight) 0.22f else 0.34f),
    )
}

@Composable
internal fun AdminTimetableScreen(onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val api = remember { AuthenticatedApiClient() }
    val haptic = LocalHapticFeedback.current

    var mode by rememberSaveable { mutableStateOf("class") }
    var layoutStyle by rememberSaveable { mutableStateOf("grid") }
    var academicYearId by rememberSaveable { mutableStateOf("") }
    var syllabusId by rememberSaveable { mutableStateOf("") }
    var branchId by rememberSaveable { mutableStateOf("") }
    var classId by rememberSaveable { mutableStateOf("") }
    var sectionId by rememberSaveable { mutableStateOf("") }
    var teacherId by rememberSaveable { mutableStateOf("") }
    var selectedDay by rememberSaveable { mutableStateOf("") }
    var focusedDay by rememberSaveable { mutableStateOf("") }
    var todayKey by rememberSaveable { mutableStateOf("MONDAY") }
    var refreshKey by remember { mutableIntStateOf(0) }
    var inspectedEntry by remember { mutableStateOf<TimetableEntry?>(null) }

    var syllabi by remember { mutableStateOf<List<AdminSyllabusOption>>(emptyList()) }
    var years by remember { mutableStateOf<List<TimetableYearOption>>(emptyList()) }
    var classes by remember { mutableStateOf<List<TimetableClassOption>>(emptyList()) }
    var teachers by remember { mutableStateOf<List<TimetableTeacherOption>>(emptyList()) }
    var periods by remember { mutableStateOf<List<TimetablePeriod>>(emptyList()) }
    var entries by remember { mutableStateOf<List<TimetableEntry>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        runCatching { AdminContentRepository(api).options() }
            .onSuccess { syllabi = it }
    }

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

    val selectedSyllabus = syllabi.firstOrNull { it.id == syllabusId }
    val availableBranches = selectedSyllabus?.branches.orEmpty()
    val selectedBranch = availableBranches.firstOrNull { it.id == branchId }
    val allowedClassIds = remember(syllabi, syllabusId, branchId) {
        when {
            branchId.isNotBlank() -> selectedBranch?.classes?.map { it.id }?.toSet()
            syllabusId.isNotBlank() -> availableBranches.flatMap { it.classes }.map { it.id }.toSet()
            else -> null
        }
    }
    val filteredClasses = remember(classes, allowedClassIds) {
        if (allowedClassIds == null) classes else classes.filter { it.id in allowedClassIds }
    }
    val currentYear = years.firstOrNull { it.id == academicYearId }
    val currentClass = filteredClasses.firstOrNull { it.id == classId } ?: classes.firstOrNull { it.id == classId }
    val currentSections = currentClass?.sections.orEmpty()
    val currentSection = currentSections.firstOrNull { it.id == sectionId }
    val currentTeacher = teachers.firstOrNull { it.id == teacherId }

    val effectivePeriods = remember(periods, entries) {
        if (periods.isNotEmpty()) periods else entries
            .distinctBy { it.periodId }
            .map { TimetablePeriod(it.periodId, it.periodName, it.periodOrder, it.startTime, it.endTime) }
            .sortedBy { it.displayOrder }
    }
    val timetableRows = remember(effectivePeriods, todayKey, mode, selectedDay, focusedDay) {
        val isTodayContext = when (mode) {
            "daily" -> selectedDay == todayKey
            else -> layoutStyle == "grid" || focusedDay == todayKey
        }
        buildTimetableRows(effectivePeriods, isTodayContext)
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            AdminPremiumPageHeader(
                title = "Timetable",
                subtitle = when (mode) {
                    "teacher" -> currentTeacher?.fullName ?: "Teacher schedule"
                    "daily" -> "${fullDayName(selectedDay)} · Full school"
                    else -> listOfNotNull(currentClass?.name, currentSection?.name)
                        .joinToString(" · ")
                        .ifBlank { "Class schedule" }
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
            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            // 1. Compact segmented control for By Class / By Teacher / Daily
            item {
                SegmentedControlBar(
                    options = listOf("class" to "Class", "teacher" to "Teacher", "daily" to "Daily"),
                    selected = mode,
                    onSelect = {
                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        mode = it
                    },
                )
            }

            // 2. Single-row compact filter bar (replaces bulky 2-row filter card)
            item {
                when (mode) {
                    "class" -> {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (syllabi.isNotEmpty()) {
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    CompactDropdownPill(
                                        label = selectedSyllabus?.name ?: "All syllabi",
                                        options = listOf("" to "All syllabi") + syllabi.map { it.id to it.name },
                                        selectedId = syllabusId,
                                        modifier = Modifier.weight(1f),
                                        onSelect = { nextSyllabusId ->
                                            syllabusId = nextSyllabusId
                                            branchId = ""
                                            val nextAllowed = if (nextSyllabusId.isBlank()) null else {
                                                syllabi.firstOrNull { it.id == nextSyllabusId }?.branches
                                                    ?.flatMap { it.classes }?.map { it.id }?.toSet()
                                            }
                                            val nextClasses = if (nextAllowed == null) classes else classes.filter { it.id in nextAllowed }
                                            if (nextClasses.none { it.id == classId }) {
                                                val firstClass = nextClasses.firstOrNull()
                                                classId = firstClass?.id.orEmpty()
                                                sectionId = firstClass?.sections?.firstOrNull()?.id.orEmpty()
                                            }
                                        },
                                    )
                                    CompactDropdownPill(
                                        label = selectedBranch?.name ?: "All branches",
                                        options = listOf("" to "All branches") + availableBranches.map { it.id to it.name },
                                        selectedId = branchId,
                                        modifier = Modifier.weight(1f),
                                        onSelect = { nextBranchId ->
                                            branchId = nextBranchId
                                            val nextAllowed = when {
                                                nextBranchId.isNotBlank() -> availableBranches.firstOrNull { it.id == nextBranchId }?.classes?.map { it.id }?.toSet()
                                                syllabusId.isNotBlank() -> availableBranches.flatMap { it.classes }.map { it.id }.toSet()
                                                else -> null
                                            }
                                            val nextClasses = if (nextAllowed == null) classes else classes.filter { it.id in nextAllowed }
                                            if (nextClasses.none { it.id == classId }) {
                                                val firstClass = nextClasses.firstOrNull()
                                                classId = firstClass?.id.orEmpty()
                                                sectionId = firstClass?.sections?.firstOrNull()?.id.orEmpty()
                                            }
                                        },
                                    )
                                }
                            }
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                CompactDropdownPill(
                                    label = currentClass?.name ?: "Class",
                                    options = filteredClasses.map { it.id to it.name },
                                    selectedId = classId,
                                    modifier = Modifier.weight(1.25f),
                                    onSelect = { nextClassId ->
                                        classId = nextClassId
                                        sectionId = filteredClasses.firstOrNull { it.id == nextClassId }?.sections?.firstOrNull()?.id.orEmpty()
                                    },
                                )
                                CompactDropdownPill(
                                    label = currentSection?.let { "Sec ${it.name}" } ?: "Sec",
                                    options = currentSections.map { it.id to "Section ${it.name}" },
                                    selectedId = sectionId,
                                    modifier = Modifier.weight(0.95f),
                                    onSelect = { sectionId = it },
                                )
                                CompactDropdownPill(
                                    label = currentYear?.name ?: "Year",
                                    options = years.map { it.id to (it.name + if (it.active) " · Active" else "") },
                                    selectedId = academicYearId,
                                    modifier = Modifier.weight(1.05f),
                                    onSelect = { academicYearId = it },
                                )
                            }
                        }
                    }
                    "teacher" -> {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            CompactDropdownPill(
                                label = currentTeacher?.fullName ?: "Select teacher",
                                options = teachers.map { it.id to it.fullName },
                                selectedId = teacherId,
                                modifier = Modifier.weight(1.8f),
                                onSelect = { teacherId = it },
                            )
                            CompactDropdownPill(
                                label = currentYear?.name ?: "Year",
                                options = years.map { it.id to (it.name + if (it.active) " · Active" else "") },
                                selectedId = academicYearId,
                                modifier = Modifier.weight(1f),
                                onSelect = { academicYearId = it },
                            )
                        }
                    }
                    else -> {
                        Row(
                            Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Row(
                                Modifier.weight(1f).horizontalScroll(rememberScrollState()),
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                            ) {
                                TIMETABLE_DAYS.forEach { (key, shortLabel) ->
                                    DayPillButton(
                                        label = shortLabel,
                                        selected = selectedDay == key,
                                        isToday = key == todayKey,
                                        onClick = {
                                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                            selectedDay = key
                                        },
                                    )
                                }
                            }
                            CompactDropdownPill(
                                label = currentYear?.name ?: "Year",
                                options = years.map { it.id to (it.name + if (it.active) " · Active" else "") },
                                selectedId = academicYearId,
                                modifier = Modifier.width(102.dp),
                                onSelect = { academicYearId = it },
                            )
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
                // 3. Single-line summary + compact Grid/Day switch (replaces 3 stat boxes)
                item {
                    val subjectCount = entries.map { it.subjectId }.distinct().size
                    val teacherCount = entries.map { it.teacherId }.distinct().size
                    val classCount = entries.map { "${it.classId}:${it.sectionId}" }.distinct().size
                    val summaryText = when (mode) {
                        "teacher" -> "${entries.size} periods · $subjectCount subjects · $classCount classes"
                        "daily" -> "${entries.size} slots · $classCount classes · $teacherCount teachers"
                        else -> "${entries.size} periods · $subjectCount subjects · $teacherCount teachers"
                    }
                    Row(
                        Modifier.fillMaxWidth().padding(horizontal = 2.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            summaryText,
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.weight(1f),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        if (mode == "class" || mode == "teacher") {
                            Spacer(Modifier.width(8.dp))
                            CompactViewToggle(
                                layoutStyle = layoutStyle,
                                onSelect = {
                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    layoutStyle = it
                                },
                            )
                        }
                    }
                }

                if (mode == "class" || mode == "teacher") {
                    if (layoutStyle == "grid") {
                        item {
                            WeeklyTimetableGridCard(
                                mode = mode,
                                rows = timetableRows,
                                entries = entries,
                                todayKey = todayKey,
                                onSelectEntry = { inspectedEntry = it },
                            )
                        }
                        item {
                            Text(
                                "Tap any class for details · Swipe grid left/right",
                                modifier = Modifier.fillMaxWidth().padding(horizontal = 4.dp),
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                textAlign = TextAlign.Center,
                            )
                        }
                    } else {
                        item {
                            Row(
                                Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                            ) {
                                TIMETABLE_DAYS.forEach { (key, shortLabel) ->
                                    DayPillButton(
                                        label = shortLabel,
                                        selected = focusedDay == key,
                                        isToday = key == todayKey,
                                        onClick = {
                                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                            focusedDay = key
                                        },
                                    )
                                }
                            }
                        }
                        items(timetableRows.size, key = { idx ->
                            when (val r = timetableRows[idx]) {
                                is TimetableRow.PeriodRow -> "p-${r.period.id}"
                                is TimetableRow.BreakRow -> "b-$idx-${r.startTime}"
                            }
                        }) { idx ->
                            when (val row = timetableRows[idx]) {
                                is TimetableRow.BreakRow -> BreakTimelineDivider(row)
                                is TimetableRow.PeriodRow -> {
                                    val lesson = entries.firstOrNull { it.periodId == row.period.id && it.day == focusedDay }
                                    DayTimelinePeriodCard(
                                        mode = mode,
                                        period = row.period,
                                        isLive = row.isLive,
                                        entry = lesson,
                                        onClick = { if (lesson != null) inspectedEntry = lesson },
                                    )
                                }
                            }
                        }
                    }
                } else {
                    val grouped = entries.groupBy { it.periodId }
                    timetableRows.forEachIndexed { idx, row ->
                        when (row) {
                            is TimetableRow.BreakRow -> {
                                item(key = "daily-break-$idx-${row.startTime}") {
                                    BreakTimelineDivider(row)
                                }
                            }
                            is TimetableRow.PeriodRow -> {
                                val period = row.period
                                val periodEntries = grouped[period.id].orEmpty()
                                if (periodEntries.isNotEmpty()) {
                                    item(key = "daily-header-${period.id}") {
                                        Row(
                                            Modifier.fillMaxWidth().padding(top = 4.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                                        ) {
                                            Surface(
                                                shape = RoundedCornerShape(8.dp),
                                                color = if (row.isLive) Color(0xFF059669) else MaterialTheme.colorScheme.primaryContainer,
                                            ) {
                                                Text(
                                                    "P${period.displayOrder}",
                                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                                    style = MaterialTheme.typography.labelSmall,
                                                    fontWeight = FontWeight.Bold,
                                                    color = if (row.isLive) Color.White else MaterialTheme.colorScheme.primary,
                                                )
                                            }
                                            Text(period.name, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                            if (period.startTime.isNotBlank() && period.endTime.isNotBlank()) {
                                                Text(
                                                    "${period.startTime}–${period.endTime}",
                                                    style = MaterialTheme.typography.labelSmall,
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                )
                                            }
                                            Spacer(Modifier.weight(1f))
                                            if (row.isLive) {
                                                LivePill()
                                            } else {
                                                Text(
                                                    "${periodEntries.size} classes",
                                                    style = MaterialTheme.typography.labelSmall,
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                )
                                            }
                                        }
                                    }
                                    items(periodEntries, key = { it.id }) { item ->
                                        DailyEntryCard(item, onClick = { inspectedEntry = item })
                                    }
                                }
                            }
                        }
                    }
                }
            }
            item { Spacer(Modifier.height(12.dp)) }
        }
    }

    // 5. Tap-any-cell detail & quick-jump dialog
    inspectedEntry?.let { entry ->
        val palette = subjectPaletteFor(entry.subjectName)
        SchoolDbPremiumDialog(
            onDismissRequest = { inspectedEntry = null },
            title = {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Box(Modifier.size(12.dp).clip(CircleShape).background(palette.accent))
                    Text(entry.subjectName, fontWeight = FontWeight.Bold)
                }
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        "${fullDayName(entry.day)} · ${entry.periodName}" +
                            if (entry.startTime.isNotBlank() && entry.endTime.isNotBlank()) " (${entry.startTime}–${entry.endTime})" else "",
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.SemiBold,
                    )
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("Class", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text("${entry.className} · ${entry.sectionName}", style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("Teacher", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(entry.teacherName, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
                    }
                }
            },
            confirmButton = {
                if (mode != "teacher") {
                    Button(
                        onClick = {
                            teacherId = entry.teacherId
                            mode = "teacher"
                            inspectedEntry = null
                        },
                        shape = RoundedCornerShape(12.dp),
                    ) {
                        Text("View teacher")
                        Spacer(Modifier.width(4.dp))
                        Icon(Lucide.ArrowRight, null, Modifier.size(14.dp))
                    }
                } else {
                    Button(
                        onClick = {
                            classId = entry.classId
                            sectionId = entry.sectionId
                            mode = "class"
                            inspectedEntry = null
                        },
                        shape = RoundedCornerShape(12.dp),
                    ) {
                        Text("View ${entry.className} · ${entry.sectionName}")
                        Spacer(Modifier.width(4.dp))
                        Icon(Lucide.ArrowRight, null, Modifier.size(14.dp))
                    }
                }
            },
            dismissButton = {
                TextButton(onClick = { inspectedEntry = null }) { Text("Close") }
            },
        )
    }
}

@Composable
private fun SegmentedControlBar(
    options: List<Pair<String, String>>,
    selected: String,
    onSelect: (String) -> Unit,
) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.65f),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f)),
    ) {
        Row(Modifier.fillMaxWidth().padding(4.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            options.forEach { (key, label) ->
                val isSelected = selected == key
                Surface(
                    onClick = { onSelect(key) },
                    modifier = Modifier.weight(1f).height(36.dp),
                    shape = RoundedCornerShape(10.dp),
                    color = if (isSelected) MaterialTheme.colorScheme.surface else Color.Transparent,
                    shadowElevation = if (isSelected) 1.dp else 0.dp,
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Text(
                            label,
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                            color = if (isSelected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun CompactDropdownPill(
    label: String,
    options: List<Pair<String, String>>,
    selectedId: String,
    modifier: Modifier = Modifier,
    onSelect: (String) -> Unit,
) {
    var expanded by remember { mutableStateOf(false) }
    Box(modifier) {
        Surface(
            onClick = { if (options.isNotEmpty()) expanded = true },
            modifier = Modifier.fillMaxWidth().height(40.dp),
            shape = RoundedCornerShape(12.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        ) {
            Row(
                Modifier.fillMaxSize().padding(horizontal = 11.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text(
                    label,
                    style = MaterialTheme.typography.labelLarge,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f),
                )
                Icon(
                    Lucide.ChevronDown,
                    contentDescription = null,
                    modifier = Modifier.size(15.dp),
                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            options.forEach { (id, text) ->
                DropdownMenuItem(
                    text = {
                        Text(
                            text,
                            fontWeight = if (id == selectedId) FontWeight.Bold else FontWeight.Normal,
                            color = if (id == selectedId) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
                        )
                    },
                    onClick = {
                        expanded = false
                        onSelect(id)
                    },
                )
            }
        }
    }
}

@Composable
private fun CompactViewToggle(layoutStyle: String, onSelect: (String) -> Unit) {
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.65f),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f)),
    ) {
        Row(Modifier.padding(3.dp), horizontalArrangement = Arrangement.spacedBy(2.dp)) {
            listOf(
                Triple("grid", "Grid", Lucide.LayoutGrid),
                Triple("day", "Day", Lucide.List),
            ).forEach { (key, label, icon) ->
                val active = layoutStyle == key
                Surface(
                    onClick = { onSelect(key) },
                    shape = RoundedCornerShape(7.dp),
                    color = if (active) MaterialTheme.colorScheme.surface else Color.Transparent,
                    shadowElevation = if (active) 1.dp else 0.dp,
                ) {
                    Row(
                        Modifier.padding(horizontal = 8.dp, vertical = 5.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        Icon(
                            icon,
                            contentDescription = null,
                            modifier = Modifier.size(13.dp),
                            tint = if (active) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        Text(
                            label,
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                            color = if (active) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun DayPillButton(label: String, selected: Boolean, isToday: Boolean, onClick: () -> Unit) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(10.dp),
        color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surface,
        border = BorderStroke(
            1.dp,
            if (selected) MaterialTheme.colorScheme.primary
            else if (isToday) MaterialTheme.colorScheme.primary.copy(alpha = 0.45f)
            else MaterialTheme.colorScheme.outlineVariant,
        ),
    ) {
        Row(
            Modifier.padding(horizontal = 11.dp, vertical = 7.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            if (isToday) {
                Box(
                    Modifier.size(6.dp).clip(CircleShape).background(
                        if (selected) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.primary,
                    ),
                )
            }
            Text(
                label,
                style = MaterialTheme.typography.labelMedium,
                fontWeight = if (selected || isToday) FontWeight.Bold else FontWeight.Medium,
                color = if (selected) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurface,
            )
        }
    }
}

@Composable
private fun LivePill() {
    Surface(shape = RoundedCornerShape(50), color = Color(0xFF059669).copy(alpha = 0.14f)) {
        Row(
            Modifier.padding(horizontal = 7.dp, vertical = 2.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Box(Modifier.size(6.dp).clip(CircleShape).background(Color(0xFF059669)))
            Text("NOW", fontSize = 9.sp, fontWeight = FontWeight.Bold, color = Color(0xFF059669))
        }
    }
}

@Composable
private fun BreakTimelineDivider(row: TimetableRow.BreakRow) {
    val label = if (row.minutes >= 30) "Lunch break" else "Break"
    Row(
        Modifier.fillMaxWidth().padding(vertical = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        HorizontalDivider(Modifier.weight(1f), color = MaterialTheme.colorScheme.outlineVariant)
        Surface(
            shape = RoundedCornerShape(50),
            color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.7f),
        ) {
            Text(
                "$label · ${row.startTime}–${row.endTime} (${row.minutes}m)",
                modifier = Modifier.padding(horizontal = 10.dp, vertical = 3.dp),
                fontSize = 10.sp,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        HorizontalDivider(Modifier.weight(1f), color = MaterialTheme.colorScheme.outlineVariant)
    }
}

@Composable
private fun WeeklyTimetableGridCard(
    mode: String,
    rows: List<TimetableRow>,
    entries: List<TimetableEntry>,
    todayKey: String,
    onSelectEntry: (TimetableEntry) -> Unit,
) {
    val gridHorizontalScroll = rememberScrollState()
    val periodColumnWidth = 74.dp
    val dayColumnWidth = 118.dp
    val headerHeight = 44.dp
    val periodRowHeight = 76.dp
    val breakRowHeight = 28.dp
    val borderColor = MaterialTheme.colorScheme.outlineVariant
    val primary = MaterialTheme.colorScheme.primary

    val totalHeight = remember(rows) {
        var h = headerHeight
        rows.forEach { row ->
            h += 1.dp + when (row) {
                is TimetableRow.PeriodRow -> periodRowHeight
                is TimetableRow.BreakRow -> breakRowHeight
            }
        }
        h
    }

    AdminCard(Modifier.fillMaxWidth()) {
        Row(Modifier.fillMaxWidth()) {
            // Compact Sticky Period Column on the left
            Column(Modifier.width(periodColumnWidth)) {
                Box(
                    Modifier.fillMaxWidth().height(headerHeight)
                        .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f))
                        .padding(horizontal = 8.dp),
                    contentAlignment = Alignment.CenterStart,
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        Icon(Lucide.Clock3, null, Modifier.size(12.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(
                            "TIME",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
                rows.forEach { row ->
                    HorizontalDivider(color = borderColor)
                    when (row) {
                        is TimetableRow.BreakRow -> {
                            Box(
                                Modifier.fillMaxWidth().height(breakRowHeight)
                                    .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.35f))
                                    .padding(horizontal = 6.dp),
                                contentAlignment = Alignment.CenterStart,
                            ) {
                                Text(
                                    if (row.minutes >= 30) "LUNCH" else "BREAK",
                                    fontSize = 9.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }
                        is TimetableRow.PeriodRow -> {
                            val period = row.period
                            Column(
                                Modifier.fillMaxWidth().height(periodRowHeight)
                                    .background(if (row.isLive) Color(0xFF059669).copy(alpha = 0.08f) else Color.Transparent)
                                    .padding(horizontal = 8.dp, vertical = 6.dp),
                                verticalArrangement = Arrangement.Center,
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Text(
                                        "P${period.displayOrder}",
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.ExtraBold,
                                        color = if (row.isLive) Color(0xFF059669) else MaterialTheme.colorScheme.onSurface,
                                    )
                                    if (row.isLive) {
                                        Box(Modifier.size(6.dp).clip(CircleShape).background(Color(0xFF059669)))
                                    }
                                }
                                if (period.startTime.isNotBlank()) {
                                    Text(
                                        period.startTime,
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Medium,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        maxLines = 1,
                                    )
                                }
                                if (period.endTime.isNotBlank()) {
                                    Text(
                                        period.endTime,
                                        fontSize = 9.5.sp,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.75f),
                                        maxLines = 1,
                                    )
                                }
                            }
                        }
                    }
                }
            }

            Box(Modifier.width(1.dp).height(totalHeight).background(borderColor))

            // Horizontally scrollable Mon–Sat columns
            Row(Modifier.weight(1f).horizontalScroll(gridHorizontalScroll)) {
                TIMETABLE_DAYS.forEachIndexed { dayIndex, (dayKey, shortLabel) ->
                    val isToday = dayKey == todayKey
                    Column(Modifier.width(dayColumnWidth)) {
                        Box(
                            Modifier.fillMaxWidth().height(headerHeight)
                                .background(
                                    if (isToday) primary.copy(alpha = 0.10f)
                                    else MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f),
                                ),
                            contentAlignment = Alignment.Center,
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(5.dp),
                            ) {
                                Text(
                                    shortLabel.uppercase(),
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = if (isToday) primary else MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                                if (isToday) {
                                    Surface(shape = RoundedCornerShape(50), color = primary) {
                                        Text(
                                            "TODAY",
                                            modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp),
                                            fontSize = 8.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = MaterialTheme.colorScheme.onPrimary,
                                        )
                                    }
                                }
                            }
                        }

                        rows.forEach { row ->
                            HorizontalDivider(color = borderColor)
                            when (row) {
                                is TimetableRow.BreakRow -> {
                                    Box(
                                        Modifier.fillMaxWidth().height(breakRowHeight)
                                            .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.35f)),
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        if (dayIndex == 0) {
                                            Text(
                                                "${row.startTime}–${row.endTime} · ${row.minutes}m",
                                                fontSize = 9.sp,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                maxLines = 1,
                                            )
                                        }
                                    }
                                }
                                is TimetableRow.PeriodRow -> {
                                    val period = row.period
                                    val item = entries.firstOrNull { it.periodId == period.id && it.day == dayKey }
                                    Box(
                                        Modifier.fillMaxWidth().height(periodRowHeight)
                                            .background(if (isToday) primary.copy(alpha = 0.03f) else Color.Transparent)
                                            .padding(4.dp),
                                    ) {
                                        if (item != null) {
                                            val palette = subjectPaletteFor(item.subjectName)
                                            Surface(
                                                onClick = { onSelectEntry(item) },
                                                modifier = Modifier.fillMaxSize(),
                                                shape = RoundedCornerShape(10.dp),
                                                color = palette.surface,
                                                border = BorderStroke(
                                                    width = if (row.isLive && isToday) 1.5.dp else 1.dp,
                                                    color = if (row.isLive && isToday) palette.accent else palette.border,
                                                ),
                                            ) {
                                                Row(Modifier.fillMaxSize()) {
                                                    Box(Modifier.width(3.5.dp).fillMaxHeight().background(palette.accent))
                                                    Column(
                                                        Modifier.weight(1f).fillMaxHeight().padding(horizontal = 7.dp, vertical = 6.dp),
                                                        verticalArrangement = Arrangement.SpaceBetween,
                                                    ) {
                                                        Text(
                                                            item.subjectName,
                                                            style = MaterialTheme.typography.labelMedium,
                                                            fontWeight = FontWeight.Bold,
                                                            maxLines = 2,
                                                            overflow = TextOverflow.Ellipsis,
                                                            lineHeight = 14.sp,
                                                            color = MaterialTheme.colorScheme.onSurface,
                                                        )
                                                        Row(
                                                            verticalAlignment = Alignment.CenterVertically,
                                                            horizontalArrangement = Arrangement.spacedBy(3.dp),
                                                        ) {
                                                            Icon(
                                                                if (mode == "teacher") Lucide.GraduationCap else Lucide.Users,
                                                                contentDescription = null,
                                                                modifier = Modifier.size(10.dp),
                                                                tint = palette.accent,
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
                                                    .border(1.dp, borderColor.copy(alpha = 0.4f), RoundedCornerShape(10.dp)),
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
                        }
                    }
                    if (dayIndex < TIMETABLE_DAYS.lastIndex) {
                        Box(Modifier.width(1.dp).height(totalHeight).background(borderColor.copy(alpha = 0.55f)))
                    }
                }
            }
        }
    }
}

@Composable
private fun DayTimelinePeriodCard(
    mode: String,
    period: TimetablePeriod,
    isLive: Boolean,
    entry: TimetableEntry?,
    onClick: () -> Unit,
) {
    val palette = entry?.let { subjectPaletteFor(it.subjectName) }
    Surface(
        modifier = Modifier.fillMaxWidth().let { if (entry != null) it.clickable(onClick = onClick) else it },
        shape = RoundedCornerShape(14.dp),
        color = palette?.surface ?: MaterialTheme.colorScheme.surface,
        border = BorderStroke(
            width = if (isLive) 1.5.dp else 1.dp,
            color = if (isLive) Color(0xFF059669) else (palette?.border ?: MaterialTheme.colorScheme.outlineVariant),
        ),
    ) {
        Row(
            Modifier.fillMaxWidth().padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Surface(
                shape = RoundedCornerShape(10.dp),
                color = if (isLive) Color(0xFF059669) else (palette?.accent?.copy(alpha = 0.14f) ?: MaterialTheme.colorScheme.surfaceVariant),
            ) {
                Column(
                    Modifier.width(62.dp).padding(vertical = 7.dp, horizontal = 6.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(
                        "P${period.displayOrder}",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = if (isLive) Color.White else (palette?.accent ?: MaterialTheme.colorScheme.onSurfaceVariant),
                    )
                    if (period.startTime.isNotBlank()) {
                        Text(
                            period.startTime,
                            fontSize = 10.sp,
                            color = if (isLive) Color.White.copy(alpha = 0.9f) else MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
            if (entry != null) {
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(entry.subjectName, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                        if (isLive) LivePill()
                    }
                    Text(
                        if (mode == "teacher") "${entry.className} · ${entry.sectionName}" else entry.teacherName,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    if (period.startTime.isNotBlank() && period.endTime.isNotBlank()) {
                        Text(
                            "${period.startTime}–${period.endTime}",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
                Icon(Lucide.ArrowRight, null, Modifier.size(15.dp), tint = palette?.accent ?: MaterialTheme.colorScheme.onSurfaceVariant)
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
private fun DailyEntryCard(item: TimetableEntry, onClick: () -> Unit) {
    val palette = subjectPaletteFor(item.subjectName)
    Surface(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        color = palette.surface,
        border = BorderStroke(1.dp, palette.border),
    ) {
        Row(
            Modifier.fillMaxWidth().padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Surface(
                shape = RoundedCornerShape(10.dp),
                color = palette.accent.copy(alpha = 0.16f),
            ) {
                Icon(
                    Lucide.BookOpen,
                    contentDescription = null,
                    modifier = Modifier.padding(9.dp).size(17.dp),
                    tint = palette.accent,
                )
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(item.subjectName, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                Text(
                    "${item.className} · ${item.sectionName}  •  ${item.teacherName}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            Icon(Lucide.ArrowRight, null, Modifier.size(15.dp), tint = palette.accent)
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

package com.schooldb.mobile.family

import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.activity.compose.BackHandler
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.automirrored.outlined.Article
import androidx.compose.material.icons.automirrored.outlined.Assignment
import androidx.compose.material.icons.automirrored.outlined.MenuBook
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.PlayCircle
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.Link
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.Quiz
import androidx.compose.material.icons.outlined.RadioButtonUnchecked
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.schooldb.mobile.ui.SchoolDbHeaderAction
import com.schooldb.mobile.ui.WorkspaceCard
import com.schooldb.mobile.ui.WorkspaceFilterChip
import com.schooldb.mobile.ui.WorkspaceListSkeletonCard
import java.time.Instant
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import kotlinx.coroutines.launch

private val LmsIndigo: Color
    @Composable get() = androidx.compose.material3.MaterialTheme.colorScheme.primary
private val LmsGreen = Color(0xFF059669)
private val LmsRed = Color(0xFFDC2626)
private val LmsAmber = Color(0xFFD97706)

private enum class CourseSectionTab(val label: String) {
    LESSONS("Lessons"),
    EXAMS("Online Exams"),
    ASSIGNMENTS("Assignments"),
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LmsTab(
    dashboard: FamilyDashboard,
    student: FamilyStudent,
    onSelectStudent: (String) -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val repository = remember { LmsRepository() }
    val scope = rememberCoroutineScope()

    var courses by remember(student.id) { mutableStateOf<List<LmsCourseCard>>(emptyList()) }
    var coursesLoading by remember(student.id) { mutableStateOf(true) }
    var coursesError by remember(student.id) { mutableStateOf<String?>(null) }

    var selectedCourseId by rememberSaveable(student.id) { mutableStateOf<String?>(null) }
    var courseDetail by remember(student.id, selectedCourseId) { mutableStateOf<LmsCourseDetail?>(null) }
    var detailLoading by remember(student.id, selectedCourseId) { mutableStateOf(false) }
    var detailError by remember(student.id, selectedCourseId) { mutableStateOf<String?>(null) }

    fun loadCourses(forceRefresh: Boolean = false) {
        scope.launch {
            coursesLoading = true
            coursesError = null
            runCatching { repository.listCourses(student.id, forceRefresh = forceRefresh) }
                .onSuccess { courses = it }
                .onFailure { coursesError = it.message ?: "Unable to load courses." }
            coursesLoading = false
        }
    }

    fun loadCourseDetail(courseId: String, forceRefresh: Boolean = false) {
        scope.launch {
            detailLoading = true
            detailError = null
            runCatching { repository.getCourseDetail(student.id, courseId, forceRefresh = forceRefresh) }
                .onSuccess { courseDetail = it }
                .onFailure { detailError = it.message ?: "Unable to open this course." }
            detailLoading = false
        }
    }

    LaunchedEffect(student.id) {
        selectedCourseId = null
        courseDetail = null
        loadCourses(forceRefresh = false)
    }

    LaunchedEffect(student.id, selectedCourseId) {
        val cid = selectedCourseId ?: return@LaunchedEffect
        loadCourseDetail(cid, forceRefresh = false)
    }

    BackHandler(enabled = selectedCourseId != null) {
        selectedCourseId = null
        courseDetail = null
        loadCourses(forceRefresh = true)
    }

    val activeCourseId = selectedCourseId
    if (activeCourseId == null) {
        LmsCourseListView(
            dashboard = dashboard,
            student = student,
            courses = courses,
            loading = coursesLoading,
            error = coursesError,
            onSelectStudent = onSelectStudent,
            onRefresh = { loadCourses(forceRefresh = true) },
            onOpenCourse = { selectedCourseId = it },
            onBack = onBack,
            modifier = modifier,
        )
    } else {
        LmsCourseDetailView(
            studentId = student.id,
            detail = courseDetail,
            loading = detailLoading,
            error = detailError,
            repository = repository,
            onRefresh = { loadCourseDetail(activeCourseId, forceRefresh = true) },
            onBack = {
                selectedCourseId = null
                courseDetail = null
                loadCourses(forceRefresh = true)
            },
            onDetailUpdated = { updated -> courseDetail = updated },
            modifier = modifier,
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun LmsCourseListView(
    dashboard: FamilyDashboard,
    student: FamilyStudent,
    courses: List<LmsCourseCard>,
    loading: Boolean,
    error: String?,
    onSelectStudent: (String) -> Unit,
    onRefresh: () -> Unit,
    onOpenCourse: (String) -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    PullToRefreshBox(
        isRefreshing = loading && courses.isNotEmpty(),
        onRefresh = onRefresh,
        modifier = modifier.fillMaxSize().background(MaterialTheme.colorScheme.background),
    ) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(top = 12.dp, bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                LmsHeaderCard(
                    title = "Courses & LMS",
                    subtitle = listOfNotNull(
                        student.className?.let { "Class $it" },
                        student.sectionName?.let { "Section $it" },
                    ).joinToString(" · ").ifBlank { student.fullName },
                    onBack = onBack,
                    onRefresh = onRefresh,
                    refreshing = loading,
                )
            }

            if (dashboard.students.size > 1) {
                item {
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        items(dashboard.students, key = { it.id }) { item ->
                            WorkspaceFilterChip(
                                selected = item.id == student.id,
                                onClick = { onSelectStudent(item.id) },
                                label = { Text(item.fullName, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                            )
                        }
                    }
                }
            }

            when {
                loading && courses.isEmpty() -> {
                    item {
                        Column(Modifier.padding(horizontal = 16.dp)) {
                            WorkspaceListSkeletonCard(rows = 4)
                        }
                    }
                }
                error != null && courses.isEmpty() -> {
                    item {
                        WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp)) {
                            Column(
                                Modifier.fillMaxWidth().padding(20.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Text(error, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodyMedium)
                                TextButton(onClick = onRefresh) { Text("Try again") }
                            }
                        }
                    }
                }
                courses.isEmpty() -> {
                    item {
                        WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp)) {
                            Row(
                                Modifier.fillMaxWidth().padding(18.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(14.dp),
                            ) {
                                Box(
                                    Modifier.size(44.dp).background(LmsIndigo.copy(alpha = 0.10f), RoundedCornerShape(12.dp)),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Icon(Icons.AutoMirrored.Outlined.MenuBook, contentDescription = null, tint = LmsIndigo, modifier = Modifier.size(22.dp))
                                }
                                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                    Text("No courses published yet", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                    Text(
                                        "Published video lessons, online exams, and assignments for your class will appear here.",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                            }
                        }
                    }
                }
                else -> {
                    items(courses, key = { it.id }) { course ->
                        LmsCourseCardRow(course = course, onClick = { onOpenCourse(course.id) })
                    }
                }
            }
        }
    }
}

@Composable
private fun LmsCourseCardRow(
    course: LmsCourseCard,
    onClick: () -> Unit,
) {
    val progress = (course.progressPercent / 100f).coerceIn(0f, 1f)
    val accent = if (course.progressPercent >= 100) LmsGreen else LmsIndigo
    WorkspaceCard(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp)
            .clickable(onClick = onClick),
    ) {
        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Surface(shape = RoundedCornerShape(8.dp), color = LmsIndigo.copy(alpha = 0.10f)) {
                    Text(
                        text = course.subjectName.uppercase(),
                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                        color = LmsIndigo,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 0.5.sp,
                    )
                }
                Surface(shape = CircleShape, color = accent.copy(alpha = 0.12f)) {
                    Text(
                        text = "${course.progressPercent}%",
                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp),
                        color = accent,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                    )
                }
            }
            Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(
                    course.title,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
                course.description?.let {
                    Text(
                        it,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
            LinearProgressIndicator(
                progress = { progress },
                modifier = Modifier.fillMaxWidth().height(6.dp).clip(CircleShape),
                color = accent,
                trackColor = MaterialTheme.colorScheme.surfaceVariant,
                drawStopIndicator = {},
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    "${course.completedCount}/${course.lessonCount} lessons · ${course.moduleCount} modules",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                course.teacherName?.let {
                    Text(
                        it,
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun LmsCourseDetailView(
    studentId: String,
    detail: LmsCourseDetail?,
    loading: Boolean,
    error: String?,
    repository: LmsRepository,
    onRefresh: () -> Unit,
    onBack: () -> Unit,
    onDetailUpdated: (LmsCourseDetail) -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val contentLock = detail?.contentLockedByExam
    val isContentLocked = contentLock != null
    var activeTab by rememberSaveable(detail?.id) { mutableStateOf(CourseSectionTab.LESSONS) }
    var expandedLessonId by rememberSaveable(detail?.id) { mutableStateOf<String?>(null) }
    var togglingLessonId by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(detail?.id, isContentLocked) {
        if (isContentLocked) {
            activeTab = CourseSectionTab.EXAMS
        }
    }

    BackHandler(enabled = LmsFullscreenOverlay.isActive) {
        LmsFullscreenOverlay.exit()
    }

    DisposableEffect(Unit) {
        onDispose {
            LmsFullscreenOverlay.clearAll()
        }
    }

    LaunchedEffect(detail?.id) {
        if (expandedLessonId == null && detail != null) {
            val firstIncomplete = detail.modules.flatMap { it.lessons }.firstOrNull { !it.completed }
            expandedLessonId = firstIncomplete?.id ?: detail.modules.firstOrNull()?.lessons?.firstOrNull()?.id
        }
    }

    PullToRefreshBox(
        isRefreshing = loading && detail != null,
        onRefresh = onRefresh,
        modifier = modifier.fillMaxSize().background(MaterialTheme.colorScheme.background),
    ) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(top = 12.dp, bottom = 36.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                LmsHeaderCard(
                    title = detail?.title ?: "Course",
                    subtitle = listOfNotNull(
                        detail?.subjectName,
                        detail?.teacherName,
                    ).joinToString(" · "),
                    onBack = onBack,
                    onRefresh = onRefresh,
                    refreshing = loading,
                )
            }

            when {
                loading && detail == null -> {
                    item {
                        Column(Modifier.padding(horizontal = 16.dp)) {
                            WorkspaceListSkeletonCard(rows = 5)
                        }
                    }
                }
                error != null && detail == null -> {
                    item {
                        WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp)) {
                            Column(
                                Modifier.fillMaxWidth().padding(20.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Text(error, color = MaterialTheme.colorScheme.error)
                                TextButton(onClick = onRefresh) { Text("Try again") }
                            }
                        }
                    }
                }
                detail != null -> {
                    item {
                        CourseProgressBanner(detail)
                    }
                    if (contentLock != null) {
                        item {
                            Surface(
                                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp),
                                shape = RoundedCornerShape(14.dp),
                                color = LmsAmber.copy(alpha = 0.12f),
                                border = BorderStroke(1.dp, LmsAmber.copy(alpha = 0.4f)),
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth().padding(14.dp),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                    verticalAlignment = Alignment.Top,
                                ) {
                                    Icon(
                                        Icons.Outlined.Lock,
                                        contentDescription = null,
                                        tint = LmsAmber,
                                        modifier = Modifier.padding(top = 2.dp).size(18.dp),
                                    )
                                    Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                        Text(
                                            "Course videos, PDFs, and files are locked during \"${contentLock.quizTitle}\"",
                                            style = MaterialTheme.typography.labelLarge,
                                            fontWeight = FontWeight.Bold,
                                            color = MaterialTheme.colorScheme.onSurface,
                                        )
                                        Text(
                                            if (contentLock.scheduledEndAt != null) {
                                                "Complete your scheduled exam in Online Exams. Content unlocks after ${formatLmsDateTime(contentLock.scheduledEndAt)}."
                                            } else {
                                                "Complete your scheduled exam in Online Exams. Content unlocks once the exam window closes."
                                            },
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                    }
                                }
                            }
                        }
                    }
                    item {
                        LazyRow(
                            contentPadding = PaddingValues(horizontal = 16.dp),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            items(CourseSectionTab.entries) { section ->
                                val count = when (section) {
                                    CourseSectionTab.LESSONS -> detail.lessonCount
                                    CourseSectionTab.EXAMS -> detail.quizzes.size
                                    CourseSectionTab.ASSIGNMENTS -> detail.assignments.size
                                }
                                val labelText = if (section == CourseSectionTab.LESSONS && isContentLocked) {
                                    "${section.label} (Locked)"
                                } else {
                                    "${section.label} ($count)"
                                }
                                WorkspaceFilterChip(
                                    selected = activeTab == section,
                                    onClick = { activeTab = section },
                                    label = { Text(labelText) },
                                )
                            }
                        }
                    }

                    when (activeTab) {
                        CourseSectionTab.LESSONS -> {
                            if (isContentLocked) {
                                item {
                                    WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp)) {
                                        Column(
                                            Modifier.fillMaxWidth().padding(20.dp),
                                            horizontalAlignment = Alignment.CenterHorizontally,
                                            verticalArrangement = Arrangement.spacedBy(8.dp),
                                        ) {
                                            Icon(
                                                Icons.Outlined.Lock,
                                                contentDescription = null,
                                                tint = LmsAmber,
                                                modifier = Modifier.size(28.dp),
                                            )
                                            Text(
                                                "Lessons, videos, and files are locked",
                                                style = MaterialTheme.typography.titleSmall,
                                                fontWeight = FontWeight.Bold,
                                            )
                                            Text(
                                                "An online exam is currently in progress. Switch to Online Exams to take your exam.",
                                                style = MaterialTheme.typography.bodySmall,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            )
                                            Button(
                                                onClick = { activeTab = CourseSectionTab.EXAMS },
                                                shape = RoundedCornerShape(10.dp),
                                            ) {
                                                Text("Go to Online Exams", fontWeight = FontWeight.SemiBold)
                                            }
                                        }
                                    }
                                }
                            } else if (detail.modules.isEmpty()) {
                                item {
                                    EmptyLmsCard("No lessons yet", "Your teacher has not added lessons to this course yet.")
                                }
                            } else {
                                detail.modules.forEach { module ->
                                    item(key = "mod-${module.id}") {
                                        Column(
                                            Modifier.padding(horizontal = 16.dp, vertical = 2.dp),
                                            verticalArrangement = Arrangement.spacedBy(2.dp),
                                        ) {
                                            Text(module.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                                            module.description?.let {
                                                Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                            }
                                        }
                                    }
                                    items(module.lessons, key = { it.id }) { lesson ->
                                        LmsLessonCard(
                                            lesson = lesson,
                                            expanded = expandedLessonId == lesson.id,
                                            toggling = togglingLessonId == lesson.id,
                                            repository = repository,
                                            onToggleExpand = {
                                                expandedLessonId = if (expandedLessonId == lesson.id) null else lesson.id
                                            },
                                            onToggleComplete = { nextCompleted ->
                                                togglingLessonId = lesson.id
                                                scope.launch {
                                                    runCatching {
                                                        repository.toggleLessonProgress(studentId, lesson.id, nextCompleted)
                                                    }.onSuccess { saved ->
                                                        val updatedModules = detail.modules.map { m ->
                                                            m.copy(
                                                                lessons = m.lessons.map { l ->
                                                                    if (l.id == lesson.id) l.copy(completed = saved) else l
                                                                },
                                                            )
                                                        }
                                                        val completedCount = updatedModules.sumOf { m -> m.lessons.count { it.completed } }
                                                        val pct = if (detail.lessonCount > 0) ((completedCount * 100.0) / detail.lessonCount).toInt() else 0
                                                        onDetailUpdated(
                                                            detail.copy(
                                                                modules = updatedModules,
                                                                completedCount = completedCount,
                                                                progressPercent = pct,
                                                            ),
                                                        )
                                                    }.onFailure { err ->
                                                        Toast.makeText(context, err.message ?: "Failed to update progress", Toast.LENGTH_SHORT).show()
                                                    }
                                                    togglingLessonId = null
                                                }
                                            },
                                        )
                                    }
                                }
                            }
                        }

                        CourseSectionTab.EXAMS -> {
                            if (detail.quizzes.isEmpty()) {
                                item {
                                    EmptyLmsCard("No online exams", "Online quizzes and assessments for this course will appear here.")
                                }
                            } else {
                                items(detail.quizzes, key = { it.id }) { quiz ->
                                    LmsQuizCard(
                                        studentId = studentId,
                                        quiz = quiz,
                                        repository = repository,
                                        onSubmitted = { onRefresh() },
                                    )
                                }
                            }
                        }

                        CourseSectionTab.ASSIGNMENTS -> {
                            if (detail.assignments.isEmpty()) {
                                item {
                                    EmptyLmsCard("No assignments", "Course assignments and teacher feedback will appear here.")
                                }
                            } else {
                                items(detail.assignments, key = { it.id }) { assignment ->
                                    LmsAssignmentCard(
                                        studentId = studentId,
                                        assignment = assignment,
                                        repository = repository,
                                        onSubmitted = { onRefresh() },
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun CourseProgressBanner(detail: LmsCourseDetail) {
    val progress = (detail.progressPercent / 100f).coerceIn(0f, 1f)
    val accent = if (detail.progressPercent >= 100) LmsGreen else LmsIndigo
    WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp)) {
        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("Course progress", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                Text("${detail.completedCount} of ${detail.lessonCount} completed (${detail.progressPercent}%)", style = MaterialTheme.typography.labelMedium, color = accent, fontWeight = FontWeight.Bold)
            }
            LinearProgressIndicator(
                progress = { progress },
                modifier = Modifier.fillMaxWidth().height(7.dp).clip(CircleShape),
                color = accent,
                trackColor = MaterialTheme.colorScheme.surfaceVariant,
                drawStopIndicator = {},
            )
            detail.description?.let {
                Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

@Composable
private fun LmsLessonCard(
    lesson: LmsLessonItem,
    expanded: Boolean,
    toggling: Boolean,
    repository: LmsRepository,
    onToggleExpand: () -> Unit,
    onToggleComplete: (Boolean) -> Unit,
) {
    val context = LocalContext.current
    val typeIcon = when (lesson.type.uppercase()) {
        "VIDEO" -> Icons.Default.PlayCircle
        "RESOURCE" -> Icons.Outlined.Link
        else -> Icons.AutoMirrored.Outlined.Article
    }

    WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp)) {
        Column(Modifier.fillMaxWidth()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable(onClick = onToggleExpand)
                    .padding(14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = (if (lesson.completed) LmsGreen else LmsIndigo).copy(alpha = 0.11f),
                ) {
                    Box(Modifier.size(38.dp), contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = if (lesson.completed) Icons.Default.CheckCircle else typeIcon,
                            contentDescription = null,
                            tint = if (lesson.completed) LmsGreen else LmsIndigo,
                            modifier = Modifier.size(20.dp),
                        )
                    }
                }
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        lesson.title,
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        listOfNotNull(
                            lesson.type.lowercase().replaceFirstChar(Char::uppercase),
                            lesson.durationMinutes?.let { "$it min" },
                            if (lesson.completed) "Completed" else null,
                        ).joinToString(" · "),
                        style = MaterialTheme.typography.bodySmall,
                        color = if (lesson.completed) LmsGreen else MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }

            if (expanded) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f))
                Column(
                    modifier = Modifier.fillMaxWidth().padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    if (!lesson.hlsUrl.isNullOrBlank() || !lesson.videoUrl.isNullOrBlank()) {
                        LmsVideoPlayer(
                            title = lesson.title,
                            videoUrl = lesson.videoUrl,
                            hlsUrl = lesson.hlsUrl,
                            allowExternalVideoLink = lesson.allowExternalVideoLink,
                            repository = repository,
                        )
                    }
                    lesson.content?.takeIf { it.isNotBlank() }?.let { body ->
                        Text(body, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurface)
                    }
                    lesson.resourceUrl?.takeIf { it.isNotBlank() }?.let { resUrl ->
                        OutlinedButton(
                            onClick = {
                                val resolved = repository.resolveMediaUrl(resUrl)
                                runCatching {
                                    context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(resolved)))
                                }.onFailure {
                                    Toast.makeText(context, "Unable to open resource link.", Toast.LENGTH_SHORT).show()
                                }
                            },
                            shape = RoundedCornerShape(10.dp),
                        ) {
                            Icon(Icons.AutoMirrored.Filled.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text(lesson.resourceLabel?.takeIf { it.isNotBlank() } ?: "Open resource")
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.End,
                    ) {
                        Button(
                            onClick = { onToggleComplete(!lesson.completed) },
                            enabled = !toggling,
                            shape = RoundedCornerShape(10.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = if (lesson.completed) MaterialTheme.colorScheme.surfaceVariant else LmsGreen,
                                contentColor = if (lesson.completed) MaterialTheme.colorScheme.onSurface else Color.White,
                            ),
                        ) {
                            if (toggling) {
                                CircularProgressIndicator(Modifier.size(16.dp), strokeWidth = 2.dp)
                                Spacer(Modifier.width(8.dp))
                            } else {
                                Icon(
                                    imageVector = if (lesson.completed) Icons.Outlined.RadioButtonUnchecked else Icons.Outlined.CheckCircle,
                                    contentDescription = null,
                                    modifier = Modifier.size(17.dp),
                                )
                                Spacer(Modifier.width(6.dp))
                            }
                            Text(if (lesson.completed) "Mark incomplete" else "Mark completed", fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun LmsQuizCard(
    studentId: String,
    quiz: LmsQuizItem,
    repository: LmsRepository,
    onSubmitted: () -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var takingQuiz by rememberSaveable(quiz.id) { mutableStateOf(false) }
    var showReview by rememberSaveable(quiz.id) { mutableStateOf(false) }
    var startedAtIso by remember(quiz.id) { mutableStateOf<String?>(null) }
    var starting by remember(quiz.id) { mutableStateOf(false) }
    val selectedAnswers = remember(quiz.id) { mutableStateMapOf<String, Int>() }
    var submitting by remember(quiz.id) { mutableStateOf(false) }
    var latestResult by remember(quiz.id) { mutableStateOf<LmsQuizAttemptResult?>(null) }

    val canAttempt = quiz.scheduleState == "OPEN" && quiz.attemptsUsed < quiz.maxAttempts && quiz.questions.isNotEmpty()
    val reviewItems = latestResult?.review ?: quiz.latestReview

    WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp)) {
        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Surface(shape = RoundedCornerShape(10.dp), color = LmsIndigo.copy(alpha = 0.11f)) {
                    Box(Modifier.size(38.dp), contentAlignment = Alignment.Center) {
                        Icon(Icons.Outlined.Quiz, contentDescription = null, tint = LmsIndigo, modifier = Modifier.size(20.dp))
                    }
                }
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(quiz.title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                    val metaText = if (quiz.questionCount == 0) {
                        listOfNotNull(
                            "Questions not published yet",
                            quiz.timeLimitMinutes?.let { "$it min" },
                            "Pass ${quiz.passingScorePercent}%",
                        ).joinToString(" · ")
                    } else {
                        val qLabel = if (quiz.questionCount == 1) "1 question" else "${quiz.questionCount} questions"
                        listOfNotNull(
                            "$qLabel · ${quiz.totalMarks} marks",
                            quiz.timeLimitMinutes?.let { "$it min" },
                            "Pass ${quiz.passingScorePercent}%",
                        ).joinToString(" · ")
                    }
                    Text(
                        metaText,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                quiz.bestAttempt?.let { best ->
                    val tint = if (best.passed) LmsGreen else LmsRed
                    Surface(shape = CircleShape, color = tint.copy(alpha = 0.12f)) {
                        Text(
                            "${best.percentage}%",
                            modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp),
                            color = tint,
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                        )
                    }
                }
            }

            quiz.instructions?.let {
                Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }

            quiz.scheduledStartAt?.let { startIso ->
                val windowText = buildString {
                    append("Exam window: ")
                    append(formatLmsDateTime(startIso))
                    quiz.scheduledEndAt?.let { endIso ->
                        append(" – ")
                        append(formatLmsDateTime(endIso))
                    }
                }
                Text(
                    windowText,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }

            if (quiz.scheduleState == "UPCOMING" && quiz.scheduledStartAt != null) {
                Text(
                    "Scheduled to start on ${formatLmsDateTime(quiz.scheduledStartAt)}",
                    style = MaterialTheme.typography.labelSmall,
                    color = LmsAmber,
                    fontWeight = FontWeight.SemiBold,
                )
            } else if (quiz.scheduleState == "ENDED" && quiz.scheduledEndAt != null) {
                Text(
                    "Exam window closed on ${formatLmsDateTime(quiz.scheduledEndAt)}",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }

            if (quiz.questionCount == 0) {
                Text(
                    "This exam will open once your teacher adds questions.",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            } else {
                Text(
                    "Attempts used: ${quiz.attemptsUsed} / ${quiz.maxAttempts}",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }

            if (takingQuiz) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f))
                quiz.questions.forEachIndexed { idx, question ->
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            "Q${idx + 1}. ${question.prompt} (${question.marks}m)",
                            style = MaterialTheme.typography.bodyMedium,
                            fontWeight = FontWeight.SemiBold,
                        )
                        question.options.forEachIndexed { optIdx, optionText ->
                            val selected = selectedAnswers[question.id] == optIdx
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(10.dp))
                                    .clickable { selectedAnswers[question.id] = optIdx }
                                    .background(if (selected) LmsIndigo.copy(alpha = 0.08f) else Color.Transparent)
                                    .padding(horizontal = 6.dp, vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                RadioButton(
                                    selected = selected,
                                    onClick = { selectedAnswers[question.id] = optIdx },
                                )
                                Text(optionText, style = MaterialTheme.typography.bodySmall)
                            }
                        }
                    }
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedButton(
                        onClick = { takingQuiz = false },
                        enabled = !submitting,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(10.dp),
                    ) { Text("Cancel") }
                    Button(
                        onClick = {
                            submitting = true
                            scope.launch {
                                runCatching {
                                    repository.submitQuizAttempt(
                                        studentId = studentId,
                                        quizId = quiz.id,
                                        answers = selectedAnswers.toMap(),
                                        startedAtIso = startedAtIso,
                                    )
                                }.onSuccess { res ->
                                    latestResult = res
                                    takingQuiz = false
                                    showReview = true
                                    Toast.makeText(
                                        context,
                                        "Scored ${res.score}/${res.maxScore} (${res.percentage}%)",
                                        Toast.LENGTH_LONG,
                                    ).show()
                                    onSubmitted()
                                }.onFailure { err ->
                                    Toast.makeText(context, err.message ?: "Failed to submit exam", Toast.LENGTH_LONG).show()
                                }
                                submitting = false
                            }
                        },
                        enabled = !submitting && selectedAnswers.size == quiz.questions.size,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(10.dp),
                    ) {
                        if (submitting) {
                            CircularProgressIndicator(Modifier.size(16.dp), strokeWidth = 2.dp, color = Color.White)
                        } else {
                            Text("Submit exam", fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            } else {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    if (canAttempt) {
                        Button(
                            enabled = !starting,
                            onClick = {
                                starting = true
                                scope.launch {
                                    runCatching { repository.startQuizAttempt(studentId, quiz.id) }
                                        .onSuccess { session ->
                                            selectedAnswers.clear()
                                            startedAtIso = session.startedAt
                                            takingQuiz = true
                                        }
                                        .onFailure { err ->
                                            Toast.makeText(
                                                context,
                                                err.message ?: "Could not start exam.",
                                                Toast.LENGTH_SHORT,
                                            ).show()
                                        }
                                    starting = false
                                }
                            },
                            shape = RoundedCornerShape(10.dp),
                        ) {
                            Text(
                                when {
                                    starting -> "Starting..."
                                    quiz.inProgressAttempt != null -> "Resume exam"
                                    quiz.attemptsUsed > 0 -> "Retake exam"
                                    else -> "Start exam"
                                },
                                fontWeight = FontWeight.SemiBold,
                            )
                        }
                    }
                    if (!reviewItems.isNullOrEmpty()) {
                        OutlinedButton(
                            onClick = { showReview = !showReview },
                            shape = RoundedCornerShape(10.dp),
                        ) {
                            Text(if (showReview) "Hide review" else "View answers")
                        }
                    }
                }
            }

            if (showReview && !reviewItems.isNullOrEmpty()) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f))
                reviewItems.forEachIndexed { idx, item ->
                    val tint = if (item.isCorrect) LmsGreen else LmsRed
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(10.dp),
                        color = tint.copy(alpha = 0.06f),
                        border = BorderStroke(1.dp, tint.copy(alpha = 0.22f)),
                    ) {
                        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text("Q${idx + 1}. ${item.prompt}", style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold)
                            val chosen = item.selectedOptionIndex?.let { item.options.getOrNull(it) } ?: "No answer"
                            val correct = item.correctOptionIndex?.let { item.options.getOrNull(it) }
                            Text("Your answer: $chosen", style = MaterialTheme.typography.labelSmall, color = tint, fontWeight = FontWeight.SemiBold)
                            if (!item.isCorrect && correct != null) {
                                Text("Correct answer: $correct", style = MaterialTheme.typography.labelSmall, color = LmsGreen, fontWeight = FontWeight.SemiBold)
                            } else if (item.correctOptionIndex == null) {
                                Text("Answer key hidden", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            item.explanation?.let {
                                Text(it, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun LmsAssignmentCard(
    studentId: String,
    assignment: LmsAssignmentItem,
    repository: LmsRepository,
    onSubmitted: () -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val submission = assignment.submission
    var showForm by rememberSaveable(assignment.id) { mutableStateOf(false) }
    var answerText by rememberSaveable(assignment.id) { mutableStateOf(submission?.content.orEmpty()) }
    var attachmentUrl by rememberSaveable(assignment.id) { mutableStateOf(submission?.attachmentUrl.orEmpty()) }
    var submitting by remember(assignment.id) { mutableStateOf(false) }

    val statusTint = when (submission?.status?.uppercase()) {
        "GRADED", "RETURNED" -> LmsGreen
        "SUBMITTED" -> LmsIndigo
        else -> LmsAmber
    }

    WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp)) {
        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Surface(shape = RoundedCornerShape(10.dp), color = statusTint.copy(alpha = 0.11f)) {
                    Box(Modifier.size(38.dp), contentAlignment = Alignment.Center) {
                        Icon(Icons.AutoMirrored.Outlined.Assignment, contentDescription = null, tint = statusTint, modifier = Modifier.size(20.dp))
                    }
                }
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(assignment.title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                    Text(
                        listOfNotNull(
                            "Max ${assignment.maxScore} marks",
                            assignment.dueAt?.let { "Due ${formatLmsDate(it)}" },
                        ).joinToString(" · "),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                Surface(shape = CircleShape, color = statusTint.copy(alpha = 0.12f)) {
                    Text(
                        submission?.status?.lowercase()?.replaceFirstChar(Char::uppercase) ?: "Pending",
                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp),
                        color = statusTint,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                    )
                }
            }

            assignment.instructions?.let {
                Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }

            if (submission != null) {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(10.dp),
                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f),
                ) {
                    Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text("Submitted ${formatLmsDate(submission.submittedAt)}", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        submission.score?.let {
                            Text("Score: $it / ${assignment.maxScore}", style = MaterialTheme.typography.titleSmall, color = LmsGreen, fontWeight = FontWeight.Bold)
                        }
                        submission.feedback?.let {
                            Text("Feedback: $it", style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }
            }

            if (showForm) {
                OutlinedTextField(
                    value = answerText,
                    onValueChange = { answerText = it },
                    label = { Text("Your answer") },
                    minLines = 3,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                )
                OutlinedTextField(
                    value = attachmentUrl,
                    onValueChange = { attachmentUrl = it },
                    label = { Text("Link / document URL (optional)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                )
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedButton(
                        onClick = { showForm = false },
                        enabled = !submitting,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(10.dp),
                    ) { Text("Cancel") }
                    Button(
                        onClick = {
                            submitting = true
                            scope.launch {
                                runCatching {
                                    repository.submitAssignment(
                                        studentId = studentId,
                                        assignmentId = assignment.id,
                                        content = answerText,
                                        attachmentUrl = attachmentUrl.takeIf { it.isNotBlank() },
                                    )
                                }.onSuccess {
                                    showForm = false
                                    Toast.makeText(context, "Assignment submitted", Toast.LENGTH_SHORT).show()
                                    onSubmitted()
                                }.onFailure { err ->
                                    Toast.makeText(context, err.message ?: "Unable to submit assignment", Toast.LENGTH_LONG).show()
                                }
                                submitting = false
                            }
                        },
                        enabled = !submitting && (answerText.isNotBlank() || attachmentUrl.isNotBlank()),
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(10.dp),
                    ) {
                        if (submitting) {
                            CircularProgressIndicator(Modifier.size(16.dp), strokeWidth = 2.dp, color = Color.White)
                        } else {
                            Text("Submit", fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            } else if (submission?.status != "GRADED") {
                OutlinedButton(
                    onClick = { showForm = true },
                    shape = RoundedCornerShape(10.dp),
                ) {
                    Text(if (submission == null) "Submit assignment" else "Update submission")
                }
            }
        }
    }
}

@Composable
private fun LmsHeaderCard(
    title: String,
    subtitle: String,
    onBack: () -> Unit,
    onRefresh: () -> Unit,
    refreshing: Boolean,
    showBack: Boolean = false,
) {
    if (title.equals("Courses & LMS", ignoreCase = true) && !showBack) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 2.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Text(
                subtitle,
                modifier = Modifier.weight(1f),
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.Medium,
                color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.80f),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            SchoolDbHeaderAction(onClick = onRefresh, enabled = !refreshing) {
                Icon(Icons.Default.Refresh, contentDescription = "Refresh", modifier = Modifier.size(20.dp))
            }
        }
        return
    }
    WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            if (showBack) {
                SchoolDbHeaderAction(onClick = onBack, modifier = Modifier.size(40.dp)) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", modifier = Modifier.size(19.dp))
                }
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(1.dp)) {
                Text(
                    title,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                if (subtitle.isNotBlank()) {
                    Text(
                        subtitle,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
            SchoolDbHeaderAction(onClick = onRefresh, enabled = !refreshing) {
                Icon(Icons.Default.Refresh, contentDescription = "Refresh", modifier = Modifier.size(20.dp))
            }
        }
    }
}

@Composable
private fun EmptyLmsCard(title: String, detail: String) {
    WorkspaceCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp)) {
        Column(Modifier.fillMaxWidth().padding(18.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
            Text(detail, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

private fun formatLmsDate(iso: String): String =
    runCatching { OffsetDateTime.parse(iso).format(DateTimeFormatter.ofPattern("d MMM yyyy")) }
        .getOrDefault(iso.take(10))

private fun formatLmsDateTime(iso: String): String =
    runCatching {
        OffsetDateTime.parse(iso)
            .atZoneSameInstant(java.time.ZoneId.systemDefault())
            .format(DateTimeFormatter.ofPattern("d MMM yyyy, h:mm a"))
    }.getOrDefault(formatLmsDate(iso))

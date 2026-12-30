package com.schooldb.mobile.teacher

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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Assessment
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.Groups
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.composables.icons.lucide.ArrowLeft
import com.composables.icons.lucide.BookOpenCheck
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.RefreshCw
import com.schooldb.mobile.ui.SchoolDbHeaderAction
import com.schooldb.mobile.ui.WorkspaceCard
import com.schooldb.mobile.ui.WorkspaceFilterChip
import com.schooldb.mobile.ui.WorkspaceListSkeletonCard
import com.schooldb.mobile.ui.WorkspacePageHeader

private val ResultsIndigo: Color
    @Composable get() = MaterialTheme.colorScheme.primary
private val ResultsSlate900: Color
    @Composable get() = MaterialTheme.colorScheme.onSurface
private val ResultsSlate600: Color
    @Composable get() = MaterialTheme.colorScheme.onSurfaceVariant
private val ResultsSlate500: Color
    @Composable get() = MaterialTheme.colorScheme.onSurfaceVariant

@Composable
fun ResultsScreen(
    onBack: () -> Unit,
    canEnterMarks: Boolean,
    viewModel: ResultsViewModel = viewModel(),
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val snackbar = remember { SnackbarHostState() }
    BackHandler {
        if (state.sheet != null) viewModel.closeSheet() else onBack()
    }

    LaunchedEffect(state.message) {
        state.message?.let {
            snackbar.showSnackbar(it)
            viewModel.clearMessage()
        }
    }

    val sheet = state.sheet
    if (sheet == null) {
        ResultsScheduleList(
            state = state,
            snackbar = snackbar,
            onBack = onBack,
            onRefresh = viewModel::refresh,
            onOpen = viewModel::open,
        )
    } else {
        MarksEntryScreen(
            state = state,
            sheet = sheet,
            snackbar = snackbar,
            onBack = viewModel::closeSheet,
            onMarksChange = viewModel::setMarks,
            onStatusChange = viewModel::setStatus,
            onSave = viewModel::save,
            canEnterMarks = canEnterMarks,
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ResultsScheduleList(
    state: ResultsUiState,
    snackbar: SnackbarHostState,
    onBack: () -> Unit,
    onRefresh: () -> Unit,
    onOpen: (ResultSchedule) -> Unit,
) {
    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        snackbarHost = { SnackbarHost(snackbar) },
        topBar = {
            WorkspacePageHeader(
                navigationIcon = {
                    SchoolDbHeaderAction(onClick = onBack) {
                        Icon(Lucide.ArrowLeft, contentDescription = "Back", modifier = Modifier.size(20.dp))
                    }
                },
                title = {
                    Column {
                        Text("Results & Marks", style = MaterialTheme.typography.headlineSmall)
                        Text(
                            "Choose an exam schedule",
                            style = MaterialTheme.typography.bodySmall,
                            color = ResultsSlate500,
                        )
                    }
                },
                actions = {
                    SchoolDbHeaderAction(onClick = onRefresh, enabled = !state.loading) {
                        Icon(Lucide.RefreshCw, contentDescription = "Refresh", modifier = Modifier.size(20.dp))
                    }
                },
            )
        },
    ) { padding ->
        when {
            state.loading && state.schedules.isEmpty() -> Column(
                modifier = Modifier.fillMaxSize().padding(padding).padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) { WorkspaceListSkeletonCard(rows = 4) }

            state.error != null && state.schedules.isEmpty() -> ResultsError(
                message = state.error,
                modifier = Modifier.fillMaxSize().padding(padding),
                onRetry = onRefresh,
            )

            else -> PullToRefreshBox(
                isRefreshing = state.loading,
                onRefresh = onRefresh,
                modifier = Modifier.fillMaxSize().padding(padding),
            ) {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                if (state.error != null) {
                    item { ResultsInfoCard("Update failed", state.error) }
                }
                if (state.schedules.isEmpty()) {
                    item {
                        ResultsInfoCard(
                            "No exam schedules",
                            "No exam schedules are available for your assigned classes and subjects.",
                        )
                    }
                } else {
                    item {
                        Text(
                            "EXAM SCHEDULES",
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 1.2.sp,
                            color = ResultsIndigo,
                        )
                    }
                    items(
                        items = state.schedules,
                        key = { "${it.id}:${it.sectionId}" },
                    ) { schedule ->
                        ScheduleCard(schedule = schedule, onClick = { onOpen(schedule) })
                    }
                }
            }
            }
        }
    }
}

@Composable
private fun ScheduleCard(schedule: ResultSchedule, onClick: () -> Unit) {
    val badgeTint = if (schedule.editable) Color(0xFF059669) else ResultsSlate500
    WorkspaceCard(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onClick),
    ) {
        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Surface(
                    modifier = Modifier.size(42.dp),
                    shape = RoundedCornerShape(12.dp),
                    color = ResultsIndigo.copy(alpha = 0.11f),
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(Icons.Outlined.Assessment, contentDescription = null, tint = ResultsIndigo, modifier = Modifier.size(20.dp))
                    }
                }
                Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                    Text(
                        schedule.examName,
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                        color = ResultsSlate900,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Spacer(Modifier.height(2.dp))
                    Text(
                        schedule.subjectName,
                        style = MaterialTheme.typography.bodySmall,
                        color = ResultsSlate600,
                    )
                }
                Surface(
                    shape = CircleShape,
                    color = badgeTint.copy(alpha = 0.12f),
                ) {
                    Text(
                        if (schedule.editable) "ENTRY OPEN" else "VIEW ONLY",
                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = badgeTint,
                    )
                }
            }
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                ResultMeta(Icons.Outlined.Groups, schedule.classLabel)
                ResultMeta(Icons.Outlined.CalendarMonth, schedule.examDate)
                Surface(
                    shape = CircleShape,
                    color = MaterialTheme.colorScheme.surfaceContainerLow,
                ) {
                    Text(
                        "Max ${schedule.maxMarks.displayNumber()}",
                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                        style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                        fontWeight = FontWeight.SemiBold,
                        color = ResultsSlate600,
                    )
                }
            }
        }
    }
}

@Composable
private fun ResultMeta(icon: androidx.compose.ui.graphics.vector.ImageVector, text: String) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Icon(icon, contentDescription = null, modifier = Modifier.size(15.dp), tint = ResultsSlate500)
        Spacer(Modifier.width(5.dp))
        Text(text, style = MaterialTheme.typography.bodySmall, color = ResultsSlate500)
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun MarksEntryScreen(
    state: ResultsUiState,
    sheet: ResultSheet,
    snackbar: SnackbarHostState,
    onBack: () -> Unit,
    onMarksChange: (String, String) -> Unit,
    onStatusChange: (String, String) -> Unit,
    onSave: () -> Unit,
    canEnterMarks: Boolean,
) {
    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        snackbarHost = { SnackbarHost(snackbar) },
        topBar = {
            WorkspacePageHeader(
                navigationIcon = {
                    SchoolDbHeaderAction(onClick = onBack, enabled = !state.saving) {
                        Icon(Lucide.ArrowLeft, contentDescription = "Back", modifier = Modifier.size(20.dp))
                    }
                },
                title = {
                    Column {
                        Text(
                            sheet.schedule.examName,
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Text(
                            "${sheet.schedule.classLabel} · ${sheet.schedule.subjectName}",
                            style = MaterialTheme.typography.bodySmall,
                            color = ResultsSlate500,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                },
                actions = {
                    if (sheet.schedule.editable && canEnterMarks) {
                        TextButton(onClick = onSave, enabled = !state.saving) {
                            Text(if (state.saving) "Saving…" else "Save", fontWeight = FontWeight.Bold)
                        }
                    }
                },
            )
        },
    ) { padding ->
        if (state.loading) {
            Column(
                Modifier.fillMaxSize().padding(padding).padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                WorkspaceListSkeletonCard(rows = 5)
            }
            return@Scaffold
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            item { MarksSummaryCard(sheet) }
            if (sheet.schedule.editable && !canEnterMarks) {
                item {
                    ResultsInfoCard(
                        "Read-only access",
                        "Marks entry is disabled for your teacher account. Results are read-only.",
                    )
                }
            }
            if (state.error != null) {
                item { ResultsInfoCard("Couldn’t save marks", state.error) }
            }
            if (sheet.students.isEmpty()) {
                item {
                    ResultsInfoCard(
                        "No students",
                        "There are no active students in this class and section.",
                    )
                }
            } else {
                items(sheet.students, key = { it.enrollmentId }) { student ->
                    MarkStudentCard(
                        student = student,
                        maxMarks = sheet.schedule.maxMarks,
                        editable = sheet.schedule.editable && canEnterMarks && !state.saving,
                        onMarksChange = { onMarksChange(student.enrollmentId, it) },
                        onStatusChange = { onStatusChange(student.enrollmentId, it) },
                    )
                }
                if (sheet.schedule.editable && canEnterMarks) {
                    item {
                        Spacer(Modifier.height(4.dp))
                        Button(
                            onClick = onSave,
                            enabled = !state.saving,
                            modifier = Modifier.fillMaxWidth().height(50.dp),
                            shape = RoundedCornerShape(12.dp),
                        ) {
                            if (state.saving) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(20.dp),
                                    strokeWidth = 2.dp,
                                    color = MaterialTheme.colorScheme.onPrimary,
                                )
                                Spacer(Modifier.width(8.dp))
                            }
                            Text(if (state.saving) "Saving marks…" else "Save all marks", fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun MarksSummaryCard(sheet: ResultSheet) {
    val accent = ResultsIndigo
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(0.75.dp, MaterialTheme.colorScheme.outlineVariant),
        shadowElevation = 1.dp,
        tonalElevation = 0.dp,
    ) {
        Row(
            Modifier.fillMaxWidth().padding(15.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Surface(
                modifier = Modifier.size(40.dp),
                shape = RoundedCornerShape(11.dp),
                color = accent.copy(alpha = 0.14f),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(Lucide.BookOpenCheck, null, Modifier.size(19.dp), tint = accent)
                }
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    "${sheet.students.size} students · Maximum ${sheet.schedule.maxMarks.displayNumber()}",
                    style = MaterialTheme.typography.titleSmall.copy(fontFeatureSettings = "tnum"),
                    fontWeight = FontWeight.Bold,
                    color = ResultsSlate900,
                )
                Text(
                    sheet.schedule.passMarks?.let { "Pass mark ${it.displayNumber()}" }
                        ?: "No pass mark configured",
                    style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
                    color = ResultsSlate500,
                )
                if (!sheet.schedule.editable) {
                    Text(
                        "This exam is complete. Marks are view-only.",
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.SemiBold,
                        color = accent,
                    )
                }
            }
        }
    }
}

@Composable
private fun MarkStudentCard(
    student: ResultStudent,
    maxMarks: Double,
    editable: Boolean,
    onMarksChange: (String) -> Unit,
    onStatusChange: (String) -> Unit,
) {
    WorkspaceCard(modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier.size(38.dp).background(ResultsIndigo.copy(alpha = 0.11f), CircleShape),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        student.fullName.trim().firstOrNull()?.uppercase() ?: "S",
                        fontWeight = FontWeight.Bold,
                        color = ResultsIndigo,
                    )
                }
                Column(Modifier.weight(1f).padding(horizontal = 11.dp)) {
                    Text(
                        student.fullName,
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.SemiBold,
                        color = ResultsSlate900,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        "${student.rollNo?.let { "Roll $it · " }.orEmpty()}Adm. ${student.admissionNo}",
                        style = MaterialTheme.typography.labelSmall,
                        color = ResultsSlate500,
                    )
                }
                OutlinedTextField(
                    value = student.marks,
                    onValueChange = onMarksChange,
                    modifier = Modifier.width(96.dp),
                    enabled = editable && student.status == "PRESENT",
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    label = { Text("/${maxMarks.displayNumber()}") },
                    keyboardOptions = KeyboardOptions(
                        keyboardType = KeyboardType.Decimal,
                        imeAction = ImeAction.Next,
                    ),
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                WorkspaceFilterChip(
                    selected = student.status == "PRESENT",
                    onClick = { onStatusChange("PRESENT") },
                    enabled = editable,
                    label = { Text("Present") },
                )
                WorkspaceFilterChip(
                    selected = student.status == "ABSENT",
                    onClick = { onStatusChange("ABSENT") },
                    enabled = editable,
                    label = { Text("Absent") },
                )
                WorkspaceFilterChip(
                    selected = student.status == "EXEMPTED",
                    onClick = { onStatusChange("EXEMPTED") },
                    enabled = editable,
                    label = { Text("Exempt") },
                )
            }
        }
    }
}

@Composable
private fun ResultsInfoCard(title: String, message: String) {
    WorkspaceCard(modifier = Modifier.fillMaxWidth()) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(22.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Surface(
                modifier = Modifier.size(44.dp),
                shape = RoundedCornerShape(12.dp),
                color = ResultsIndigo.copy(alpha = 0.11f),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(Lucide.BookOpenCheck, null, Modifier.size(21.dp), tint = ResultsIndigo)
                }
            }
            Spacer(Modifier.height(10.dp))
            Text(title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(4.dp))
            Text(message, style = MaterialTheme.typography.bodySmall, color = ResultsSlate600, textAlign = TextAlign.Center)
        }
    }
}

@Composable
private fun ResultsError(message: String, modifier: Modifier, onRetry: () -> Unit) {
    Box(modifier.padding(16.dp), contentAlignment = Alignment.Center) {
        WorkspaceCard(Modifier.fillMaxWidth()) {
            Column(
                modifier = Modifier.fillMaxWidth().padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Surface(
                    modifier = Modifier.size(44.dp),
                    shape = RoundedCornerShape(12.dp),
                    color = MaterialTheme.colorScheme.error.copy(alpha = 0.11f),
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(Lucide.BookOpenCheck, null, Modifier.size(22.dp), tint = MaterialTheme.colorScheme.error)
                    }
                }
                Spacer(Modifier.height(12.dp))
                Text("Couldn’t load results", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(4.dp))
                Text(message, style = MaterialTheme.typography.bodySmall, color = ResultsSlate500, textAlign = TextAlign.Center)
                Spacer(Modifier.height(16.dp))
                Button(
                    onClick = onRetry,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.height(46.dp),
                ) { Text("Try again", fontWeight = FontWeight.SemiBold) }
            }
        }
    }
}

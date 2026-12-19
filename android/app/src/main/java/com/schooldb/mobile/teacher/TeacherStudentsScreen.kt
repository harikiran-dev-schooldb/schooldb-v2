package com.schooldb.mobile.teacher

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.People
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.composables.icons.lucide.ArrowLeft
import com.composables.icons.lucide.ChevronRight
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.ShieldCheck
import com.composables.icons.lucide.Users
import com.schooldb.mobile.privacy.ProtectedContactPanel
import com.schooldb.mobile.ui.SchoolDbHeaderAction
import com.schooldb.mobile.ui.StudentAvatar
import com.schooldb.mobile.ui.WorkspaceCard
import com.schooldb.mobile.ui.WorkspacePageHeader
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

private val StudentsIndigo: Color
    @Composable get() = MaterialTheme.colorScheme.primary
private val StudentsSlate900: Color
    @Composable get() = MaterialTheme.colorScheme.onSurface
private val StudentsSlate600: Color
    @Composable get() = MaterialTheme.colorScheme.onSurfaceVariant
private val StudentsSlate500: Color
    @Composable get() = MaterialTheme.colorScheme.onSurfaceVariant
private val StudentsSlate200: Color
    @Composable get() = MaterialTheme.colorScheme.outlineVariant

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TeacherStudentsScreen(
    dashboard: TeacherDashboard,
    onBack: () -> Unit,
) {
    val groups = remember(dashboard.studentGroups) {
        dashboard.studentGroups.sortedWith(
            compareBy<TeacherStudentGroup>(
                { it.className },
                { it.sectionName },
            ),
        )
    }

    var selectedKey by rememberSaveable {
        mutableStateOf(
            groups.firstOrNull()?.let {
                "${it.classId}:${it.sectionId}"
            },
        )
    }

    val selected = groups.firstOrNull {
        "${it.classId}:${it.sectionId}" == selectedKey
    } ?: groups.firstOrNull()

    var query by rememberSaveable {
        mutableStateOf("")
    }
    var selectedStudent by remember { mutableStateOf<TeacherStudent?>(null) }
    BackHandler {
        if (selectedStudent != null) selectedStudent = null else onBack()
    }

    val students = selected?.students.orEmpty()
    val filteredStudents = remember(students, query) {
        val value = query.trim()
        if (value.isBlank()) {
            students
        } else {
            students.filter {
                it.fullName.contains(value, ignoreCase = true) ||
                    it.admissionNo.contains(value, ignoreCase = true) ||
                    (it.rollNo?.toString()?.contains(value) == true) ||
                    (it.parentName?.contains(value, ignoreCase = true) == true) ||
                    (it.mobileNumber?.contains(value, ignoreCase = true) == true)
            }
        }
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            WorkspacePageHeader(
                navigationIcon = {
                    SchoolDbHeaderAction(onClick = onBack) {
                        Icon(Lucide.ArrowLeft, contentDescription = "Back", modifier = Modifier.size(20.dp))
                    }
                },
                title = {
                    Column {
                        Text("My Students", style = MaterialTheme.typography.headlineSmall)
                        Text(
                            dashboard.schoolName,
                            style = MaterialTheme.typography.bodySmall,
                            color = StudentsSlate500,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                },
            )
        },
    ) { padding ->
        if (groups.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding)
                    .padding(16.dp),
            ) {
                EmptyStudentsCard(
                    title = "No assigned classes",
                    message = "No active class or section allocation is available for this teacher.",
                )
            }
            return@Scaffold
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 10.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Text(
                    text = "ASSIGNED CLASSES",
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 1.2.sp,
                    color = StudentsIndigo,
                )

                LazyRow(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    contentPadding = PaddingValues(end = 8.dp),
                ) {
                    items(
                        items = groups,
                        key = { "${it.classId}:${it.sectionId}" },
                    ) { group ->
                        val active = selected?.let {
                            group.classId == it.classId &&
                                group.sectionId == it.sectionId
                        } ?: false

                        Surface(
                            onClick = {
                                selectedKey = "${group.classId}:${group.sectionId}"
                                query = ""
                            },
                            shape = RoundedCornerShape(12.dp),
                            color = if (active) StudentsIndigo.copy(alpha = 0.10f) else MaterialTheme.colorScheme.surface,
                            border = BorderStroke(
                                width = 1.dp,
                                color = if (active) StudentsIndigo else StudentsSlate200,
                            ),
                            shadowElevation = 0.dp,
                            tonalElevation = 0.dp,
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 13.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(7.dp),
                            ) {
                                Icon(
                                    imageVector = Lucide.Users,
                                    contentDescription = null,
                                    modifier = Modifier.size(16.dp),
                                    tint = if (active) StudentsIndigo else StudentsSlate500,
                                )
                                Text(
                                    text = "${group.className} · ${group.sectionName}",
                                    style = MaterialTheme.typography.labelLarge,
                                    fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                                    color = if (active) StudentsIndigo else StudentsSlate900,
                                )
                            }
                        }
                    }
                }

                selected?.let { group ->
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        color = StudentsIndigo.copy(alpha = 0.08f),
                        border = BorderStroke(1.dp, StudentsIndigo.copy(alpha = 0.22f)),
                        shadowElevation = 0.dp,
                        tonalElevation = 0.dp,
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Surface(
                                modifier = Modifier.size(40.dp),
                                shape = RoundedCornerShape(11.dp),
                                color = StudentsIndigo.copy(alpha = 0.14f),
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(Lucide.Users, contentDescription = null, tint = StudentsIndigo, modifier = Modifier.size(19.dp))
                                }
                            }
                            Column(modifier = Modifier.weight(1f).padding(start = 12.dp)) {
                                Text(
                                    text = "${group.className} · Section ${group.sectionName}",
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = StudentsSlate900,
                                )
                                Text(
                                    text = "${students.size} active student${if (students.size == 1) "" else "s"}",
                                    style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
                                    color = StudentsSlate500,
                                )
                            }
                        }
                    }
                }

                OutlinedTextField(
                    value = query,
                    onValueChange = { query = it },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    leadingIcon = {
                        Icon(
                            imageVector = Icons.Outlined.Search,
                            contentDescription = null,
                        )
                    },
                    placeholder = {
                        Text("Search student, parent, admission or mobile")
                    },
                    shape = RoundedCornerShape(14.dp),
                )
            }

            if (filteredStudents.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f)
                        .padding(horizontal = 16.dp),
                ) {
                    EmptyStudentsCard(
                        title = if (query.isBlank()) "No students" else "No matching students",
                        message = if (query.isBlank()) {
                            "There are no active students in this class and section."
                        } else {
                            "Try another name, admission number or roll number."
                        },
                    )
                }
            } else {
                LazyColumn(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f),
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 2.dp, bottom = 28.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    items(
                        items = filteredStudents,
                        key = { it.enrollmentId },
                    ) { student ->
                        StudentRow(student, onClick = { selectedStudent = student })
                    }
                }
            }
        }
    }

    selectedStudent?.let { student ->
        StudentDetailSheet(
            student = student,
            group = selected,
            onDismiss = { selectedStudent = null },
        )
    }
}

@Composable
private fun StudentRow(
    student: TeacherStudent,
    onClick: () -> Unit,
) {
    WorkspaceCard(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onClick),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 13.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            StudentAvatar(
                name = student.fullName,
                imageUrl = student.imageUrl,
                size = 44.dp,
            )

            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(horizontal = 12.dp),
            ) {
                Text(
                    text = student.fullName,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.SemiBold,
                    color = StudentsSlate900,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = "Adm. ${student.admissionNo}",
                    style = MaterialTheme.typography.bodySmall,
                    color = StudentsSlate500,
                )
            }

            Surface(
                shape = CircleShape,
                color = MaterialTheme.colorScheme.surfaceContainerLow,
            ) {
                Text(
                    text = student.rollNo?.let { "Roll $it" } ?: "—",
                    modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                    style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                    fontWeight = FontWeight.SemiBold,
                    color = StudentsSlate600,
                )
            }
            Spacer(Modifier.size(6.dp))
            Icon(
                imageVector = Lucide.ChevronRight,
                contentDescription = null,
                modifier = Modifier.size(16.dp),
                tint = StudentsSlate500,
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun StudentDetailSheet(
    student: TeacherStudent,
    group: TeacherStudentGroup?,
    onDismiss: () -> Unit,
) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = MaterialTheme.colorScheme.surface,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(start = 20.dp, end = 20.dp, bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                StudentAvatar(
                    name = student.fullName,
                    imageUrl = student.imageUrl,
                    size = 64.dp,
                )
                Column(Modifier.weight(1f).padding(start = 14.dp, end = 8.dp)) {
                    Text(
                        text = student.fullName,
                        color = StudentsSlate900,
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                    )
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = group?.let { "${it.className} · Section ${it.sectionName}" }
                            ?: "Current class unavailable",
                        color = StudentsSlate500,
                        style = MaterialTheme.typography.bodySmall,
                    )
                }
                Surface(
                    shape = CircleShape,
                    color = StudentsIndigo.copy(alpha = 0.12f),
                ) {
                    Text(
                        text = student.status.replace('_', ' '),
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                        color = StudentsIndigo,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                    )
                }
            }

            WorkspaceCard(Modifier.fillMaxWidth()) {
                Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 4.dp)) {
                    StudentDetailRow("Admission number", student.admissionNo.ifBlank { "Not available" })
                    HorizontalDivider(color = StudentsSlate200.copy(alpha = 0.7f))
                    StudentDetailRow("Roll number", student.rollNo?.toString() ?: "Not assigned")
                    HorizontalDivider(color = StudentsSlate200.copy(alpha = 0.7f))
                    StudentDetailRow("Date of birth", student.dateOfBirth?.let(::formatBirthDate) ?: "Not available")
                    HorizontalDivider(color = StudentsSlate200.copy(alpha = 0.7f))
                    if (student.contactPrivacyPreview) {
                        Box(Modifier.padding(vertical = 8.dp)) {
                            ProtectedContactPanel(student.studentId, compact = true)
                        }
                    } else {
                        StudentDetailRow("Mobile number", student.mobileNumber ?: "Not available")
                    }
                    HorizontalDivider(color = StudentsSlate200.copy(alpha = 0.7f))
                    StudentDetailRow("Parent / guardian", student.parentName ?: "Not available")
                    HorizontalDivider(color = StudentsSlate200.copy(alpha = 0.7f))
                    StudentDetailRow(
                        "Class & section",
                        group?.let { "${it.className} · ${it.sectionName}" } ?: "Not available",
                    )
                }
            }

            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp),
                color = StudentsIndigo.copy(alpha = 0.08f),
                border = BorderStroke(1.dp, StudentsIndigo.copy(alpha = 0.20f)),
                shadowElevation = 0.dp,
                tonalElevation = 0.dp,
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Icon(Lucide.ShieldCheck, null, Modifier.size(18.dp), tint = StudentsIndigo)
                    Text(
                        text = "Only school-approved student information is shown here.",
                        color = StudentsSlate600,
                        style = MaterialTheme.typography.bodySmall,
                    )
                }
            }
        }
    }
}

@Composable
private fun StudentDetailRow(label: String, value: String) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 13.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, Modifier.weight(1f), color = StudentsSlate500, style = MaterialTheme.typography.bodySmall)
        Text(value, color = StudentsSlate900, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
    }
}

private fun formatBirthDate(value: String) = runCatching {
    LocalDate.parse(value.take(10)).format(
        DateTimeFormatter.ofPattern("dd MMMM yyyy", Locale.ENGLISH),
    )
}.getOrDefault(value.take(10))

@Composable
private fun EmptyStudentsCard(
    title: String,
    message: String,
) {
    WorkspaceCard(modifier = Modifier.fillMaxWidth()) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Surface(
                modifier = Modifier.size(44.dp),
                shape = RoundedCornerShape(12.dp),
                color = StudentsIndigo.copy(alpha = 0.11f),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = Icons.Outlined.People,
                        contentDescription = null,
                        tint = StudentsIndigo,
                        modifier = Modifier.size(22.dp),
                    )
                }
            }
            Spacer(modifier = Modifier.height(10.dp))
            Text(
                text = title,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold,
                color = StudentsSlate900,
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = message,
                style = MaterialTheme.typography.bodySmall,
                color = StudentsSlate500,
                textAlign = TextAlign.Center,
            )
        }
    }
}

package com.schooldb.mobile.teacher

import com.schooldb.mobile.ui.WorkspacePanel
import com.schooldb.mobile.privacy.ProtectedContactPanel
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll

import androidx.activity.compose.BackHandler

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.outlined.People
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import com.schooldb.mobile.ui.theme.WebTopAppBar as TopAppBar
import androidx.compose.material3.TopAppBarDefaults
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.schooldb.mobile.ui.StudentAvatar
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

private val StudentsIndigo: Color
    @Composable get() = MaterialTheme.colorScheme.primary
private val StudentsIndigoSoft: Color
    @Composable get() = MaterialTheme.colorScheme.primaryContainer
private val StudentsSlate900: Color
    @Composable get() = MaterialTheme.colorScheme.onSurface
private val StudentsSlate600: Color
    @Composable get() = MaterialTheme.colorScheme.onSurfaceVariant
private val StudentsSlate500: Color
    @Composable get() = MaterialTheme.colorScheme.onSurfaceVariant
private val StudentsSlate300: Color
    @Composable get() = MaterialTheme.colorScheme.outline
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
            TopAppBar(
                title = {
                    Column {
                        Text(
                            text = "My Students",
                            fontWeight = FontWeight.Bold,
                            color = StudentsSlate900,
                        )
                        Text(
                            text = dashboard.schoolName,
                            style = MaterialTheme.typography.labelMedium,
                            color = StudentsSlate500,
                        )
                    }
                },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "Back",
                            tint = StudentsSlate900,
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = MaterialTheme.colorScheme.background,
                ),
            )
        },
    ) { padding ->
        if (groups.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding)
                    .padding(18.dp),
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
                    .padding(
                        start = 18.dp,
                        end = 18.dp,
                        top = 12.dp,
                        bottom = 10.dp,
                    ),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Text(
                    text = "ASSIGNED CLASSES",
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 1.3.sp,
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

                        WorkspacePanel(
                            onClick = {
                                selectedKey = "${group.classId}:${group.sectionId}"
                                query = ""
                            },
                            shape = MaterialTheme.shapes.large,
                            colors = CardDefaults.cardColors(
                                containerColor = if (active) {
                                    StudentsIndigoSoft
                                } else {
                                    Color.White
                                },
                            ),
                            border = BorderStroke(
                                width = 1.dp,
                                color = if (active) {
                                    StudentsIndigo
                                } else {
                                    StudentsSlate200
                                },
                            ),
                        ) {
                            Row(
                                modifier = Modifier.padding(
                                    horizontal = 14.dp,
                                    vertical = 11.dp,
                                ),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Icon(
                                    imageVector = Icons.Outlined.People,
                                    contentDescription = null,
                                    modifier = Modifier.size(18.dp),
                                    tint = if (active) {
                                        StudentsIndigo
                                    } else {
                                        StudentsSlate500
                                    },
                                )
                                Text(
                                    text = "${group.className} · ${group.sectionName}",
                                    modifier = Modifier.padding(start = 7.dp),
                                    fontSize = 13.sp,
                                    fontWeight = if (active) {
                                        FontWeight.SemiBold
                                    } else {
                                        FontWeight.Medium
                                    },
                                    color = StudentsSlate900,
                                )
                            }
                        }
                    }
                }

                selected?.let { group ->
                    WorkspacePanel(
                        modifier = Modifier.fillMaxWidth(),
                        shape = MaterialTheme.shapes.large,
                        colors = CardDefaults.cardColors(
                            containerColor = StudentsIndigoSoft,
                        ),
                        border = BorderStroke(
                            width = 1.dp,
                            color = StudentsIndigo.copy(alpha = 0.25f),
                        ),
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.People,
                                contentDescription = null,
                                tint = StudentsIndigo,
                            )
                            Column(
                                modifier = Modifier.padding(start = 10.dp),
                            ) {
                                Text(
                                    text = "${group.className} · Section ${group.sectionName}",
                                    fontWeight = FontWeight.Bold,
                                    color = StudentsSlate900,
                                )
                                Text(
                                    text = "${students.size} student${if (students.size == 1) "" else "s"}",
                                    fontSize = 12.sp,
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
                    shape = RoundedCornerShape(16.dp),
                )
            }

            if (filteredStudents.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f)
                        .padding(horizontal = 18.dp),
                ) {
                    EmptyStudentsCard(
                        title = if (query.isBlank()) {
                            "No students"
                        } else {
                            "No matching students"
                        },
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
                    contentPadding = PaddingValues(
                        start = 18.dp,
                        end = 18.dp,
                        top = 2.dp,
                        bottom = 88.dp,
                    ),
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
    WorkspacePanel(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surface,
        ),
        border = BorderStroke(
            width = 1.dp,
            color = StudentsSlate200,
        ),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(15.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            StudentAvatar(
                name = student.fullName,
                imageUrl = student.imageUrl,
                size = 46.dp,
            )

            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(start = 13.dp),
            ) {
                Text(
                    text = student.fullName,
                    fontWeight = FontWeight.SemiBold,
                    color = StudentsSlate900,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Spacer(
                    modifier = Modifier.height(3.dp),
                )
                Text(
                    text = "Admission No. ${student.admissionNo}",
                    fontSize = 12.sp,
                    color = StudentsSlate500,
                )
            }

            Text(
                text = student.rollNo?.let {
                    "Roll $it"
                } ?: "No roll no.",
                fontSize = 11.sp,
                fontWeight = FontWeight.SemiBold,
                color = StudentsSlate600,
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
        shape = RoundedCornerShape(topStart = 30.dp, topEnd = 30.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(start = 22.dp, end = 22.dp, bottom = 32.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                StudentAvatar(
                    name = student.fullName,
                    imageUrl = student.imageUrl,
                    size = 68.dp,
                )
                Column(Modifier.weight(1f).padding(start = 16.dp)) {
                    Text(
                        text = student.fullName,
                        color = StudentsSlate900,
                        fontSize = 22.sp,
                        lineHeight = 27.sp,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        text = group?.let { "${it.className} · Section ${it.sectionName}" }
                            ?: "Current class unavailable",
                        color = StudentsSlate500,
                        fontSize = 13.sp,
                    )
                }
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = StudentsIndigoSoft,
                ) {
                    Text(
                        text = student.status.replace('_', ' '),
                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 6.dp),
                        color = StudentsIndigo,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                    )
                }
            }

            Spacer(Modifier.height(22.dp))
            HorizontalDivider(color = StudentsSlate200)
            Spacer(Modifier.height(8.dp))
            StudentDetailRow("Admission number", student.admissionNo.ifBlank { "Not available" })
            HorizontalDivider(color = StudentsSlate200.copy(alpha = .7f))
            StudentDetailRow("Roll number", student.rollNo?.toString() ?: "Not assigned")
            HorizontalDivider(color = StudentsSlate200.copy(alpha = .7f))
            StudentDetailRow("Date of birth", student.dateOfBirth?.let(::formatBirthDate) ?: "Not available")
            HorizontalDivider(color = StudentsSlate200.copy(alpha = .7f))
            if (student.contactPrivacyPreview) ProtectedContactPanel(student.studentId, compact = true)
            else StudentDetailRow("Mobile number", student.mobileNumber ?: "Not available")
            HorizontalDivider(color = StudentsSlate200.copy(alpha = .7f))
            StudentDetailRow("Parent / guardian", student.parentName ?: "Not available")
            HorizontalDivider(color = StudentsSlate200.copy(alpha = .7f))
            StudentDetailRow(
                "Class & section",
                group?.let { "${it.className} · ${it.sectionName}" } ?: "Not available",
            )

            Spacer(Modifier.height(18.dp))
            WorkspacePanel(
                shape = MaterialTheme.shapes.large,
                colors = CardDefaults.cardColors(containerColor = StudentsIndigoSoft),
                border = BorderStroke(1.dp, StudentsIndigo.copy(alpha = .18f)),
            ) {
                Text(
                    text = "Only school-approved student information is shown here.",
                    modifier = Modifier.fillMaxWidth().padding(15.dp),
                    color = StudentsSlate600,
                    fontSize = 12.sp,
                )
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
        Text(label, Modifier.weight(1f), color = StudentsSlate500, fontSize = 12.sp)
        Text(value, color = StudentsSlate900, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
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
    WorkspacePanel(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surface,
        ),
        border = BorderStroke(
            width = 1.dp,
            color = StudentsSlate200,
        ),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Icon(
                imageVector = Icons.Outlined.People,
                contentDescription = null,
                tint = StudentsSlate300,
                modifier = Modifier.size(36.dp),
            )
            Spacer(
                modifier = Modifier.height(10.dp),
            )
            Text(
                text = title,
                fontWeight = FontWeight.SemiBold,
                color = StudentsSlate900,
            )
            Spacer(
                modifier = Modifier.height(4.dp),
            )
            Text(
                text = message,
                style = MaterialTheme.typography.bodySmall,
                color = StudentsSlate500,
            )
        }
    }
}

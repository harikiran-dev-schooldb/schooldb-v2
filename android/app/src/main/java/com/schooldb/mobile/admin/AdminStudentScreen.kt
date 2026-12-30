package com.schooldb.mobile.admin

import com.schooldb.mobile.privacy.ProtectedContactPanel

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.PrimaryScrollableTabRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import com.composables.icons.lucide.CalendarCheck
import com.composables.icons.lucide.GraduationCap
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.RefreshCw
import com.composables.icons.lucide.Users
import com.composables.icons.lucide.WalletCards
import com.schooldb.mobile.network.ApiException
import com.schooldb.mobile.network.AuthenticatedApiClient
import com.schooldb.mobile.ui.StudentAvatar
import com.schooldb.mobile.ui.WorkspaceOptionPicker
import com.schooldb.mobile.family.AttendanceMonthCalendar
import com.schooldb.mobile.family.FamilyAcademicYear
import com.schooldb.mobile.family.FamilyAttendanceRecord
import com.schooldb.mobile.family.academicYearMonths
import com.schooldb.mobile.family.defaultAttendanceMonth
import java.time.YearMonth
import com.schooldb.mobile.family.openFamilyFile
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.platform.LocalContext
import android.widget.Toast
import com.composables.icons.lucide.BookOpenCheck
import kotlinx.coroutines.Job
import kotlinx.coroutines.CancellationException
import java.io.IOException
import java.text.NumberFormat
import java.util.Locale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

internal data class StudentParent(val name: String, val relationship: String, val phone: String, val email: String)
internal data class StudentResult(
    val id: String, val exam: String, val subject: String, val obtained: Double?, val maximum: Double, val status: String,
)
internal data class AdminYearlySubject(
    val id: String, val name: String, val percentage: Double?, val grade: String, val status: String,
)
internal data class AdminYearlyPerformance(
    val academicYear: String,
    val obtained: Double,
    val maximum: Double,
    val percentage: Double?,
    val grade: String,
    val status: String,
    val attendancePercentage: Double?,
    val observation: String,
    val subjects: List<AdminYearlySubject>,
    val exams: List<AdminExamResult> = emptyList(),
)
internal data class AdminStudentDocument(val id: String, val title: String, val filename: String, val type: String)

internal data class AdminStudent(
    val name: String,
    val admissionNo: String,
    val imageUrl: String?,
    val status: String,
    val gender: String,
    val dob: String,
    val joinedDate: String,
    val phone: String,
    val email: String,
    val address: String,
    val bloodGroup: String,
    val medical: String,
    val className: String,
    val sectionName: String,
    val academicYear: String,
    val rollNo: String,
    val house: String,
    val parents: List<StudentParent>,
    val attendanceTotal: Int,
    val attendancePresent: Int,
    val attendanceAbsent: Int,
    val attendanceLate: Int,
    val attendancePercentage: Double,
    val feePayable: Double,
    val feePaid: Double,
    val feeOutstanding: Double,
    val pendingInstallments: Int,
    val results: List<StudentResult>,
    val yearlyPerformance: AdminYearlyPerformance?,
    val contactPrivacyPreview: Boolean = false,
    val canReadAttendance: Boolean = true,
    val canReadFees: Boolean = true,
    val canReadResults: Boolean = true,
    val canReadDocuments: Boolean = false,
    val years: List<Pair<String, String>> = emptyList(),
    val selectedYearId: String = "",
    val documents: List<AdminStudentDocument> = emptyList(),
    val attendanceLeave: Int = 0,
    val attendanceYear: FamilyAcademicYear? = null,
    val attendanceRecords: List<FamilyAttendanceRecord> = emptyList(),

)
internal data class AdminStudentState(
    val student: AdminStudent? = null,
    val loading: Boolean = true,
    val error: String? = null,
)

private enum class AdminStudentTab(val label: String) {
    OVERVIEW("Overview"),
    DETAILS("Details"),
    FAMILY("Family"),
    ATTENDANCE("Attendance"),
    RESULTS("Results"),
    FEES("Fees"),
    DOCUMENTS("Documents"),
}

internal class AdminStudentViewModel : ViewModel() {
    private val api = AuthenticatedApiClient()
    private val mutableState = MutableStateFlow(AdminStudentState())
    val state = mutableState.asStateFlow()

    private var loadJob: Job? = null

    fun load(id: String, yearId: String, forceRefresh: Boolean = false) {
        loadJob?.cancel()
        mutableState.value = mutableState.value.copy(loading = true, error = null)
        loadJob = viewModelScope.launch {
            try {
                val loaded = withContext(Dispatchers.IO) {
                    val data = api.get("api/v1/mobile/admin/students/$id?academicYearId=${android.net.Uri.encode(yearId)}",
                            cacheTtlMillis = 120_000L, forceRefresh = forceRefresh)
                    val profile = data.getJSONObject("student")
                    val enrollment = data.optJSONObject("enrollment")
                    val attendance = data.getJSONObject("attendance")
                    val fees = data.getJSONObject("fees")
                    val parentRows = data.getJSONArray("parents")
                    val resultRows = data.getJSONArray("recentResults")
                    val yearly = data.optJSONObject("yearlyPerformance")
                    val capabilities = data.optJSONObject("capabilities")
                    val years = data.optJSONArray("academicYears")
                    val documents = data.optJSONArray("documents")
                    val address = listOf(
                        profile.clean("address"), profile.clean("city"), profile.clean("state"), profile.clean("pincode"),
                    ).filter(String::isNotBlank).joinToString(", ")
                    val medical = listOf(profile.clean("medicalConditions"), profile.clean("allergies"))
                        .filter(String::isNotBlank).joinToString(" · ")
                    AdminStudentState(
                        student = AdminStudent(
                            contactPrivacyPreview = data.optBoolean("contactPrivacyPreview"),
                            canReadAttendance = capabilities?.optBoolean("attendance") ?: true,
                            canReadFees = capabilities?.optBoolean("fees") ?: true,
                            canReadResults = capabilities?.optBoolean("results") ?: true,
                            canReadDocuments = capabilities?.optBoolean("documents") ?: false,
                            attendanceLeave = attendance.optInt("leave"),
                            attendanceYear = enrollment?.let {
                                FamilyAcademicYear(data.clean("selectedYearId"), it.clean("academicYear"),
                                    it.clean("startDate"), it.clean("endDate"), false)
                            },
                            attendanceRecords = attendance.optJSONArray("records")?.let { rows ->
                                (0 until rows.length()).map { index ->
                                    val row = rows.getJSONObject(index)
                                    FamilyAttendanceRecord(row.getString("id"), row.clean("date"),
                                        row.clean("sessionType").ifBlank { "DAILY" },
                                        row.clean("subjectName").takeIf(String::isNotBlank), row.clean("status"),
                                        row.clean("remarks").takeIf(String::isNotBlank))
                                }
                            }.orEmpty(),
                            selectedYearId = data.clean("selectedYearId"),
                            years = (0 until (years?.length() ?: 0)).mapNotNull { index ->
                                years?.optJSONObject(index)?.let { it.clean("id") to it.clean("name") }
                            },
                            documents = (0 until (documents?.length() ?: 0)).mapNotNull { index ->
                                documents?.optJSONObject(index)?.let { row ->
                                    AdminStudentDocument(row.clean("id"), row.clean("name"), row.clean("originalName"), row.clean("type"))
                                }
                            },
                            name = profile.clean("fullName").ifBlank { profile.clean("admissionNo") },
                            admissionNo = profile.clean("admissionNo"),
                            imageUrl = profile.clean("imageUrl").takeIf(String::isNotBlank),
                            status = profile.clean("status"),
                            gender = profile.clean("gender"),
                            dob = profile.clean("dob"),
                            joinedDate = profile.clean("joinedDate"),
                            phone = profile.clean("phone"),
                            email = profile.clean("email"),
                            address = address,
                            bloodGroup = profile.clean("bloodGroup"),
                            medical = medical,
                            className = enrollment?.clean("className").orEmpty(),
                            sectionName = enrollment?.clean("sectionName").orEmpty(),
                            academicYear = enrollment?.clean("academicYear").orEmpty(),
                            rollNo = enrollment?.optInt("rollNo", -1)?.takeIf { it >= 0 }?.toString().orEmpty(),
                            house = enrollment?.clean("houseName").orEmpty(),
                            parents = (0 until parentRows.length()).map { index ->
                                parentRows.getJSONObject(index).let { row ->
                                    StudentParent(row.clean("name"), row.clean("relationship"), row.clean("phone"), row.clean("email"))
                                }
                            },
                            attendanceTotal = attendance.optInt("total"),
                            attendancePresent = attendance.optInt("present"),
                            attendanceAbsent = attendance.optInt("absent"),
                            attendanceLate = attendance.optInt("late"),
                            attendancePercentage = attendance.optDouble("percentage"),
                            feePayable = fees.optDouble("payable"),
                            feePaid = fees.optDouble("paid"),
                            feeOutstanding = fees.optDouble("outstanding"),
                            pendingInstallments = fees.optInt("pendingInstallments"),
                            results = (0 until resultRows.length()).map { index ->
                                resultRows.getJSONObject(index).let { row ->
                                    StudentResult(
                                        id = row.getString("id"), exam = row.clean("exam"), subject = row.clean("subject"),
                                        obtained = if (row.isNull("obtained")) null else row.optDouble("obtained"),
                                        maximum = row.optDouble("maximum"), status = row.clean("status"),
                                    )
                                }
                            },
                            yearlyPerformance = yearly?.let { report ->
                                val summary = report.getJSONObject("summary")
                                val subjectRows = report.optJSONArray("subjects") ?: org.json.JSONArray()
                                AdminYearlyPerformance(
                                    exams = parseAdminExamResults(report),
                                    academicYear = report.clean("academicYearName"),
                                    obtained = summary.optDouble("obtained"),
                                    maximum = summary.optDouble("maximum"),
                                    percentage = if (summary.isNull("percentage")) null else summary.optDouble("percentage"),
                                    grade = summary.optString("grade", "—"),
                                    status = summary.optString("status", "PENDING"),
                                    attendancePercentage = if (report.isNull("attendancePercentage")) null else report.optDouble("attendancePercentage"),
                                    observation = report.clean("observation"),
                                    subjects = (0 until subjectRows.length()).map { subjectIndex ->
                                        subjectRows.getJSONObject(subjectIndex).let { subject ->
                                            AdminYearlySubject(
                                                id = subject.getString("id"),
                                                name = subject.clean("name"),
                                                percentage = if (subject.isNull("percentage")) null else subject.optDouble("percentage"),
                                                grade = subject.optString("grade", "—"),
                                                status = subject.optString("status", "PENDING"),
                                            )
                                        }
                                    },
                                )
                            },
                        ),
                        loading = false,
                    )
                }
                mutableState.value = loaded
            } catch (cancel: CancellationException) {
                throw cancel
            } catch (error: Exception) {
                mutableState.value = mutableState.value.copy(
                    loading = false,
                    error = when (error) {
                        is ApiException -> error.message
                        is IOException -> "Could not reach SchoolDB. Check your connection."
                        else -> "Could not load this student."
                    },
                )
            }
        }
    }
}

private fun org.json.JSONObject.clean(key: String): String =
    optString(key).takeUnless { it == "null" }.orEmpty()

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdminStudentScreen(id: String, onBack: () -> Unit) {
    val viewModel: AdminStudentViewModel = viewModel(key = "admin-student-$id")
    val state by viewModel.state.collectAsStateWithLifecycle()
    BackHandler(onBack = onBack)
    var yearId by rememberSaveable(id) { mutableStateOf("") }
    LaunchedEffect(id, yearId) { viewModel.load(id, yearId) }

    Scaffold(containerColor = MaterialTheme.colorScheme.background, topBar = {
        AdminPremiumPageHeader(
            title = "Student profile",
            subtitle = state.student?.name ?: "Academic, attendance and fee overview",
            eyebrow = "STUDENT 360°",
            onBack = onBack,
            actionIcon = Lucide.RefreshCw,
            actionDescription = "Refresh student",
            actionEnabled = !state.loading,
            onAction = { viewModel.load(id, yearId, true) },
        )
    }) { padding ->
        PullToRefreshBox(
            isRefreshing = state.loading && state.student != null,
            onRefresh = { viewModel.load(id, yearId, true) },
            modifier = Modifier.fillMaxSize().padding(padding),
        ) {
            val student = state.student
            if (student == null && state.loading) {
                AdminSectionSkeleton()
            } else if (student == null) {
                Column(Modifier.fillMaxSize().padding(24.dp), verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(state.error ?: "Student unavailable", color = MaterialTheme.colorScheme.error)
                    Spacer(Modifier.height(12.dp))
                    Button(onClick = { viewModel.load(id, yearId, true) }) { Text("Try again") }
                }
            } else {
                StudentProfileContent(student, id) { yearId = it }
            }
        }
    }
}

@Composable
@OptIn(ExperimentalMaterial3Api::class)
private fun StudentProfileContent(student: AdminStudent, studentId: String, onYear: (String) -> Unit) {
    var resultView by rememberSaveable(studentId) { mutableStateOf("Exam-wise") }
    var selectedExamId by rememberSaveable(studentId, student.selectedYearId) { mutableStateOf("") }
    val exams = student.yearlyPerformance?.exams.orEmpty()
    val selectedExam = exams.firstOrNull { it.id == selectedExamId } ?: exams.lastOrNull()
    var attendanceMonth by rememberSaveable(studentId, student.selectedYearId) {
        mutableStateOf(defaultAttendanceMonth(student.attendanceYear).toString())
    }
    val colors = MaterialTheme.colorScheme
    var selectedTab by rememberSaveable(student.admissionNo) {
        mutableStateOf(AdminStudentTab.OVERVIEW)
    }
    val tabs = AdminStudentTab.entries.filter { tab ->
        when (tab) {
            AdminStudentTab.ATTENDANCE -> student.canReadAttendance
            AdminStudentTab.RESULTS -> student.canReadResults
            AdminStudentTab.FEES -> student.canReadFees
            AdminStudentTab.DOCUMENTS -> student.canReadDocuments
            else -> true
        }
    }
    val currentTab = selectedTab.takeIf { it in tabs } ?: AdminStudentTab.OVERVIEW
    val context = LocalContext.current
    val haptic = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()
    var openingDocument by remember(studentId) { mutableStateOf(false) }
    LazyColumn(
        Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 14.dp, bottom = 32.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            val isLight = colors.surface.luminance() > 0.5f
            val heroGradient = Brush.linearGradient(
                if (isLight) {
                    listOf(colors.primary, androidx.compose.ui.graphics.lerp(colors.primary, colors.tertiary, 0.42f))
                } else {
                    listOf(
                        androidx.compose.ui.graphics.lerp(colors.surfaceContainerHigh, colors.primary, 0.28f),
                        androidx.compose.ui.graphics.lerp(colors.surfaceContainerHigh, colors.tertiary, 0.22f),
                    )
                },
            )
            val heroFg = if (isLight) colors.onPrimary else colors.onSurface
            val heroSubtle = heroFg.copy(alpha = 0.78f)
            Surface(
                Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(24.dp),
                color = Color.Transparent,
                shadowElevation = if (isLight) 4.dp else 0.dp,
            ) {
                Row(
                    Modifier
                        .fillMaxWidth()
                        .background(heroGradient)
                        .padding(18.dp),
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    StudentAvatar(
                        name = student.name,
                        imageUrl = student.imageUrl,
                        size = 56.dp,
                        backgroundColor = heroFg.copy(alpha = 0.18f),
                        contentColor = heroFg,
                    )
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        Text(student.name, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.ExtraBold, color = heroFg)
                        Text(student.admissionNo, color = heroSubtle, style = MaterialTheme.typography.bodySmall)
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            if (student.status.isNotBlank()) {
                                Surface(shape = CircleShape, color = heroFg.copy(alpha = 0.18f)) {
                                    Text(
                                        student.status.replace('_', ' '),
                                        Modifier.padding(horizontal = 9.dp, vertical = 2.dp),
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = FontWeight.Bold,
                                        color = heroFg,
                                    )
                                }
                            }
                            val enrollment = listOf(student.className, student.sectionName).filter(String::isNotBlank)
                            if (enrollment.isNotEmpty()) {
                                Surface(shape = CircleShape, color = heroFg.copy(alpha = 0.14f)) {
                                    Text(
                                        enrollment.joinToString(" · "),
                                        Modifier.padding(horizontal = 9.dp, vertical = 2.dp),
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = FontWeight.SemiBold,
                                        color = heroFg,
                                    )
                                }
                            }
                        }
                        if (student.academicYear.isNotBlank()) {
                            Text(student.academicYear, color = heroSubtle, style = MaterialTheme.typography.labelSmall)
                        }
                    }
                }
            }
        }
        if (student.years.size > 1) item {
            WorkspaceOptionPicker("Academic year", student.selectedYearId, student.years,
                modifier = Modifier.fillMaxWidth(), onSelect = onYear)
        }
        item {
            AdminCard(Modifier.fillMaxWidth()) {
                PrimaryScrollableTabRow(
                    selectedTabIndex = tabs.indexOf(currentTab),
                    edgePadding = 6.dp,
                    containerColor = colors.surface,
                    indicator = {},
                    divider = {},
                ) {
                    tabs.forEach { tab ->
                        val selected = currentTab == tab
                        Tab(
                            selected = selected,
                            onClick = {
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                selectedTab = tab
                            },
                            modifier = Modifier
                                .padding(horizontal = 2.dp, vertical = 5.dp)
                                .heightIn(min = 48.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(if (selected) colors.primary else colors.surface),
                            selectedContentColor = colors.onPrimary,
                            unselectedContentColor = colors.onSurfaceVariant,
                            text = {
                                Text(tab.label, style = MaterialTheme.typography.labelLarge, fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium)
                            },
                        )
                    }
                }
            }
        }
        when (currentTab) {
            AdminStudentTab.OVERVIEW -> {
                item {
                    AdminCard(Modifier.fillMaxWidth()) {
                        Column {
                            Text("Explore student 360°", Modifier.padding(start = 16.dp, top = 16.dp),
                                style = MaterialTheme.typography.titleMedium)
                            if (student.canReadAttendance) AdminActionRow(Lucide.CalendarCheck, "Attendance",
                                "Daily record and monthly calendar") { selectedTab = AdminStudentTab.ATTENDANCE }
                            if (student.canReadResults) AdminActionRow(Lucide.GraduationCap, "Results",
                                "Exam and yearly performance") { selectedTab = AdminStudentTab.RESULTS }
                            if (student.canReadFees) AdminActionRow(Lucide.WalletCards, "Fees",
                                "Paid and outstanding amounts") { selectedTab = AdminStudentTab.FEES }
                        }
                    }
                }
                item {
                    StudentInfoCard("Enrollment", Lucide.GraduationCap, listOf(
                        "Academic year" to student.academicYear,
                        "Class & section" to listOf(student.className, student.sectionName).filter(String::isNotBlank).joinToString(" · "),
                        "Roll number" to student.rollNo,
                        "House" to student.house,
                        "Joined" to if (student.joinedDate.isNotBlank()) shortDate(student.joinedDate) else "",
                    ))
                }
                item {
                    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        if (student.canReadAttendance) Box(Modifier.weight(1f)) {
                            StudentMetricCard("Attendance", Lucide.CalendarCheck,
                                main = if (student.attendanceTotal > 0) "${student.attendancePercentage}%" else "No records",
                                detail = "${student.attendancePresent} present · ${student.attendanceAbsent} absent")
                        }
                        if (student.canReadFees) Box(Modifier.weight(1f)) {
                            StudentMetricCard("Fees", Lucide.WalletCards,
                                main = formatMoney(student.feeOutstanding),
                                detail = "${formatMoney(student.feePaid)} paid")
                        }
                    }
                }
            }
            AdminStudentTab.DETAILS -> item {
                StudentInfoCard("Personal details", Lucide.Users, listOf(
                    "Date of birth" to if (student.dob.isNotBlank()) shortDate(student.dob) else "",
                    "Gender" to if (student.gender.isNotBlank()) recordStatus(student.gender) else "",
                    "Blood group" to student.bloodGroup,
                    "Phone" to student.phone,
                    "Email" to student.email,
                    "Address" to student.address,
                    "Medical" to student.medical,
                ))
            }
            AdminStudentTab.FAMILY -> {
                if (student.contactPrivacyPreview) item { ProtectedContactPanel(studentId) }
                if (student.parents.isEmpty()) item { EmptyStudentCard("No parent contact has been added.") }
                items(student.parents) { parent ->
                    StudentInfoCard(parent.name, Lucide.Users, listOf(
                        "Relationship" to parent.relationship,
                        "Phone" to parent.phone,
                        "Email" to parent.email,
                    ))
                }
            }
            AdminStudentTab.ATTENDANCE -> {
                item {
                    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        Box(Modifier.weight(1f)) {
                            StudentMetricCard("Year attendance", Lucide.CalendarCheck,
                                main = if (student.attendanceTotal > 0) "${student.attendancePercentage}%" else "No records",
                                detail = "${student.attendanceTotal} sessions")
                        }
                        Box(Modifier.weight(1f)) {
                            StudentMetricCard("Attended", Lucide.CalendarCheck,
                                main = (student.attendancePresent + student.attendanceLate).toString(),
                                detail = "${student.attendanceAbsent} absent · ${student.attendanceLeave} leave")
                        }
                    }
                }
                item {
                    AttendanceMonthCalendar(
                        month = YearMonth.parse(attendanceMonth),
                        months = academicYearMonths(student.attendanceYear),
                        records = student.attendanceRecords,
                        studentId = "$studentId:${student.selectedYearId}",
                        onRetry = {},
                        onMonthSelect = { attendanceMonth = it.toString() },
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            }
            AdminStudentTab.FEES -> item {
                StudentInfoCard("Fee position", Lucide.WalletCards, listOf(
                    "Payable" to formatMoney(student.feePayable),
                    "Paid" to formatMoney(student.feePaid),
                    "Outstanding" to formatMoney(student.feeOutstanding),
                    "Pending installments" to student.pendingInstallments.toString(),
                ))
            }
            AdminStudentTab.DOCUMENTS -> {
                if (student.documents.isEmpty()) item { EmptyStudentCard("No documents are available.") }
                items(student.documents, key = { it.id }) { document ->
                    AdminCard(Modifier.fillMaxWidth()) {
                        AdminActionRow(Lucide.BookOpenCheck, document.title,
                            document.type.replace('_', ' ').lowercase().replaceFirstChar(Char::uppercase)) {
                            if (!openingDocument) scope.launch {
                                openingDocument = true
                                try {
                                    openFamilyFile(context, document.id, document.filename) {
                                        AuthenticatedApiClient().download("api/v1/students/$studentId/documents/${document.id}/download")
                                    }?.let { Toast.makeText(context, it, Toast.LENGTH_LONG).show() }
                                } finally {
                                    openingDocument = false
                                }
                            }
                        }
                    }
                }
            }
            AdminStudentTab.RESULTS -> {
                item {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("Exam-wise", "Yearly summary").forEach { option ->
                            FilterChip(selected = resultView == option, onClick = { resultView = option },
                                label = { Text(option) })
                        }
                    }
                }
                if (resultView == "Yearly summary") {
                    student.yearlyPerformance?.let { report -> item { AdminYearlyPerformanceCard(report) } }
                        ?: item { EmptyStudentCard("No yearly results are available for this academic year.") }
                } else {
                    if (selectedExam == null) item { EmptyStudentCard("No exams are available for this academic year.") }
                    else {
                        item {
                            WorkspaceOptionPicker("Exam", selectedExam.id, exams.map { it.id to it.name },
                                modifier = Modifier.fillMaxWidth(), onSelect = { selectedExamId = it })
                        }
                        item {
                            StudentInfoCard(selectedExam.name, Lucide.GraduationCap, listOf(
                                "Result" to selectedExam.status.replace('_', ' '),
                                "Percentage" to (selectedExam.percentage?.let { "${it.asMarks()}%" } ?: "—"),
                                "Total marks" to "${selectedExam.obtained.asMarks()} / ${selectedExam.maximum.asMarks()}",
                            ))
                        }
                        if (selectedExam.subjects.isEmpty()) item { EmptyStudentCard("No subjects are available for this exam.") }
                        items(selectedExam.subjects, key = { "exam:${selectedExam.id}:${it.id}" }) { subject ->
                            AdminCard(Modifier.fillMaxWidth()) {
                                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp),
                                        verticalAlignment = Alignment.CenterVertically) {
                                        Text(subject.name, Modifier.weight(1f), style = MaterialTheme.typography.titleSmall)
                                        AdminBadge(
                                            subject.status.replace('_', ' '),
                                            isError = subject.status.equals("FAIL", ignoreCase = true) || subject.status.equals("ABSENT", ignoreCase = true),
                                            isSuccess = subject.status.equals("PASS", ignoreCase = true),
                                        )
                                    }
                                    Text(if (subject.assessmentType == "GRADE") "Grade: ${subject.grade ?: "—"}"
                                        else "${subject.obtained?.asMarks() ?: "—"} / ${subject.maximum.asMarks()}",
                                        style = MaterialTheme.typography.bodyMedium)
                                    subject.remarks?.let { Text(it, style = MaterialTheme.typography.bodySmall,
                                        color = colors.onSurfaceVariant) }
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
private fun AdminYearlyPerformanceCard(report: AdminYearlyPerformance) {
    val colors = MaterialTheme.colorScheme
    AdminCard(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            AdminHeading("Yearly academic performance", report.academicYear)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                if (report.grade.isNotBlank()) AdminBadge("Grade ${report.grade}")
                if (report.status.isNotBlank()) AdminBadge(
                    report.status,
                    isError = report.status.equals("FAIL", ignoreCase = true),
                    isSuccess = report.status.equals("PASS", ignoreCase = true),
                )
            }
            listOf(
                "Annual average" to (report.percentage?.let { "${it.asMarks()}%" } ?: "—"),
                "Total marks" to "${report.obtained.asMarks()} / ${report.maximum.asMarks()}",
                "Attendance" to (report.attendancePercentage?.let { "${it.asMarks()}%" } ?: "—"),
            ).forEach { (label, value) ->
                HorizontalDivider(color = colors.outlineVariant)
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(label, Modifier.weight(1f), color = colors.onSurfaceVariant, style = MaterialTheme.typography.bodySmall)
                    Text(value, style = MaterialTheme.typography.titleSmall.copy(fontFeatureSettings = "tnum"))
                }
            }
            report.subjects.forEach { subject ->
                HorizontalDivider(color = colors.outlineVariant)
                Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) {
                    Text(subject.name, Modifier.weight(1f), style = MaterialTheme.typography.titleSmall)
                    Text(subject.percentage?.let { "${it.asMarks()}%" } ?: subject.grade,
                        style = MaterialTheme.typography.titleSmall.copy(fontFeatureSettings = "tnum"))
                    if (subject.status.isNotBlank()) AdminBadge(
                        subject.status,
                        isError = subject.status.equals("FAIL", ignoreCase = true),
                        isSuccess = subject.status.equals("PASS", ignoreCase = true),
                    )
                }
            }
            if (report.observation.isNotBlank()) {
                Text(report.observation, color = colors.onSurfaceVariant, style = MaterialTheme.typography.bodySmall)
            }
        }
    }
}

private fun Double.asMarks(): String = com.schooldb.mobile.ui.formatMarks(this)

@Composable
private fun StudentInfoCard(title: String, icon: ImageVector, values: List<Pair<String, String>>) {
    val visible = values.filter { it.second.isNotBlank() }
    val colors = MaterialTheme.colorScheme
    AdminCard(Modifier.fillMaxWidth()) {
        Column(Modifier.fillMaxWidth().padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Surface(shape = MaterialTheme.shapes.medium, color = colors.primaryContainer) {
                    Icon(icon, contentDescription = null, tint = colors.onPrimaryContainer,
                        modifier = Modifier.padding(8.dp).size(18.dp))
                }
                Spacer(Modifier.size(10.dp))
                Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            }
            if (visible.isEmpty()) Text("No details added", color = MaterialTheme.colorScheme.onSurfaceVariant)
            visible.forEach { (label, value) ->
                HorizontalDivider(color = colors.outlineVariant)
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(label, Modifier.weight(0.42f), color = colors.onSurfaceVariant,
                        style = MaterialTheme.typography.bodySmall)
                    Text(value, Modifier.weight(0.58f), fontWeight = FontWeight.Medium, textAlign = androidx.compose.ui.text.style.TextAlign.End)
                }
            }
        }
    }
}

@Composable
private fun StudentMetricCard(
    title: String,
    icon: ImageVector,
    main: String,
    detail: String,
    accent: androidx.compose.ui.graphics.Color = MaterialTheme.colorScheme.primary,
) {
    AdminMetric(
        label = title,
        value = main,
        description = detail,
        icon = icon,
        accent = accent,
        modifier = Modifier.fillMaxWidth(),
    )
}

@Composable
private fun EmptyStudentCard(message: String) {
    com.schooldb.mobile.ui.WorkspaceEmptyStateCard(
        title = message,
        icon = Lucide.Users,
    )
}

package com.schooldb.mobile.admin

import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.composables.icons.lucide.ArrowRight
import com.composables.icons.lucide.ChevronDown
import com.composables.icons.lucide.CircleAlert
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.ReceiptIndianRupee
import com.composables.icons.lucide.RefreshCw
import com.composables.icons.lucide.Search
import com.composables.icons.lucide.X
import com.schooldb.mobile.network.ApiException
import com.schooldb.mobile.network.AuthenticatedApiClient
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import java.io.IOException
import java.text.NumberFormat
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.roundToLong

private data class OutstandingYearOption(val id: String, val name: String, val active: Boolean)
private data class OutstandingClassOption(val id: String, val name: String)

private data class StudentInstallmentPreview(
    val id: String,
    val name: String,
    val categoryName: String,
    val dueDate: String,
    val outstanding: Double,
    val status: String,
    val overdueDays: Int,
)

private data class OutstandingStudentRow(
    val studentId: String,
    val studentName: String,
    val admissionNo: String,
    val className: String,
    val sectionName: String,
    val totalOutstanding: Double,
    val overdueAmount: Double,
    val installmentCount: Int,
    val overdueCount: Int,
    val earliestDueDate: String,
    val maxOverdueDays: Int,
    val hasPartial: Boolean,
    val installments: List<StudentInstallmentPreview>,
)

private data class OutstandingInstallmentRow(
    val id: String,
    val studentId: String,
    val studentName: String,
    val className: String,
    val sectionName: String,
    val installmentName: String,
    val categoryName: String,
    val dueDate: String,
    val outstanding: Double,
    val status: String,
    val overdueDays: Int,
)

private fun formatDueWhole(value: Double): String =
    NumberFormat.getCurrencyInstance(Locale.forLanguageTag("en-IN"))
        .apply { minimumFractionDigits = 0; maximumFractionDigits = 0 }
        .format(value.roundToLong())

private fun formatDueCompact(value: Double): String = when {
    value >= 10_000_000.0 -> String.format(Locale.US, "₹%.2fCr", value / 10_000_000.0)
    value >= 100_000.0 -> String.format(Locale.US, "₹%.1fL", value / 100_000.0)
    value >= 1_000.0 -> String.format(Locale.US, "₹%.1fK", value / 1_000.0)
    else -> "₹${value.roundToLong()}"
}

private fun formatDueShortDate(iso: String): String = runCatching {
    LocalDate.parse(iso.take(10)).format(DateTimeFormatter.ofPattern("dd MMM"))
}.getOrDefault(iso.take(10))

@Composable
internal fun AdminOutstandingFeesScreen(
    initialAcademicYearId: String = "",
    initialFilter: String = "",
    initialInstallmentName: String = "",
    canOpenStudents: Boolean = true,
    onBack: () -> Unit,
    onStudent: (String) -> Unit,
) {
    BackHandler(onBack = onBack)
    val api = remember { AuthenticatedApiClient() }
    val haptic = LocalHapticFeedback.current
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f

    var search by rememberSaveable { mutableStateOf("") }
    var installmentNameFilter by rememberSaveable(initialInstallmentName) {
        mutableStateOf(initialInstallmentName)
    }
    var filter by rememberSaveable(initialFilter) {
        mutableStateOf(
            when (initialFilter.uppercase()) {
                "OVERDUE" -> "OVERDUE"
                "PARTIAL" -> "PARTIAL"
                else -> "ALL"
            },
        )
    }
    val contentRepo = remember { AdminContentRepository(api) }
    var viewMode by rememberSaveable { mutableStateOf("STUDENT") }
    var academicYearId by rememberSaveable(initialAcademicYearId) { mutableStateOf(initialAcademicYearId) }
    var syllabusId by rememberSaveable { mutableStateOf("") }
    var branchId by rememberSaveable { mutableStateOf("") }
    var classId by rememberSaveable { mutableStateOf("") }
    var page by rememberSaveable { mutableIntStateOf(1) }
    var refreshKey by remember { mutableIntStateOf(0) }

    var syllabi by remember { mutableStateOf<List<AdminSyllabusOption>>(emptyList()) }
    var academicYearName by remember { mutableStateOf<String?>(null) }
    var academicYears by remember { mutableStateOf<List<OutstandingYearOption>>(emptyList()) }
    var classes by remember { mutableStateOf<List<OutstandingClassOption>>(emptyList()) }

    LaunchedEffect(Unit) {
        syllabi = runCatching { withContext(Dispatchers.IO) { contentRepo.options() } }.getOrDefault(emptyList())
    }
    var students by remember { mutableStateOf<List<OutstandingStudentRow>>(emptyList()) }
    var installments by remember { mutableStateOf<List<OutstandingInstallmentRow>>(emptyList()) }
    var total by remember { mutableIntStateOf(0) }
    var pageSize by remember { mutableIntStateOf(25) }
    var totalOutstanding by remember { mutableDoubleStateOf(0.0) }
    var overdueOutstanding by remember { mutableDoubleStateOf(0.0) }
    var studentCount by remember { mutableIntStateOf(0) }
    var installmentCount by remember { mutableIntStateOf(0) }
    var overdueCount by remember { mutableIntStateOf(0) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(filter, viewMode, academicYearId, classId, installmentNameFilter, search, page, refreshKey) {
        if (search.isNotBlank()) delay(250)
        loading = true
        error = null
        try {
            val params = buildList {
                add("filter=$filter")
                add("view=$viewMode")
                if (academicYearId.isNotBlank()) add("academicYearId=${Uri.encode(academicYearId)}")
                if (classId.isNotBlank()) add("classId=${Uri.encode(classId)}")
                if (installmentNameFilter.isNotBlank()) add("installmentName=${Uri.encode(installmentNameFilter)}")
                if (search.isNotBlank()) add("q=${Uri.encode(search.trim())}")
                add("page=$page")
            }.joinToString("&")
            val data = withContext(Dispatchers.IO) {
                api.get(
                    "api/v1/mobile/admin/outstanding-fees?$params",
                    cacheTtlMillis = 60_000L,
                    forceRefresh = refreshKey > 0,
                )
            }
            academicYearName = data.optString("academicYearName").takeIf { it.isNotBlank() && it != "null" }
            val resolvedYear = data.optString("academicYearId").takeIf { it.isNotBlank() && it != "null" }
            if (academicYearId.isBlank() && resolvedYear != null) academicYearId = resolvedYear

            val yearsArr = data.optJSONArray("academicYears")
            academicYears = (0 until (yearsArr?.length() ?: 0)).mapNotNull { i ->
                yearsArr?.optJSONObject(i)?.let {
                    OutstandingYearOption(it.optString("id"), it.optString("name"), it.optBoolean("active"))
                }
            }
            val clsArr = data.optJSONArray("classes")
            classes = (0 until (clsArr?.length() ?: 0)).mapNotNull { i ->
                clsArr?.optJSONObject(i)?.let {
                    OutstandingClassOption(it.optString("id"), it.optString("name"))
                }
            }
            val summary = data.optJSONObject("summary")
            totalOutstanding = summary?.optDouble("totalOutstanding") ?: 0.0
            overdueOutstanding = summary?.optDouble("overdueOutstanding") ?: 0.0
            studentCount = summary?.optInt("studentCount") ?: 0
            installmentCount = summary?.optInt("installmentCount") ?: 0
            overdueCount = summary?.optInt("overdueCount") ?: 0

            total = data.optInt("total")
            pageSize = data.optInt("pageSize", 25)

            val stArr = data.optJSONArray("students")
            students = (0 until (stArr?.length() ?: 0)).mapNotNull { i ->
                stArr?.optJSONObject(i)?.let { s ->
                    val instArr = s.optJSONArray("installments")
                    val previews = (0 until (instArr?.length() ?: 0)).mapNotNull { j ->
                        instArr?.optJSONObject(j)?.let { p ->
                            StudentInstallmentPreview(
                                id = p.optString("id"),
                                name = p.optString("name"),
                                categoryName = p.optString("categoryName"),
                                dueDate = p.optString("dueDate"),
                                outstanding = p.optDouble("outstanding"),
                                status = p.optString("status"),
                                overdueDays = p.optInt("overdueDays"),
                            )
                        }
                    }
                    OutstandingStudentRow(
                        studentId = s.optString("studentId"),
                        studentName = s.optString("studentName"),
                        admissionNo = s.optString("admissionNo"),
                        className = s.optString("className"),
                        sectionName = s.optString("sectionName"),
                        totalOutstanding = s.optDouble("totalOutstanding"),
                        overdueAmount = s.optDouble("overdueAmount"),
                        installmentCount = s.optInt("installmentCount"),
                        overdueCount = s.optInt("overdueCount"),
                        earliestDueDate = s.optString("earliestDueDate"),
                        maxOverdueDays = s.optInt("maxOverdueDays"),
                        hasPartial = s.optBoolean("hasPartial"),
                        installments = previews,
                    )
                }
            }

            val instArr = data.optJSONArray("installments")
            installments = (0 until (instArr?.length() ?: 0)).mapNotNull { i ->
                instArr?.optJSONObject(i)?.let { row ->
                    OutstandingInstallmentRow(
                        id = row.optString("id"),
                        studentId = row.optString("studentId"),
                        studentName = row.optString("studentName"),
                        className = row.optString("className"),
                        sectionName = row.optString("sectionName"),
                        installmentName = row.optString("installmentName"),
                        categoryName = row.optString("categoryName"),
                        dueDate = row.optString("dueDate"),
                        outstanding = row.optDouble("outstanding"),
                        status = row.optString("status"),
                        overdueDays = row.optInt("overdueDays"),
                    )
                }
            }
        } catch (cancel: CancellationException) {
            throw cancel
        } catch (failure: Exception) {
            error = when (failure) {
                is ApiException -> failure.message
                is IOException -> "Could not reach SchoolDB. Check your connection."
                else -> "Unable to load outstanding fees."
            }
        } finally {
            loading = false
        }
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            AdminPremiumPageHeader(
                title = "Outstanding fees",
                subtitle = academicYearName?.let { "$it · Unpaid & overdue balances" } ?: "Unpaid & overdue balances",
                onBack = onBack,
                actionIcon = Lucide.RefreshCw,
                actionDescription = "Refresh outstanding fees",
                onAction = { refreshKey++ },
            )
        },
    ) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            // 1. Compact search + Year dropdown
            item {
                Row(
                    Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    OutlinedTextField(
                        value = search,
                        onValueChange = { search = it.take(80); page = 1 },
                        modifier = Modifier.weight(1f),
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        placeholder = { Text("Student, admission # or term", maxLines = 1, overflow = TextOverflow.Ellipsis) },
                        leadingIcon = {
                            Icon(Lucide.Search, contentDescription = null, modifier = Modifier.size(17.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                        },
                        trailingIcon = if (search.isNotEmpty()) {
                            {
                                IconButton(onClick = { search = ""; page = 1 }) {
                                    Icon(Lucide.X, contentDescription = "Clear search", modifier = Modifier.size(16.dp))
                                }
                            }
                        } else null,
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = MaterialTheme.colorScheme.surface,
                            unfocusedContainerColor = MaterialTheme.colorScheme.surface,
                            focusedBorderColor = MaterialTheme.colorScheme.primary,
                            unfocusedBorderColor = MaterialTheme.colorScheme.outlineVariant,
                        ),
                    )
                    if (academicYears.size > 1) {
                        OutstandingYearPill(
                            label = academicYearName ?: "Year",
                            options = academicYears,
                            selectedId = academicYearId,
                            onSelect = { id ->
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                academicYearId = id
                                page = 1
                            },
                        )
                    }
                }
            }

            // 2. Active term chip (when drilled down from Fee Health Semi-Gauge)
            if (installmentNameFilter.isNotBlank()) {
                item {
                    InputChip(
                        selected = true,
                        onClick = { installmentNameFilter = ""; page = 1 },
                        label = { Text("Term: $installmentNameFilter") },
                        trailingIcon = {
                            Icon(Lucide.X, contentDescription = "Clear term filter", modifier = Modifier.size(15.dp))
                        },
                    )
                }
            }

            // 3. Status filter + Student/Installment view toggle
            item {
                Row(
                    Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("ALL" to "All", "OVERDUE" to "Overdue", "PARTIAL" to "Partial").forEach { (key, label) ->
                            val selected = filter == key
                            val accent = if (key == "OVERDUE") Color(0xFFDC2626) else MaterialTheme.colorScheme.primary
                            Surface(
                                onClick = {
                                    if (!selected) {
                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                        filter = key
                                        page = 1
                                    }
                                },
                                shape = RoundedCornerShape(9.dp),
                                color = if (selected) accent.copy(alpha = if (isLight) 0.12f else 0.22f) else MaterialTheme.colorScheme.surface,
                                border = BorderStroke(1.dp, if (selected) accent else MaterialTheme.colorScheme.outlineVariant),
                            ) {
                                Text(
                                    label,
                                    modifier = Modifier.padding(horizontal = 11.dp, vertical = 6.dp),
                                    fontSize = 12.sp,
                                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                    color = if (selected) accent else MaterialTheme.colorScheme.onSurface,
                                )
                            }
                        }
                    }

                    // View toggle pill (By Student vs Installments)
                    Surface(
                        shape = RoundedCornerShape(9.dp),
                        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.65f),
                    ) {
                        Row(Modifier.padding(2.dp), horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                            listOf("STUDENT" to "Students", "INSTALLMENT" to "Items").forEach { (key, label) ->
                                val selected = viewMode == key
                                Surface(
                                    onClick = {
                                        if (!selected) {
                                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                            viewMode = key
                                            page = 1
                                        }
                                    },
                                    shape = RoundedCornerShape(7.dp),
                                    color = if (selected) MaterialTheme.colorScheme.surface else Color.Transparent,
                                    shadowElevation = if (selected) 1.dp else 0.dp,
                                ) {
                                    Text(
                                        label,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp),
                                        fontSize = 11.sp,
                                        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                        color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                            }
                        }
                    }
                }
            }

            // 3. Syllabus & Branch Filters + Scrollable Class Filter Pills
            if (syllabi.isNotEmpty()) {
                val branches = if (syllabusId.isBlank()) syllabi.flatMap { it.branches }
                else syllabi.find { it.id == syllabusId }?.branches.orEmpty()
                item {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        com.schooldb.mobile.ui.WorkspaceOptionPicker(
                            label = "Syllabus",
                            value = syllabusId,
                            options = listOf("" to "All syllabi") + syllabi.map { it.id to it.name },
                            modifier = Modifier.weight(1f),
                            onSelect = {
                                syllabusId = it
                                branchId = ""
                                classId = ""
                                page = 1
                            },
                            placeholder = "All syllabi",
                        )
                        com.schooldb.mobile.ui.WorkspaceOptionPicker(
                            label = "Branch",
                            value = branchId,
                            options = listOf("" to "All branches") + branches.map { it.id to it.name },
                            modifier = Modifier.weight(1f),
                            onSelect = {
                                branchId = it
                                classId = ""
                                page = 1
                            },
                            placeholder = "All branches",
                        )
                    }
                }
            }
            if (classes.isNotEmpty()) {
                val branches = if (syllabusId.isBlank()) syllabi.flatMap { it.branches }
                else syllabi.find { it.id == syllabusId }?.branches.orEmpty()
                val allowedClassIds = if (syllabusId.isBlank() && branchId.isBlank()) null else {
                    val matching = if (branchId.isNotBlank()) branches.filter { it.id == branchId } else branches
                    matching.flatMap { it.classes }.map { it.id }.toSet()
                }
                val filteredClasses = if (allowedClassIds == null) classes else classes.filter { it.id in allowedClassIds }
                item {
                    Row(
                        Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        OutstandingClassPill(
                            label = "All classes",
                            selected = classId.isBlank(),
                            onClick = {
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                classId = ""
                                page = 1
                            },
                        )
                        filteredClasses.forEach { cls ->
                            OutstandingClassPill(
                                label = cls.name,
                                selected = classId == cls.id,
                                onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    classId = cls.id
                                    page = 1
                                },
                            )
                        }
                    }
                }
            }

            // 4. Accent-Topped Summary Metrics
            item {
                Row(
                    Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    AdminMetric(
                        label = if (filter == "OVERDUE") "Overdue balance" else "Outstanding",
                        value = formatDueCompact(totalOutstanding),
                        modifier = Modifier.weight(1f),
                        description = "$studentCount students · $installmentCount items",
                        icon = Lucide.ReceiptIndianRupee,
                        accent = Color(0xFFD97706),
                    )
                    AdminMetric(
                        label = "Overdue",
                        value = formatDueCompact(overdueOutstanding),
                        modifier = Modifier.weight(1f),
                        description = if (overdueCount > 0) "$overdueCount overdue items" else "All current",
                        icon = Lucide.CircleAlert,
                        accent = if (overdueCount > 0) Color(0xFFDC2626) else Color(0xFF059669),
                    )
                }
            }

            val isEmpty = if (viewMode == "STUDENT") students.isEmpty() else installments.isEmpty()
            if (loading && isEmpty) {
                item { AdminListSkeletonCard(rows = 5) }
            } else if (loading) {
                item { LinearProgressIndicator(Modifier.fillMaxWidth().clip(RoundedCornerShape(4.dp))) }
            }

            error?.let { message ->
                item { AdminLoadErrorCard(message = message, onRetry = { refreshKey++ }) }
            }

            // 5. Empty State
            if (!loading && error == null && isEmpty) {
                item {
                    AdminCard(Modifier.fillMaxWidth()) {
                        Column(
                            Modifier.fillMaxWidth().padding(24.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Icon(Lucide.ReceiptIndianRupee, null, Modifier.size(28.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text("No outstanding balances", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                            Text("Try switching class, status filter, or academic year.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }
            }

            // 6. Grouped List Container (Student OR Installments)
            if (!isEmpty) {
                item("outstanding-list") {
                    AdminCard(Modifier.fillMaxWidth()) {
                        if (viewMode == "STUDENT") {
                            students.forEachIndexed { index, item ->
                                if (index > 0) AdminInsetDivider(startIndent = 64.dp, endIndent = 14.dp)
                                OutstandingStudentCard(
                                    item = item,
                                    clickable = canOpenStudents,
                                    onClick = {
                                        if (canOpenStudents) {
                                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                            onStudent(item.studentId)
                                        }
                                    },
                                )
                            }
                        } else {
                            installments.forEachIndexed { index, item ->
                                if (index > 0) AdminInsetDivider(startIndent = 14.dp, endIndent = 14.dp)
                                OutstandingInstallmentCard(
                                    item = item,
                                    clickable = canOpenStudents,
                                    onClick = {
                                        if (canOpenStudents) {
                                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                            onStudent(item.studentId)
                                        }
                                    },
                                )
                            }
                        }
                    }
                }
            }

            // 7. Pagination
            if (total > pageSize) {
                val totalPages = ((total + pageSize - 1) / pageSize).coerceAtLeast(1)
                item {
                    Row(
                        Modifier.fillMaxWidth().padding(top = 4.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        OutlinedButton(
                            onClick = { page = (page - 1).coerceAtLeast(1) },
                            enabled = !loading && page > 1,
                            shape = RoundedCornerShape(10.dp),
                        ) { Text("Previous") }
                        Text(
                            "Page $page of $totalPages",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        OutlinedButton(
                            onClick = { page += 1 },
                            enabled = !loading && page * pageSize < total,
                            shape = RoundedCornerShape(10.dp),
                        ) { Text("Next") }
                    }
                }
            }

            item { Spacer(Modifier.height(10.dp)) }
        }
    }
}

@Composable
private fun OutstandingStudentCard(
    item: OutstandingStudentRow,
    clickable: Boolean,
    onClick: () -> Unit,
) {
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f
    val isOverdue = item.maxOverdueDays > 0
    val accent = if (isOverdue) Color(0xFFDC2626) else Color(0xFFD97706)
    val initials = item.studentName.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }.take(2)
        .joinToString("") { it.first().uppercaseChar().toString() }.ifBlank { "S" }

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .then(if (clickable) Modifier.clickable(onClick = onClick) else Modifier),
    ) {
        Column(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Surface(
                    modifier = Modifier.size(38.dp),
                    shape = RoundedCornerShape(10.dp),
                    color = accent.copy(alpha = if (isLight) 0.11f else 0.22f),
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Text(initials, fontSize = 13.sp, fontWeight = FontWeight.ExtraBold, color = accent)
                    }
                }

                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            item.studentName,
                            modifier = Modifier.weight(1f, fill = false),
                            style = MaterialTheme.typography.bodyMedium,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Surface(
                            shape = RoundedCornerShape(5.dp),
                            color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.7f),
                        ) {
                            Text(
                                "${item.className} · ${item.sectionName}",
                                modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp),
                                fontSize = 10.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                    Text(
                        "${item.installmentCount} ${if (item.installmentCount == 1) "installment" else "installments"} · Due ${formatDueShortDate(item.earliestDueDate)}",
                        fontSize = 11.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }

                Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text(
                        formatDueWhole(item.totalOutstanding),
                        style = MaterialTheme.typography.titleSmall.copy(fontFeatureSettings = "tnum"),
                        fontWeight = FontWeight.ExtraBold,
                        color = accent,
                    )
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        Surface(
                            shape = RoundedCornerShape(6.dp),
                            color = androidx.compose.ui.graphics.lerp(MaterialTheme.colorScheme.surface, accent, if (isLight) 0.11f else 0.22f),
                            border = BorderStroke(1.dp, androidx.compose.ui.graphics.lerp(MaterialTheme.colorScheme.surface, accent, 0.24f)),
                        ) {
                            Text(
                                if (isOverdue) "${item.maxOverdueDays}d overdue" else if (item.hasPartial) "Partial" else "Pending",
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = accent,
                            )
                        }
                        if (clickable) {
                            Icon(com.schooldb.mobile.ui.SchoolDbNavIcons.ChevronRight, contentDescription = null, modifier = Modifier.size(14.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.7f))
                        }
                    }
                }
            }

            // Compact breakdown pills for unpaid installments
            if (item.installments.isNotEmpty()) {
                Row(
                    Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    item.installments.forEach { inst ->
                        Surface(
                            shape = RoundedCornerShape(7.dp),
                            color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f),
                        ) {
                            Text(
                                "${inst.name} · ${formatDueWhole(inst.outstanding)}",
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Medium,
                                color = MaterialTheme.colorScheme.onSurface,
                            )
                        }
                    }
                    val remaining = item.installmentCount - item.installments.size
                    if (remaining > 0) {
                        Surface(
                            shape = RoundedCornerShape(7.dp),
                            color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.4f),
                        ) {
                            Text(
                                "+$remaining more",
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                fontSize = 10.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun OutstandingInstallmentCard(
    item: OutstandingInstallmentRow,
    clickable: Boolean,
    onClick: () -> Unit,
) {
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f
    val isOverdue = item.overdueDays > 0
    val accent = if (isOverdue) Color(0xFFDC2626) else Color(0xFFD97706)

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .then(if (clickable) Modifier.clickable(onClick = onClick) else Modifier),
    ) {
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        item.studentName,
                        modifier = Modifier.weight(1f, fill = false),
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        "${item.className} · ${item.sectionName}",
                        fontSize = 11.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                Text(
                    listOfNotNull(
                        item.installmentName,
                        item.categoryName.takeIf { it.isNotBlank() },
                        "Due ${formatDueShortDate(item.dueDate)}",
                    ).joinToString(" · "),
                    fontSize = 11.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(
                    formatDueWhole(item.outstanding),
                    style = MaterialTheme.typography.titleSmall.copy(fontFeatureSettings = "tnum"),
                    fontWeight = FontWeight.ExtraBold,
                    color = accent,
                )
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = androidx.compose.ui.graphics.lerp(MaterialTheme.colorScheme.surface, accent, if (isLight) 0.11f else 0.22f),
                    border = BorderStroke(1.dp, androidx.compose.ui.graphics.lerp(MaterialTheme.colorScheme.surface, accent, 0.24f)),
                ) {
                    Text(
                        if (isOverdue) "${item.overdueDays}d overdue" else item.status.lowercase().replaceFirstChar(Char::uppercase),
                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = accent,
                    )
                }
            }
        }
    }
}

@Composable
private fun OutstandingClassPill(label: String, selected: Boolean, onClick: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(9.dp),
        color = if (selected) colors.primary else colors.surface,
        border = BorderStroke(1.dp, if (selected) colors.primary else colors.outlineVariant),
    ) {
        Text(
            label,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
            fontSize = 11.sp,
            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
            color = if (selected) colors.onPrimary else colors.onSurface,
        )
    }
}

@Composable
private fun OutstandingYearPill(
    label: String,
    options: List<OutstandingYearOption>,
    selectedId: String,
    onSelect: (String) -> Unit,
) {
    var expanded by remember { mutableStateOf(false) }
    Box {
        Surface(
            onClick = { expanded = true },
            shape = RoundedCornerShape(12.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        ) {
            Row(
                Modifier.padding(horizontal = 10.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Text(label, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
                Icon(Lucide.ChevronDown, contentDescription = "Academic year", modifier = Modifier.size(14.dp))
            }
        }
        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            options.forEach { year ->
                DropdownMenuItem(
                    text = {
                        Text(
                            if (year.active) "${year.name} · Active" else year.name,
                            fontWeight = if (year.id == selectedId) FontWeight.Bold else FontWeight.Normal,
                            color = if (year.id == selectedId) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
                        )
                    },
                    onClick = {
                        expanded = false
                        onSelect(year.id)
                    },
                )
            }
        }
    }
}

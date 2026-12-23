package com.schooldb.mobile.admin

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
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
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.RefreshCw
import com.composables.icons.lucide.School
import com.composables.icons.lucide.Search
import com.composables.icons.lucide.X
import com.schooldb.mobile.network.ApiException
import com.schooldb.mobile.network.AuthenticatedApiClient
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.IOException
import kotlin.math.abs

private data class ClassSectionSummary(
    val id: String,
    val name: String,
    val students: Int,
    val classTeacher: String?,
)

private data class ClassBranchOption(
    val id: String,
    val name: String,
)

private data class AdminClassItem(
    val id: String,
    val name: String,
    val code: String,
    val branchId: String,
    val branchName: String,
    val studentCount: Int,
    val sectionCount: Int,
    val sections: List<ClassSectionSummary>,
)

@Composable
private fun branchAccentColor(branchName: String): Color {
    val accents = listOf(
        Color(0xFF4F46E5), // Indigo
        Color(0xFF0284C7), // Sky
        Color(0xFF059669), // Emerald
        Color(0xFF7C3AED), // Violet
        Color(0xFFD97706), // Amber
        Color(0xFFE11D48), // Rose
    )
    val idx = abs(branchName.trim().lowercase().hashCode()) % accents.size
    return accents[idx]
}

@Composable
internal fun AdminClassesScreen(
    onBack: () -> Unit,
    onClass: (String) -> Unit,
) {
    BackHandler(onBack = onBack)
    val api = remember { AuthenticatedApiClient() }
    val haptic = LocalHapticFeedback.current

    var search by rememberSaveable { mutableStateOf("") }
    var selectedBranch by rememberSaveable { mutableStateOf("ALL") }
    var refreshKey by remember { mutableIntStateOf(0) }

    var academicYearName by remember { mutableStateOf<String?>(null) }
    var branches by remember { mutableStateOf<List<ClassBranchOption>>(emptyList()) }
    var classes by remember { mutableStateOf<List<AdminClassItem>>(emptyList()) }
    var totalSections by remember { mutableIntStateOf(0) }
    var totalStudents by remember { mutableIntStateOf(0) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(refreshKey) {
        loading = true
        error = null
        try {
            val data = withContext(Dispatchers.IO) {
                api.get(
                    "api/v1/mobile/admin/classes",
                    cacheTtlMillis = 120_000L,
                    forceRefresh = refreshKey > 0,
                )
            }
            academicYearName = data.optString("academicYearName").takeIf { it.isNotBlank() && it != "null" }
            val summary = data.optJSONObject("summary")
            totalSections = summary?.optInt("sections") ?: 0
            totalStudents = summary?.optInt("students") ?: 0

            val branchArray = data.optJSONArray("branches")
            branches = (0 until (branchArray?.length() ?: 0)).mapNotNull { i ->
                branchArray?.optJSONObject(i)?.let {
                    ClassBranchOption(it.optString("id"), it.optString("name"))
                }
            }

            val classArray = data.optJSONArray("classes")
            classes = (0 until (classArray?.length() ?: 0)).mapNotNull { i ->
                classArray?.optJSONObject(i)?.let { c ->
                    val secArray = c.optJSONArray("sections")
                    val secs = (0 until (secArray?.length() ?: 0)).mapNotNull { j ->
                        secArray?.optJSONObject(j)?.let { s ->
                            ClassSectionSummary(
                                id = s.optString("id"),
                                name = s.optString("name"),
                                students = s.optInt("students"),
                                classTeacher = s.optString("classTeacher").takeIf { it.isNotBlank() && it != "null" },
                            )
                        }
                    }
                    AdminClassItem(
                        id = c.optString("id"),
                        name = c.optString("name"),
                        code = c.optString("code"),
                        branchId = c.optString("branchId"),
                        branchName = c.optString("branchName"),
                        studentCount = c.optInt("studentCount"),
                        sectionCount = c.optInt("sectionCount"),
                        sections = secs,
                    )
                }
            }
        } catch (cancel: CancellationException) {
            throw cancel
        } catch (failure: Exception) {
            error = when (failure) {
                is ApiException -> failure.message
                is IOException -> "Could not reach SchoolDB. Check your connection."
                else -> "Unable to load classes."
            }
        } finally {
            loading = false
        }
    }

    val filteredClasses = remember(classes, selectedBranch, search) {
        val q = search.trim()
        classes.filter { item ->
            val branchMatches = selectedBranch == "ALL" || item.branchId == selectedBranch
            val searchMatches = q.isBlank() ||
                item.name.contains(q, ignoreCase = true) ||
                item.code.contains(q, ignoreCase = true) ||
                item.branchName.contains(q, ignoreCase = true) ||
                item.sections.any { sec ->
                    sec.name.contains(q, ignoreCase = true) ||
                        (sec.classTeacher?.contains(q, ignoreCase = true) == true)
                }
            branchMatches && searchMatches
        }
    }
    val maxStrength = remember(classes) { (classes.maxOfOrNull { it.studentCount } ?: 1).coerceAtLeast(1) }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            AdminPremiumPageHeader(
                title = "Classes",
                subtitle = academicYearName?.let { "$it · Active strength" } ?: "Sections and active student strength",
                onBack = onBack,
                actionIcon = Lucide.RefreshCw,
                actionDescription = "Refresh classes",
                onAction = { refreshKey++ },
            )
        },
    ) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            // Compact search field
            item {
                OutlinedTextField(
                    value = search,
                    onValueChange = { search = it.take(80) },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    placeholder = { Text("Search class, section or class teacher") },
                    leadingIcon = {
                        Icon(Lucide.Search, contentDescription = null, modifier = Modifier.size(18.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                    },
                    trailingIcon = if (search.isNotEmpty()) {
                        {
                            IconButton(onClick = { search = "" }) {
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
            }

            // Branch / wing filter pills
            if (branches.size > 1) {
                item {
                    Row(
                        Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        ClassFilterPill(
                            label = "All (${classes.size})",
                            selected = selectedBranch == "ALL",
                            accent = MaterialTheme.colorScheme.primary,
                            onClick = {
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                selectedBranch = "ALL"
                            },
                        )
                        branches.forEach { branch ->
                            val count = classes.count { it.branchId == branch.id }
                            ClassFilterPill(
                                label = "${branch.name} ($count)",
                                selected = selectedBranch == branch.id,
                                accent = branchAccentColor(branch.name),
                                onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    selectedBranch = branch.id
                                },
                            )
                        }
                    }
                }
            }

            if (loading && classes.isEmpty()) {
                item { AdminListSkeletonCard(rows = 5) }
            } else if (loading) {
                item { LinearProgressIndicator(Modifier.fillMaxWidth().clip(RoundedCornerShape(4.dp))) }
            }

            error?.let { message ->
                item {
                    AdminCard(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(message, color = MaterialTheme.colorScheme.error)
                            TextButton(onClick = { refreshKey++ }) { Text("Try again") }
                        }
                    }
                }
            }

            // Single-line summary metadata
            if (classes.isNotEmpty()) {
                item {
                    val shownStudents = filteredClasses.sumOf { it.studentCount }
                    val shownSections = filteredClasses.sumOf { it.sectionCount }
                    Text(
                        if (selectedBranch == "ALL" && search.isBlank())
                            "${classes.size} classes · $totalSections sections · $totalStudents students"
                        else
                            "${filteredClasses.size} shown · $shownSections sections · $shownStudents students",
                        modifier = Modifier.padding(horizontal = 2.dp),
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }

            if (!loading && error == null && filteredClasses.isEmpty()) {
                item {
                    AdminCard(Modifier.fillMaxWidth()) {
                        Column(
                            Modifier.fillMaxWidth().padding(28.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Icon(Lucide.School, null, Modifier.size(28.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text("No matching classes", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                            Text("Try another search or switch wing filter.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }
            }

            items(filteredClasses, key = { it.id }) { item ->
                ClassOverviewCard(
                    item = item,
                    maxStrength = maxStrength,
                    onClick = {
                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        onClass(item.id)
                    },
                )
            }

            item { Spacer(Modifier.height(10.dp)) }
        }
    }
}

@Composable
private fun ClassFilterPill(label: String, selected: Boolean, accent: Color, onClick: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(10.dp),
        color = if (selected) accent else colors.surface,
        border = BorderStroke(1.dp, if (selected) accent else colors.outlineVariant),
    ) {
        Text(
            label,
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
            style = MaterialTheme.typography.labelMedium,
            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
            color = if (selected) {
                if (accent.luminance() > 0.5f) Color(0xFF0B1220) else Color.White
            } else {
                colors.onSurface
            },
        )
    }
}

@Composable
private fun ClassOverviewCard(
    item: AdminClassItem,
    maxStrength: Int,
    onClick: () -> Unit,
) {
    val accent = branchAccentColor(item.branchName)
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f
    val ratio = (item.studentCount.toFloat() / maxStrength.toFloat()).coerceIn(0f, 1f)
    val sectionWord = if (item.sectionCount == 1) "section" else "sections"

    Surface(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        shadowElevation = 0.5.dp,
    ) {
        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                // Color-coded class badge
                Surface(
                    modifier = Modifier.size(44.dp),
                    shape = RoundedCornerShape(12.dp),
                    color = accent.copy(alpha = if (isLight) 0.11f else 0.22f),
                    border = BorderStroke(1.dp, accent.copy(alpha = 0.25f)),
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Text(
                            item.name.take(6),
                            fontSize = if (item.name.length <= 3) 14.sp else 10.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = accent,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }

                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            item.name,
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Surface(
                            shape = RoundedCornerShape(6.dp),
                            color = accent.copy(alpha = if (isLight) 0.10f else 0.20f),
                        ) {
                            Text(
                                item.branchName,
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                                fontSize = 10.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = accent,
                            )
                        }
                    }
                    Text(
                        "${item.sectionCount} $sectionWord",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }

                // Right-aligned strength metric + arrow
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Column(horizontalAlignment = Alignment.End) {
                        Text(
                            item.studentCount.toString(),
                            style = MaterialTheme.typography.titleLarge.copy(fontFeatureSettings = "tnum"),
                            fontWeight = FontWeight.ExtraBold,
                            color = MaterialTheme.colorScheme.onSurface,
                        )
                        Text(
                            "students",
                            fontSize = 10.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Icon(
                        com.schooldb.mobile.ui.SchoolDbNavIcons.ChevronRight,
                        contentDescription = "Open class",
                        modifier = Modifier.size(16.dp),
                        tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.7f),
                    )
                }
            }

            // Relative strength bar
            Box(
                Modifier.fillMaxWidth().height(4.dp)
                    .clip(RoundedCornerShape(50))
                    .background(MaterialTheme.colorScheme.surfaceVariant),
            ) {
                Box(
                    Modifier.fillMaxWidth(ratio).fillMaxHeight()
                        .clip(RoundedCornerShape(50))
                        .background(accent),
                )
            }

            // Section breakdown chips (e.g. A · 24, B · 25)
            if (item.sections.isNotEmpty()) {
                Row(
                    Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    item.sections.forEach { sec ->
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f)),
                        ) {
                            Row(
                                Modifier.padding(horizontal = 9.dp, vertical = 5.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(5.dp),
                            ) {
                                Text(
                                    "Sec ${sec.name}",
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.onSurface,
                                )
                                Text(
                                    "· ${sec.students}",
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = accent,
                                )
                                if (!sec.classTeacher.isNullOrBlank()) {
                                    Text(
                                        "· ${sec.classTeacher.substringBefore(" ")}",
                                        fontSize = 10.sp,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        maxLines = 1,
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

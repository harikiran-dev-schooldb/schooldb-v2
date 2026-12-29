package com.schooldb.mobile.teacher

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Badge
import androidx.compose.material.icons.outlined.Bloodtype
import androidx.compose.material.icons.outlined.BusinessCenter
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.Email
import androidx.compose.material.icons.outlined.Groups
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Phone
import androidx.compose.material.icons.outlined.School
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.composables.icons.lucide.ArrowLeft
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.RefreshCw
import com.composables.icons.lucide.User
import com.schooldb.mobile.ui.SchoolDbHeaderAction
import com.schooldb.mobile.ui.WorkspaceCard
import com.schooldb.mobile.ui.WorkspaceInsetDivider
import com.schooldb.mobile.ui.WorkspaceListSkeletonCard
import com.schooldb.mobile.ui.WorkspaceMetric
import com.schooldb.mobile.ui.WorkspaceMetricSkeletonRow
import com.schooldb.mobile.ui.WorkspacePageHeader

private val ProfileIndigo: Color
    @Composable get() = MaterialTheme.colorScheme.primary
private val ProfileSlate900: Color
    @Composable get() = MaterialTheme.colorScheme.onSurface
private val ProfileSlate600: Color
    @Composable get() = MaterialTheme.colorScheme.onSurfaceVariant
private val ProfileSlate500: Color
    @Composable get() = MaterialTheme.colorScheme.onSurfaceVariant
private val ProfileSlate300: Color
    @Composable get() = MaterialTheme.colorScheme.outline
private val ProfileSlate200: Color
    @Composable get() = MaterialTheme.colorScheme.outlineVariant

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProfileScreen(
    onBack: () -> Unit,
    viewModel: ProfileViewModel = viewModel(),
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    BackHandler(onBack = onBack)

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
                        Text("My Profile", style = MaterialTheme.typography.headlineSmall)
                        Text(
                            "Personal & teaching details",
                            style = MaterialTheme.typography.bodySmall,
                            color = ProfileSlate500,
                        )
                    }
                },
                actions = {
                    SchoolDbHeaderAction(onClick = viewModel::refresh, enabled = !state.loading) {
                        Icon(Lucide.RefreshCw, contentDescription = "Refresh", modifier = Modifier.size(20.dp))
                    }
                },
            )
        },
    ) { padding ->
        when {
            state.loading && state.profile == null -> Column(
                modifier = Modifier.fillMaxSize().padding(padding).padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                WorkspaceMetricSkeletonRow()
                WorkspaceListSkeletonCard(rows = 5)
            }

            state.error != null && state.profile == null -> ProfileError(
                message = state.error.orEmpty(),
                modifier = Modifier.fillMaxSize().padding(padding),
                onRetry = viewModel::refresh,
            )

            else -> state.profile?.let { profile ->
                ProfileContent(profile = profile, modifier = Modifier.fillMaxSize().padding(padding))
            }
        }
    }
}

@Composable
private fun ProfileContent(profile: TeacherProfile, modifier: Modifier) {
    LazyColumn(
        modifier = modifier,
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item { ProfileHero(profile) }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                WorkspaceMetric(
                    label = "Classes",
                    value = profile.classCount.toString(),
                    description = "Assigned sections",
                    icon = Icons.Outlined.Groups,
                    accent = androidx.compose.material3.MaterialTheme.colorScheme.primary,
                    modifier = Modifier.weight(1f),
                )
                WorkspaceMetric(
                    label = "Subjects",
                    value = profile.subjectCount.toString(),
                    description = "Active subjects",
                    icon = Icons.Outlined.School,
                    accent = androidx.compose.material3.MaterialTheme.colorScheme.primary,
                    modifier = Modifier.weight(1f),
                )
            }
        }

        item { ProfileSectionTitle("EMPLOYMENT") }
        item {
            ProfileDetailsCard(
                listOf(
                    ProfileDetail(Icons.Outlined.Badge, "Employee ID", profile.employeeId),
                    ProfileDetail(Icons.Outlined.BusinessCenter, "Designation", profile.designation),
                    ProfileDetail(Icons.Outlined.School, "Qualification", profile.qualification),
                    ProfileDetail(Icons.Outlined.CalendarMonth, "Joining date", profile.joiningDate),
                    ProfileDetail(
                        Icons.Outlined.BusinessCenter,
                        "Experience",
                        profile.experience?.let { "$it year${if (it == 1) "" else "s"}" },
                    ),
                ),
            )
        }

        item { ProfileSectionTitle("PERSONAL & CONTACT") }
        item {
            val address = listOfNotNull(
                profile.address,
                profile.city,
                profile.district,
                profile.state,
                profile.pincode,
            ).filter(String::isNotBlank).joinToString(", ").ifBlank { null }
            ProfileDetailsCard(
                listOf(
                    ProfileDetail(Icons.Outlined.Person, "Gender", profile.gender.readable()),
                    ProfileDetail(Icons.Outlined.CalendarMonth, "Date of birth", profile.dob),
                    ProfileDetail(Icons.Outlined.Bloodtype, "Blood group", profile.bloodGroup),
                    ProfileDetail(Icons.Outlined.Phone, "Phone", profile.phone),
                    ProfileDetail(Icons.Outlined.Phone, "Alternate phone", profile.alternatePhone),
                    ProfileDetail(Icons.Outlined.Email, "Email", profile.email),
                    ProfileDetail(Icons.Outlined.Home, "Address", address),
                ),
            )
        }

        item { ProfileSectionTitle("CURRENT TEACHING") }
        if (profile.allocations.isEmpty()) {
            item { ProfileEmptyCard("No active teaching allocations are linked to this profile.") }
        } else {
            item("allocations-group") {
                WorkspaceCard(modifier = Modifier.fillMaxWidth()) {
                    profile.allocations.forEachIndexed { index, allocation ->
                        if (index > 0) WorkspaceInsetDivider(startIndent = 64.dp, endIndent = 16.dp)
                        AllocationRow(allocation)
                    }
                }
            }
        }
    }
}

@Composable
private fun ProfileHero(profile: TeacherProfile) {
    val colors = MaterialTheme.colorScheme
    val isLight = colors.surface.luminance() > 0.5f
    val accent = colors.primary
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        color = colors.surface,
        border = BorderStroke(1.dp, accent.copy(alpha = if (isLight) 0.22f else 0.34f)),
        shadowElevation = 0.dp,
        tonalElevation = 0.dp,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    Brush.verticalGradient(
                        listOf(
                            accent.copy(alpha = if (isLight) 0.055f else 0.14f),
                            Color.Transparent,
                        ),
                    ),
                ),
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(3.dp)
                    .background(
                        Brush.horizontalGradient(
                            listOf(accent.copy(alpha = 0.85f), accent.copy(alpha = 0.28f)),
                        ),
                    ),
            )
            Row(
                modifier = Modifier.fillMaxWidth().padding(16.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Surface(
                    modifier = Modifier.size(60.dp),
                    shape = CircleShape,
                    color = accent.copy(alpha = if (isLight) 0.12f else 0.24f),
                    border = BorderStroke(1.5.dp, accent.copy(alpha = if (isLight) 0.28f else 0.42f)),
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Text(
                            profile.fullName.initials(),
                            fontSize = 21.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = accent,
                        )
                    }
                }
                Column(Modifier.weight(1f).padding(start = 14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(
                        profile.fullName,
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                        color = colors.onSurface,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Surface(
                        shape = RoundedCornerShape(7.dp),
                        color = accent.copy(alpha = if (isLight) 0.11f else 0.22f),
                    ) {
                        Text(
                            profile.designation ?: "Teacher",
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.SemiBold,
                            color = accent,
                        )
                    }
                    Text(
                        profile.schoolName,
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
    }
}

private data class ProfileDetail(val icon: ImageVector, val label: String, val value: String?)

@Composable
private fun ProfileDetailsCard(rows: List<ProfileDetail>) {
    WorkspaceCard(modifier = Modifier.fillMaxWidth()) {
        rows.forEachIndexed { index, row ->
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 13.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Surface(
                    modifier = Modifier.size(36.dp),
                    shape = RoundedCornerShape(10.dp),
                    color = ProfileIndigo.copy(alpha = 0.10f),
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(row.icon, contentDescription = null, tint = ProfileIndigo, modifier = Modifier.size(18.dp))
                    }
                }
                Column(Modifier.weight(1f).padding(start = 12.dp)) {
                    Text(row.label, style = MaterialTheme.typography.labelSmall, color = ProfileSlate500)
                    Text(
                        row.value?.takeIf(String::isNotBlank) ?: "Not provided",
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.Medium,
                        color = if (row.value.isNullOrBlank()) ProfileSlate300 else ProfileSlate900,
                    )
                }
            }
            if (index < rows.lastIndex) {
                WorkspaceInsetDivider(startIndent = 64.dp, endIndent = 16.dp)
            }
        }
    }
}

@Composable
private fun AllocationRow(allocation: ProfileAllocation) {
    val accent = MaterialTheme.colorScheme.primary
    Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 13.dp), verticalAlignment = Alignment.CenterVertically) {
        Surface(
            modifier = Modifier.size(38.dp),
            shape = RoundedCornerShape(11.dp),
            color = accent.copy(alpha = 0.11f),
        ) {
            Box(contentAlignment = Alignment.Center) {
                Icon(Icons.Outlined.School, contentDescription = null, tint = accent, modifier = Modifier.size(18.dp))
            }
        }
        Column(Modifier.weight(1f).padding(start = 12.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(
                allocation.subjectName,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold,
                color = ProfileSlate900,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                "${allocation.className} · Section ${allocation.sectionName}",
                style = MaterialTheme.typography.bodySmall,
                color = ProfileSlate500,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
private fun ProfileSectionTitle(text: String) {
    Text(
        text,
        style = MaterialTheme.typography.labelSmall,
        fontWeight = FontWeight.Bold,
        letterSpacing = 1.2.sp,
        color = ProfileIndigo,
        modifier = Modifier.padding(top = 4.dp),
    )
}

@Composable
private fun ProfileEmptyCard(message: String) {
    WorkspaceCard(modifier = Modifier.fillMaxWidth()) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(22.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Surface(
                modifier = Modifier.size(44.dp),
                shape = RoundedCornerShape(12.dp),
                color = ProfileIndigo.copy(alpha = 0.11f),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(Icons.Outlined.School, null, Modifier.size(21.dp), tint = ProfileIndigo)
                }
            }
            Spacer(Modifier.height(10.dp))
            Text("No active allocations", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(4.dp))
            Text(message, style = MaterialTheme.typography.bodySmall, color = ProfileSlate600, textAlign = TextAlign.Center)
        }
    }
}

@Composable
private fun ProfileError(message: String, modifier: Modifier, onRetry: () -> Unit) {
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
                        Icon(Lucide.User, null, Modifier.size(22.dp), tint = MaterialTheme.colorScheme.error)
                    }
                }
                Spacer(Modifier.height(12.dp))
                Text("Couldn’t load profile", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(4.dp))
                Text(message, style = MaterialTheme.typography.bodySmall, color = ProfileSlate500, textAlign = TextAlign.Center)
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

private fun String.readable(): String = lowercase().replaceFirstChar { it.uppercase() }

private fun String.initials(): String = trim()
    .split(Regex("\\s+"))
    .filter(String::isNotBlank)
    .take(2)
    .mapNotNull { it.firstOrNull()?.uppercase() }
    .joinToString("")
    .ifBlank { "T" }

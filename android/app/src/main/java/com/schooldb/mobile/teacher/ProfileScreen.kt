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
            state.loading && state.profile == null -> Box(
                modifier = Modifier.fillMaxSize().padding(padding),
                contentAlignment = Alignment.Center,
            ) { CircularProgressIndicator() }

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
                modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Max),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                ProfileStat(
                    value = profile.classCount.toString(),
                    label = "Classes",
                    icon = Icons.Outlined.Groups,
                    accent = Color(0xFF4F46E5),
                    modifier = Modifier.weight(1f).fillMaxHeight(),
                )
                ProfileStat(
                    value = profile.subjectCount.toString(),
                    label = "Subjects",
                    icon = Icons.Outlined.School,
                    accent = Color(0xFF059669),
                    modifier = Modifier.weight(1f).fillMaxHeight(),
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
            items(
                items = profile.allocations,
                key = { "${it.className}:${it.sectionName}:${it.subjectName}" },
            ) { allocation ->
                AllocationCard(allocation)
            }
        }
    }
}

@Composable
private fun ProfileHero(profile: TeacherProfile) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        color = Color.Transparent,
        shadowElevation = 0.dp,
        tonalElevation = 0.dp,
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    Brush.linearGradient(
                        listOf(Color(0xFF4F46E5), Color(0xFF3730A3)),
                    ),
                )
                .padding(20.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Surface(
                    modifier = Modifier.size(68.dp),
                    shape = CircleShape,
                    color = Color.White.copy(alpha = 0.16f),
                    border = BorderStroke(1.5.dp, Color.White.copy(alpha = 0.35f)),
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Text(
                            profile.fullName.initials(),
                            fontSize = 23.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color.White,
                        )
                    }
                }
                Column(Modifier.weight(1f).padding(start = 16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(
                        profile.fullName,
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                        color = Color.White,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Surface(
                        shape = CircleShape,
                        color = Color.White.copy(alpha = 0.18f),
                    ) {
                        Text(
                            profile.designation ?: "Teacher",
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 3.dp),
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.SemiBold,
                            color = Color.White,
                        )
                    }
                    Text(
                        profile.schoolName,
                        style = MaterialTheme.typography.bodySmall,
                        color = Color.White.copy(alpha = 0.78f),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
    }
}

@Composable
private fun ProfileStat(
    value: String,
    label: String,
    icon: ImageVector,
    accent: Color,
    modifier: Modifier,
) {
    WorkspaceCard(modifier = modifier) {
        Row(
            Modifier.fillMaxWidth().padding(15.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Surface(
                modifier = Modifier.size(40.dp),
                shape = RoundedCornerShape(11.dp),
                color = accent.copy(alpha = 0.11f),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(icon, contentDescription = null, tint = accent, modifier = Modifier.size(20.dp))
                }
            }
            Column(Modifier.padding(start = 12.dp)) {
                Text(
                    value,
                    style = MaterialTheme.typography.titleLarge.copy(fontFeatureSettings = "tnum"),
                    fontWeight = FontWeight.Bold,
                    color = ProfileSlate900,
                )
                Text(label, style = MaterialTheme.typography.labelSmall, color = ProfileSlate500)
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
                HorizontalDivider(modifier = Modifier.padding(start = 64.dp), color = ProfileSlate200.copy(alpha = 0.7f))
            }
        }
    }
}

@Composable
private fun AllocationCard(allocation: ProfileAllocation) {
    val accent = Color(0xFF2563EB)
    WorkspaceCard(modifier = Modifier.fillMaxWidth()) {
        Row(Modifier.fillMaxWidth().padding(15.dp), verticalAlignment = Alignment.CenterVertically) {
            Surface(
                modifier = Modifier.size(40.dp),
                shape = RoundedCornerShape(11.dp),
                color = accent.copy(alpha = 0.11f),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(Icons.Outlined.School, contentDescription = null, tint = accent, modifier = Modifier.size(19.dp))
                }
            }
            Column(Modifier.weight(1f).padding(start = 12.dp)) {
                Text(
                    allocation.subjectName,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.SemiBold,
                    color = ProfileSlate900,
                )
                Text(
                    "${allocation.className} · Section ${allocation.sectionName}",
                    style = MaterialTheme.typography.bodySmall,
                    color = ProfileSlate500,
                )
            }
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

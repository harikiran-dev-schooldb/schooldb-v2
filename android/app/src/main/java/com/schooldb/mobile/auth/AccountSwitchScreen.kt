package com.schooldb.mobile.auth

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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import com.composables.icons.lucide.ArrowLeft
import com.composables.icons.lucide.Briefcase
import com.composables.icons.lucide.ChevronRight
import com.composables.icons.lucide.GraduationCap
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.RefreshCw
import com.composables.icons.lucide.Shield
import com.composables.icons.lucide.Users
import com.schooldb.mobile.ui.WorkspacePanel
import com.schooldb.mobile.ui.theme.WebTopAppBar as TopAppBar

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AccountSwitchScreen(
    onBack: () -> Unit,
    onSwitchStarted: () -> Unit,
    onSwitchFailed: () -> Unit,
    onComplete: () -> Unit,
    viewModel: AccountSwitchViewModel = viewModel(),
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    BackHandler(enabled = state.switchingId == null, onBack = onBack)
    LaunchedEffect(Unit) { viewModel.refresh() }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            TopAppBar(
                title = { Text("Switch account or role", fontWeight = FontWeight.Bold) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Lucide.ArrowLeft, contentDescription = "Back", modifier = Modifier.size(20.dp))
                    }
                },
            )
        },
    ) { padding ->
        when {
            state.loading -> Column(
                Modifier.fillMaxSize().padding(padding).padding(horizontal = 20.dp, vertical = 16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                com.schooldb.mobile.ui.WorkspaceListSkeletonCard(rows = 4)
            }
            state.error != null && state.accounts.isEmpty() -> Box(
                Modifier.fillMaxSize().padding(padding),
                contentAlignment = Alignment.Center,
            ) {
                WorkspacePanel(Modifier.padding(24.dp)) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.padding(24.dp),
                    ) {
                        Text(state.error.orEmpty(), color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodyMedium)
                        TextButton(onClick = viewModel::refresh) {
                            Icon(Lucide.RefreshCw, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Try again")
                        }
                    }
                }
            }
            else -> LazyColumn(
                modifier = Modifier.fillMaxSize().padding(padding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                item {
                    val colors = MaterialTheme.colorScheme
                    val isLight = colors.surface.luminance() > 0.5f
                    val heroGradient = androidx.compose.ui.graphics.Brush.linearGradient(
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
                    Surface(
                        shape = RoundedCornerShape(24.dp),
                        color = Color.Transparent,
                        shadowElevation = if (isLight) 4.dp else 0.dp,
                        modifier = Modifier.fillMaxWidth().padding(bottom = 4.dp),
                    ) {
                        Column(
                            Modifier.fillMaxWidth().background(heroGradient).padding(18.dp),
                            verticalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            Text(
                                "Linked school profiles",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.ExtraBold,
                                color = heroFg,
                            )
                            Text(
                                "Switch instantly between your linked profiles — no new Google sign-in or OTP needed.",
                                style = MaterialTheme.typography.bodySmall,
                                color = heroFg.copy(alpha = 0.80f),
                            )
                        }
                    }
                }
                items(state.accounts, key = { it.id }) { account ->
                    val roleUpper = account.role.uppercase()
                    val (roleIcon, roleTint) = when {
                        roleUpper.contains("ADMIN") || roleUpper.contains("PRINCIPAL") -> Lucide.Shield to MaterialTheme.colorScheme.primary
                        roleUpper.contains("TEACHER") || roleUpper.contains("STAFF") -> Lucide.Briefcase to androidx.compose.material3.MaterialTheme.colorScheme.primary
                        roleUpper.contains("PARENT") -> Lucide.Users to Color(0xFFD97706)
                        else -> Lucide.GraduationCap to androidx.compose.material3.MaterialTheme.colorScheme.primary
                    }
                    val roleLabel = account.role.replace('_', ' ').lowercase().replaceFirstChar(Char::uppercase)
                    WorkspacePanel(
                        onClick = {
                            onSwitchStarted()
                            viewModel.switchAccount(account, onComplete, onSwitchFailed)
                        },
                        enabled = !account.current && state.switchingId == null,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(20.dp),
                        border = BorderStroke(
                            width = if (account.current) 1.5.dp else 1.dp,
                            color = if (account.current) MaterialTheme.colorScheme.primary.copy(alpha = 0.5f)
                            else MaterialTheme.colorScheme.outlineVariant,
                        ),
                        colors = CardDefaults.cardColors(
                            containerColor = if (account.current) MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.55f)
                            else MaterialTheme.colorScheme.surface,
                            disabledContainerColor = if (account.current) MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.55f)
                            else MaterialTheme.colorScheme.surface,
                            disabledContentColor = MaterialTheme.colorScheme.onSurface,
                        ),
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(16.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(14.dp),
                        ) {
                            com.schooldb.mobile.ui.PremiumIconBadge(
                                icon = roleIcon,
                                accent = roleTint,
                                size = 44.dp,
                                iconSize = 20.dp,
                                cornerRadius = 12.dp,
                                filled = account.current,
                            )
                            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    Text(
                                        account.name,
                                        fontWeight = FontWeight.Bold,
                                        style = MaterialTheme.typography.titleMedium,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.weight(1f, fill = false),
                                    )
                                    if (account.current) {
                                        Surface(
                                            shape = CircleShape,
                                            color = MaterialTheme.colorScheme.primary,
                                            contentColor = MaterialTheme.colorScheme.onPrimary,
                                        ) {
                                            Text(
                                                "Active",
                                                style = MaterialTheme.typography.labelSmall,
                                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                                            )
                                        }
                                    }
                                }
                                Text(
                                    roleLabel,
                                    style = MaterialTheme.typography.labelMedium,
                                    color = roleTint,
                                    fontWeight = FontWeight.SemiBold,
                                )
                                if (account.detail.isNotBlank() && !account.detail.equals(roleLabel, ignoreCase = true)) {
                                    Text(
                                        account.detail,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                            }
                            when {
                                state.switchingId == account.id -> CircularProgressIndicator(Modifier.size(22.dp), strokeWidth = 2.dp)
                                account.current -> Icon(
                                    Icons.Default.CheckCircle,
                                    contentDescription = "Current account",
                                    tint = MaterialTheme.colorScheme.primary,
                                    modifier = Modifier.size(22.dp),
                                )
                                else -> Icon(
                                    Lucide.ChevronRight,
                                    contentDescription = "Switch",
                                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.size(20.dp),
                                )
                            }
                        }
                    }
                }
                state.error?.let { message ->
                    item {
                        Text(message, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
                    }
                }
                item { Spacer(Modifier.height(16.dp)) }
            }
        }
    }
}

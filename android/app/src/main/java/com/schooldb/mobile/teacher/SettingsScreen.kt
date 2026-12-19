package com.schooldb.mobile.teacher

import android.content.Intent
import android.provider.Settings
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material.icons.outlined.LightMode
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.outlined.RestartAlt
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.app.NotificationManagerCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.composables.icons.lucide.ArrowLeft
import com.composables.icons.lucide.Lucide
import com.schooldb.mobile.BuildConfig
import com.schooldb.mobile.preferences.AppPreferences
import com.schooldb.mobile.preferences.StartTabPreference
import com.schooldb.mobile.ui.SchoolDbHeaderAction
import com.schooldb.mobile.ui.WorkspaceCard
import com.schooldb.mobile.ui.WorkspacePageHeader

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(
    onBack: () -> Unit,
    onSignOut: () -> Unit,
) {
    val preferences by AppPreferences.state.collectAsStateWithLifecycle()
    var showSignOutConfirmation by remember { mutableStateOf(false) }
    var showResetConfirmation by remember { mutableStateOf(false) }
    val context = androidx.compose.ui.platform.LocalContext.current
    val notificationsEnabled = NotificationManagerCompat.from(context).areNotificationsEnabled()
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
                        Text("Settings", style = MaterialTheme.typography.headlineSmall)
                        Text(
                            "App preferences & security",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                },
            )
        },
    ) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            item { SettingsSectionTitle("APPEARANCE") }
            item {
                SettingsCard {
                    SettingsHeader(
                        icon = Icons.Outlined.LightMode,
                        accent = Color(0xFFD97706),
                        title = "Light mode",
                        subtitle = "SchoolDB uses the same bright interface as the web app",
                    )
                }
            }

            item { SettingsSectionTitle("START SCREEN") }
            item {
                SettingsCard {
                    SettingsHeader(
                        icon = Icons.Outlined.Home,
                        accent = Color(0xFF4F46E5),
                        title = "Open SchoolDB on",
                        subtitle = "Used the next time the app starts",
                    )
                    StartTabPreference.entries.forEach { option ->
                        SettingsDivider()
                        ChoiceRow(
                            title = option.label,
                            selected = preferences.startTab == option,
                            onClick = { AppPreferences.setStartTab(option) },
                        )
                    }
                }
            }

            item { SettingsSectionTitle("NOTIFICATIONS") }
            item {
                SettingsCard {
                    ToggleRow(
                        icon = Icons.Outlined.Notifications,
                        accent = Color(0xFF2563EB),
                        title = "Unread notice badge",
                        subtitle = "Show the unread count on the Notices tab",
                        checked = preferences.showNoticeBadges,
                        onCheckedChange = AppPreferences::setNoticeBadges,
                    )
                    if (!notificationsEnabled) {
                        SettingsDivider()
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(15.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            SettingsIconTile(Icons.Outlined.Notifications, MaterialTheme.colorScheme.error)
                            Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                                Text("Push notifications are disabled", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
                                Text(
                                    "Enable them in Android settings to receive school alerts.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                            TextButton(onClick = {
                                context.startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                                    putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
                                })
                            }) { Text("Enable", fontWeight = FontWeight.SemiBold) }
                        }
                    }
                }
            }

            item { SettingsSectionTitle("SECURITY") }
            item {
                SettingsCard {
                    ToggleRow(
                        icon = Icons.Outlined.Lock,
                        accent = Color(0xFF059669),
                        title = "Secure app re-entry",
                        subtitle = "Use your device lock after leaving SchoolDB",
                        checked = preferences.secureReentry,
                        onCheckedChange = AppPreferences::setSecureReentry,
                    )
                }
            }

            item { SettingsSectionTitle("APP") }
            item {
                SettingsCard {
                    SettingsHeader(
                        icon = Icons.Outlined.Info,
                        accent = Color(0xFF4F46E5),
                        title = "SchoolDB for Android",
                        subtitle = "Version ${BuildConfig.VERSION_NAME} · Build ${BuildConfig.VERSION_CODE}",
                    )
                    SettingsDivider()
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(15.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        SettingsIconTile(Icons.Outlined.RestartAlt, Color(0xFF7C3AED))
                        Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                            Text("Reset app preferences", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
                            Text(
                                "Restore badge and start-screen defaults",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        TextButton(onClick = { showResetConfirmation = true }) {
                            Text("Reset", fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }

            item { RegisteredEmailCard() }

            item { SettingsSectionTitle("ACCOUNT") }
            item {
                val danger = Color(0xFFDC2626)
                OutlinedButton(
                    onClick = { showSignOutConfirmation = true },
                    modifier = Modifier.fillMaxWidth().height(50.dp),
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, danger.copy(alpha = 0.35f)),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = danger),
                ) {
                    Icon(Icons.AutoMirrored.Filled.Logout, contentDescription = null, modifier = Modifier.size(19.dp))
                    Spacer(Modifier.width(8.dp))
                    Text("Sign out", fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }

    if (showSignOutConfirmation) {
        AlertDialog(
            onDismissRequest = { showSignOutConfirmation = false },
            title = { Text("Sign out of SchoolDB?") },
            text = { Text("You’ll need to sign in again to access your school workspace.") },
            confirmButton = {
                Button(
                    onClick = {
                        showSignOutConfirmation = false
                        onSignOut()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFDC2626)),
                ) { Text("Sign out") }
            },
            dismissButton = {
                TextButton(onClick = { showSignOutConfirmation = false }) { Text("Cancel") }
            },
        )
    }

    if (showResetConfirmation) {
        AlertDialog(
            onDismissRequest = { showResetConfirmation = false },
            title = { Text("Reset preferences?") },
            text = { Text("The notice badge and start screen will return to their defaults.") },
            confirmButton = {
                Button(onClick = {
                    AppPreferences.reset()
                    showResetConfirmation = false
                }) { Text("Reset") }
            },
            dismissButton = {
                TextButton(onClick = { showResetConfirmation = false }) { Text("Cancel") }
            },
        )
    }
}

@Composable
private fun SettingsCard(content: @Composable () -> Unit) {
    WorkspaceCard(Modifier.fillMaxWidth()) {
        content()
    }
}

@Composable
private fun SettingsIconTile(icon: ImageVector, accent: Color) {
    Surface(
        modifier = Modifier.size(38.dp),
        shape = RoundedCornerShape(10.dp),
        color = accent.copy(alpha = 0.11f),
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(icon, contentDescription = null, tint = accent, modifier = Modifier.size(19.dp))
        }
    }
}

@Composable
private fun SettingsHeader(icon: ImageVector, accent: Color, title: String, subtitle: String) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(15.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        SettingsIconTile(icon, accent)
        Column(Modifier.weight(1f).padding(start = 12.dp)) {
            Text(title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
            Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
private fun ChoiceRow(title: String, selected: Boolean, onClick: () -> Unit) {
    Row(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onClick)
            .padding(horizontal = 15.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        RadioButton(selected = selected, onClick = onClick)
        Text(title, modifier = Modifier.padding(start = 8.dp), style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Medium)
    }
}

@Composable
private fun ToggleRow(
    icon: ImageVector,
    accent: Color,
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth().clickable { onCheckedChange(!checked) }.padding(15.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        SettingsIconTile(icon, accent)
        Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
            Text(title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
            Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Switch(checked = checked, onCheckedChange = onCheckedChange)
    }
}

@Composable
private fun SettingsDivider() {
    HorizontalDivider(
        modifier = Modifier.padding(start = 65.dp),
        color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f),
    )
}

@Composable
private fun SettingsSectionTitle(text: String) {
    Text(
        text,
        style = MaterialTheme.typography.labelSmall,
        fontWeight = FontWeight.Bold,
        letterSpacing = 1.2.sp,
        color = MaterialTheme.colorScheme.primary,
        modifier = Modifier.padding(top = 4.dp),
    )
}

private val StartTabPreference.label: String
    get() = when (this) {
        StartTabPreference.HOME -> "Home"
        StartTabPreference.ATTENDANCE -> "Attendance"
    }

package com.schooldb.mobile.teacher

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Email
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.clerk.api.Clerk
import com.schooldb.mobile.network.AuthenticatedApiClient
import com.schooldb.mobile.network.SchoolContext
import com.schooldb.mobile.ui.WorkspaceCard
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

@Composable
internal fun RegisteredEmailCard() {
    val userId = Clerk.activeUser?.id ?: return
    val school = runCatching { SchoolContext.schoolSlug() }.getOrNull() ?: return
    key(userId, school) {
        val repository = remember { AuthenticatedApiClient() }
        var email by remember { mutableStateOf("") }
        var status by remember { mutableStateOf<String?>(null) }
        var supported by remember { mutableStateOf(true) }
        var failed by remember { mutableStateOf(false) }
        var refresh by remember { mutableIntStateOf(0) }
        LaunchedEffect(refresh) {
            failed = false
            try {
                val data = withContext(Dispatchers.IO) {
                    repository.get("api/v1/profile/login-email")
                }
                supported = data.optBoolean("supported")
                email = data.optString("email")
                status = data.optString("emailStatus")
            } catch (error: CancellationException) {
                throw error
            } catch (_: Exception) {
                failed = true
            }
        }
        if (supported) {
            val (badgeLabel, badgeTint) = when {
                failed -> "Unavailable" to Color(0xFFDC2626)
                status == "VERIFIED" -> "Verified" to Color(0xFF059669)
                status == "PENDING" -> "Pending" to Color(0xFFD97706)
                status == "EXISTING" -> "Active" to Color(0xFF4F46E5)
                status == "NOT_REGISTERED" -> "Not set" to MaterialTheme.colorScheme.onSurfaceVariant
                else -> "Checking" to MaterialTheme.colorScheme.primary
            }
            WorkspaceCard(modifier = Modifier.fillMaxWidth()) {
                Column(
                    modifier = Modifier.fillMaxWidth().padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Surface(
                            modifier = Modifier.size(38.dp),
                            shape = RoundedCornerShape(10.dp),
                            color = MaterialTheme.colorScheme.primary.copy(alpha = 0.11f),
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(
                                    imageVector = Icons.Outlined.Email,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.primary,
                                    modifier = Modifier.size(19.dp),
                                )
                            }
                        }
                        Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                            Text(
                                text = "Registered login email",
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                            )
                            if (email.isNotBlank()) {
                                Text(
                                    text = email,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                        }
                        Surface(
                            shape = CircleShape,
                            color = badgeTint.copy(alpha = 0.12f),
                        ) {
                            Text(
                                text = badgeLabel,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                color = badgeTint,
                            )
                        }
                    }
                    Text(
                        text = when {
                            failed -> "Could not load registered email."
                            status == "PENDING" -> "Ready for email OTP login. Your first successful email sign-in confirms this address."
                            status == "VERIFIED" -> "Verified — email OTP login enabled."
                            status == "EXISTING" -> "Existing email login is active for this account."
                            status == "NOT_REGISTERED" -> "Ask your school administrator to register an email."
                            else -> "Loading…"
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    OutlinedButton(
                        onClick = { refresh++ },
                        modifier = Modifier.fillMaxWidth().height(42.dp),
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                    ) {
                        Icon(Icons.Outlined.Refresh, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Refresh status", fontWeight = FontWeight.SemiBold)
                    }
                }
            }
        }
    }
}

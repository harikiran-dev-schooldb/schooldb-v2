package com.schooldb.mobile.teacher

import com.schooldb.mobile.ui.WorkspacePanel
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.clerk.api.Clerk
import com.schooldb.mobile.network.AuthenticatedApiClient
import com.schooldb.mobile.network.SchoolContext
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
            } catch (error: CancellationException) { throw error }
            catch (_: Exception) { failed = true }
        }
        if (supported) {
            WorkspacePanel(modifier = Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Registered login email", fontWeight = FontWeight.Bold)
                    if (email.isNotBlank()) Text(email)
                    Text(when {
                        failed -> "Could not load registered email."
                        status == "PENDING" -> "Ready for email OTP login. Your first successful email sign-in confirms this address."
                        status == "VERIFIED" -> "Verified — email OTP login enabled"
                        status == "EXISTING" -> "Existing email login"
                        status == "NOT_REGISTERED" -> "Ask your school administrator to register an email."
                        else -> "Loading…"
                    }, style = MaterialTheme.typography.bodySmall)
                    TextButton(onClick = { refresh++ }) { Text("Refresh status") }
                }
            }
        }
    }
}

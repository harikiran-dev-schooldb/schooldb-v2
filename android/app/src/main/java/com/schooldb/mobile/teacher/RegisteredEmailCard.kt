package com.schooldb.mobile.teacher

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
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

@Composable
internal fun RegisteredEmailCard() {
    val userId = Clerk.activeUser?.id ?: return
    val school = runCatching { SchoolContext.schoolSlug() }.getOrNull() ?: return
    key(userId, school) {
        val repository = remember { AuthenticatedApiClient() }
        val scope = rememberCoroutineScope()
        var email by remember { mutableStateOf("") }
        var status by remember { mutableStateOf<String?>(null) }
        var supported by remember { mutableStateOf(true) }
        var code by remember { mutableStateOf("") }
        var sent by remember { mutableStateOf(false) }
        var busy by remember { mutableStateOf(false) }
        var message by remember { mutableStateOf<String?>(null) }

        suspend fun load() {
            val data = withContext(Dispatchers.IO) {
                repository.get("api/v1/profile/login-email")
            }
            supported = data.optBoolean("supported")
            email = data.optString("email")
            status = data.optString("emailStatus")
            sent = false
            code = ""
        }

        fun refresh() {
            if (busy) return
            busy = true
            message = null
            scope.launch {
                try { load() }
                catch (error: CancellationException) { throw error }
                catch (error: Exception) { message = "Could not load registered email. Try again." }
                finally { busy = false }
            }
        }

        fun submit(action: String) {
            if (busy || status != "PENDING") return
            busy = true
            message = null
            scope.launch {
                try {
                    check(Clerk.activeUser?.id == userId) { "Account changed. Reopen settings." }
                    check(SchoolContext.schoolSlug() == school) { "School changed. Reopen settings." }
                    val body = JSONObject().put("action", action).put("expectedEmail", email)
                    if (action == "VERIFY") body.put("code", code)
                    val data = withContext(Dispatchers.IO) {
                        repository.post("api/v1/profile/login-email", body)
                    }
                    status = data.optString("emailStatus")
                    if (action == "SEND") {
                        sent = true
                        message = "Verification code sent. Check your inbox."
                    } else {
                        sent = false
                        code = ""
                        message = "Email login enabled."
                    }
                } catch (error: CancellationException) { throw error }
                catch (error: Exception) { message = error.message ?: "Verification failed. Try again." }
                finally { busy = false }
            }
        }

        LaunchedEffect(Unit) {
            busy = true
            try { load() }
            catch (error: CancellationException) { throw error }
            catch (error: Exception) { message = "Could not load registered email. Try again." }
            finally { busy = false }
        }
        if (supported) {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Registered login email", fontWeight = FontWeight.Bold)
                    if (email.isNotBlank()) Text(email)
                    Text(when (status) {
                        "PENDING" -> "Verification required"
                        "VERIFIED" -> "Verified — email OTP login enabled"
                        "EXISTING" -> "Existing email login"
                        "NOT_REGISTERED" -> "Ask your school administrator to register an email."
                        else -> if (busy) "Loading…" else "Status unavailable"
                    }, style = MaterialTheme.typography.bodySmall)
                    if (status == "PENDING") {
                        OutlinedButton(onClick = { submit("SEND") }, enabled = !busy) {
                            Text(if (sent) "Resend code" else "Send verification code")
                        }
                        if (sent) {
                            OutlinedTextField(
                                value = code,
                                onValueChange = { code = it.filter(Char::isDigit).take(6) },
                                label = { Text("Six-digit code") },
                                singleLine = true,
                                enabled = !busy,
                                modifier = Modifier.fillMaxWidth(),
                                keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(
                                    keyboardType = androidx.compose.ui.text.input.KeyboardType.NumberPassword,
                                ),
                            )
                            Button(onClick = { submit("VERIFY") }, enabled = !busy && code.length == 6) {
                                Text("Verify email")
                            }
                        }
                    }
                    message?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
                    TextButton(onClick = { refresh() }, enabled = !busy) { Text("Refresh status") }
                }
            }
        }
    }
}

package com.schooldb.support

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.clerk.api.Clerk
import com.schooldb.support.tickets.SupportRepository
import com.schooldb.support.tickets.SupportApiException
import kotlinx.coroutines.CancellationException

/** Internal activity: authentication and account selection remain with SchoolDB. */
class EmbeddedSupportActivity : ComponentActivity() {
    private var boundIdentity: EmbeddedSupportIdentity? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        val school = intent.getStringExtra("school").orEmpty()
        val userId = intent.getStringExtra("user").orEmpty()
        val sessionId = intent.getStringExtra("session").orEmpty()
        val ticket = mutableStateOf(intent.getStringExtra("ticketId"))
        if (school.isBlank() || userId.isBlank() || sessionId.isBlank()) {
            finish()
            return
        }
        setContent {
            SupportTheme {
                val initialized by Clerk.isInitialized.collectAsStateWithLifecycle()
                val user by Clerk.userFlow.collectAsStateWithLifecycle()
                val session by Clerk.sessionFlow.collectAsStateWithLifecycle()
                val matches = initialized && user?.id == userId && session?.id == sessionId &&
                    session?.status == com.clerk.api.session.Session.SessionStatus.ACTIVE
                var attempt by remember { mutableIntStateOf(0) }
                var authorized by remember { mutableStateOf(false) }
                var failure by remember { mutableStateOf<String?>(null) }
                LaunchedEffect(matches, initialized, attempt) {
                    authorized = false
                    failure = null
                    if (!initialized) return@LaunchedEffect
                    if (!matches) {
                        failure = "Your SchoolDB session changed. Return and open Support again."
                        return@LaunchedEffect
                    }
                    val identity = EmbeddedSupportIdentity(school, userId, sessionId)
                    boundIdentity = identity
                    EmbeddedSupportSession.current = identity
                    try {
                        // Existing support endpoint checks tenant, module permission and visibility.
                        // Never display cached support tickets before authorization.
                        SupportRepository().tickets(school)
                        if (!identity.isCurrent()) {
                            failure = "Your SchoolDB session changed."
                            return@LaunchedEffect
                        }
                        getSharedPreferences("support_session", MODE_PRIVATE).edit()
                            .putString("school", school).putString("notification_owner", userId).apply()
                        authorized = true
                    } catch (cancelled: CancellationException) {
                        throw cancelled
                    } catch (e: SupportApiException) {
                        failure = if (e.statusCode == 403) "Support is not available for this account."
                            else "Could not verify support access. Please try again."
                    } catch (_: Exception) {
                        failure = "Could not verify support access. Check your connection and retry."
                    }
                }
                if (matches && authorized && boundIdentity?.isCurrent() == true) {
                    SupportApp(
                        notificationTicketId = ticket.value,
                        notificationSchool = school,
                        embeddedSchool = school,
                        onExitWorkspace = { finish() },
                        onNotificationConsumed = { ticket.value = null; intent.removeExtra("ticketId") },
                    )
                } else {
                    Column(Modifier.fillMaxSize().safeDrawingPadding().padding(24.dp),
                        verticalArrangement = Arrangement.Center,
                        horizontalAlignment = Alignment.CenterHorizontally) {
                        if (failure == null) {
                            CircularProgressIndicator()
                            Spacer(Modifier.height(16.dp))
                            Text("Verifying school support access…")
                        } else {
                            Text(failure.orEmpty())
                            if (matches) TextButton(onClick = { attempt++ }) { Text("Retry") }
                        }
                        TextButton(onClick = { finish() }) { Text("Return to SchoolDB") }
                    }
                }
            }
        }
    }

    override fun onDestroy() {
        if (EmbeddedSupportSession.current === boundIdentity) {
            EmbeddedSupportSession.current = null
            getSharedPreferences("support_session", MODE_PRIVATE).edit()
                .remove("school").remove("notification_owner").apply()
        }
        super.onDestroy()
    }

    companion object {
        fun onTicketUpdate(school: String) {
            val identity = EmbeddedSupportSession.current ?: return
            if (identity.school != school || !identity.isCurrent()) return
            val updates = com.schooldb.support.notifications.SupportMessagingService.updates
            updates.value = school to (updates.value.second + 1)
        }

        fun open(context: Context, school: String, ticketId: String? = null) {
            val user = Clerk.activeUser?.id ?: return
            val session = Clerk.activeSession?.id ?: return
            context.startActivity(Intent(context, EmbeddedSupportActivity::class.java)
                .putExtra("school", school).putExtra("user", user).putExtra("session", session)
                .putExtra("ticketId", ticketId))
        }
    }
}

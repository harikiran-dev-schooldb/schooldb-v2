package com.schooldb.mobile.privacy
import com.schooldb.mobile.ui.SchoolDbPremiumDialog

import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.ShieldOff
import com.schooldb.mobile.ui.WorkspacePanel
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.TextButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.Icon
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.foundation.layout.Box
import android.content.Intent
import android.net.Uri
import androidx.compose.ui.platform.LocalContext
import com.schooldb.mobile.BuildConfig
import com.clerk.api.Clerk
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import com.schooldb.mobile.network.AuthenticatedApiClient
import com.schooldb.mobile.network.SchoolContext
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.net.URLEncoder

private const val CONTACT_PATH = "api/v1/contact-access"
private fun JSONObject.expiryLabel(): String = if (isNull("expiresAt")) "Never expires" else "Expires " + optString("expiresAt")
private fun JSONObject.rows(key: String): List<JSONObject> {
    val array = optJSONArray(key) ?: return emptyList()
    return (0 until array.length()).mapNotNull { array.optJSONObject(it) }
}

@Composable
internal fun ContactAccessPreviewPanel(compact: Boolean = false) {
    val school = runCatching { SchoolContext.schoolSlug() }.getOrNull() ?: return
    val userId = Clerk.activeUser?.id ?: return
    val context = LocalContext.current
    val api = remember(school, userId) { AuthenticatedApiClient() }
    val coroutine = rememberCoroutineScope()
    var data by remember(school, userId) { mutableStateOf<JSONObject?>(null) }
    var error by remember(school, userId) { mutableStateOf("") }
    var loadError by remember(school, userId) { mutableStateOf("") }
    var purpose by remember(school, userId) { mutableStateOf("") }
    var busy by remember(school, userId) { mutableStateOf(false) }
    var revision by remember(school, userId) { mutableStateOf(0) }
    var scope by remember(school, userId) { mutableStateOf("SELECTED") }
    var classIds by remember(school, userId) { mutableStateOf(setOf<String>()) }
    var sectionIds by remember(school, userId) { mutableStateOf(setOf<String>()) }
    var staffSearch by remember(school, userId) { mutableStateOf("") }
    var staffFilter by remember(school, userId) { mutableStateOf("") }
    var staffPage by remember(school, userId) { mutableStateOf(0) }
    LaunchedEffect(api, revision, staffPage, staffFilter) {
        try {
            val value = withContext(Dispatchers.IO) { api.get("$CONTACT_PATH?staffPage=$staffPage&staffSearch="+URLEncoder.encode(staffFilter, "UTF-8"), 0L, true, false) }
            if (Clerk.activeUser?.id == userId && runCatching { SchoolContext.schoolSlug() }.getOrNull() == school) { data = value; loadError = "" }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            loadError = "Contact access is unavailable. Check your connection and permission, then retry."
            data = null
        }
    }
    val current = data
    if (current == null) {
        if (loadError.isNotBlank()) WorkspacePanel(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(12.dp)) {
                Text(loadError, color = MaterialTheme.colorScheme.error)
                OutlinedButton(onClick = { revision++ }) { Text("Retry contact access") }
            }
        }
        return
    }
    if (!current.optBoolean("enabled")) return
    fun action(body: JSONObject) {
        if (busy) return
        busy = true
        error = ""
        coroutine.launch {
            try {
                withContext(Dispatchers.IO) { api.post(CONTACT_PATH, body) }
                if (Clerk.activeUser?.id == userId && runCatching { SchoolContext.schoolSlug() }.getOrNull() == school) revision++
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                error = "Action unavailable. Check your permission and sign in again if needed."
            } finally { busy = false }
        }
    }
    val requests = current.rows("requests")
    val grants = current.rows("grants")
    val principal = current.optBoolean("isPrincipal")
    val teacher = current.optString("role") == "TEACHER"
    val pageInfo = current.optJSONObject("staffPage")
    val staffReady = if (pageInfo == null) staffPage == 0 && staffFilter.isBlank() else pageInfo.optInt("page") == staffPage && pageInfo.optString("search") == staffFilter
    var confirmDisable by remember(school, userId) { mutableStateOf<JSONObject?>(null) }
    confirmDisable?.let { staff ->
        com.schooldb.mobile.ui.SchoolDbConfirmDialog(
            eyebrow = "Privacy control",
            title = "Turn off contact access?",
            description = "Current grants will be revoked and pending requests rejected immediately.",
            confirmLabel = "Turn off",
            icon = Lucide.ShieldOff,
            tone = com.schooldb.mobile.ui.SchoolDbDialogTone.DESTRUCTIVE,
            pending = busy,
            onConfirm = {
                confirmDisable = null
                action(JSONObject().put("action","staff-access").put("input",JSONObject().put("membershipId",staff.optString("id")).put("enabled",false)))
            },
            onDismiss = { confirmDisable = null },
        )
    }
    WorkspacePanel(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Contact privacy centre", style = MaterialTheme.typography.titleMedium)
            Text("School-scoped access · Live only", style = MaterialTheme.typography.bodySmall)
            Text("Server-managed contacts use your authorised account access. School-held Vault contacts use approved-browser delivery. Storage encryption is active only after a verified deployment and migration.", style = MaterialTheme.typography.bodySmall)
            if (error.isNotBlank()) Text(error, color = MaterialTheme.colorScheme.error)
            if (!compact) OutlinedButton(onClick = { revision++ }) { Text("Refresh") }
            if (principal) {
                Text("Vault setup, encrypted delivery and recovery use your approved web browser. This app never receives the school's Vault key.", style = MaterialTheme.typography.bodySmall)
                OutlinedButton(onClick = {
                    val uri = Uri.parse(BuildConfig.API_BASE_URL).buildUpon().appendPath(school).appendPath("privacy-security").build()
                    context.startActivity(Intent(Intent.ACTION_VIEW, uri))
                }) { Text("Open Contact Vault in web") }
                OutlinedButton(onClick = {
                    val uri = Uri.parse(BuildConfig.API_BASE_URL).buildUpon().appendPath(school).appendPath("privacy-security").appendPath("contacts").build()
                    context.startActivity(Intent(Intent.ACTION_VIEW, uri))
                }) { Text("Encrypted school contacts in web") }
                val pending = requests.filter { it.optString("status") == "PENDING" }
                Text("${pending.size} pending · ${grants.count { it.optString("state") == "ACTIVE" }} active grants")
                pending.forEach { request ->
                    var hours by remember(request.optString("id")) { mutableStateOf<Long?>(null) }
                    Text(request.optString("name") + " · " + request.optString("role"), style = MaterialTheme.typography.titleSmall)
                    Text(request.optString("purpose"))
                    Text(request.optString("scope") + " · " + request.optString("createdAt"))
                    ContactChoice("Permission expiry", hours?.toString() ?: "never", listOf("never" to "Never expires (until revoked)", "1" to "1 hour", "24" to "1 day", "168" to "7 days")) { hours = it.toLongOrNull() }
                    if (hours == null) Text("Active until revoked. Account and scope checks still apply.", style = MaterialTheme.typography.bodySmall)
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Button(enabled = !busy, onClick = {
                            val input = JSONObject().put("scope", request.optString("scope"))
                                .put("classIds", request.optJSONArray("classIds") ?: JSONArray())
                                .put("sectionIds", request.optJSONArray("sectionIds") ?: JSONArray())
                                .put("expiresAt", hours?.let { Instant.now().plusSeconds(it * 3600L).toString() } ?: JSONObject.NULL)
                            action(JSONObject().put("action", "approve").put("id", request.optString("id")).put("input", input))
                        }) { Text("Approve scope") }
                        OutlinedButton(enabled = !busy, onClick = { action(JSONObject().put("action", "reject").put("id", request.optString("id"))) }) { Text("Reject") }
                    }
                }
                Text("Staff contact access", style = MaterialTheme.typography.titleSmall)
                OutlinedTextField(value=staffSearch,onValueChange={staffSearch=it.take(100)},label={Text("Find staff")},modifier=Modifier.fillMaxWidth(),singleLine=true)
                OutlinedButton(enabled=!busy,onClick={staffPage=0;staffFilter=staffSearch.trim()}) { Text("Search all staff") }
                if (!staffReady) Text("Loading staff page…")
                if (staffReady && current.rows("staff").isEmpty()) Text("No eligible staff on this page.")
                (if (staffReady) current.rows("staff") else emptyList()).forEach { staff ->
                    Text(staff.optString("name")+" · "+staff.optString("role"))
                    val enabled=staff.optBoolean("enabled")
                    OutlinedButton(enabled=!busy&&(enabled||staff.optBoolean("canRequest")),onClick={if(enabled)confirmDisable=staff else action(JSONObject().put("action","staff-access").put("input",JSONObject().put("membershipId",staff.optString("id")).put("enabled",true)))}) { Text(if(enabled) "Turn off" else "Allow new requests") }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    OutlinedButton(enabled=!busy && staffReady && staffPage>0,onClick={staffPage--}) { Text("Previous") }
                    Text("Page ${staffPage+1}")
                    OutlinedButton(enabled=!busy && staffReady && staffPage<10000 && pageInfo?.optBoolean("hasMore")==true,onClick={staffPage++}) { Text("Next") }
                }
                grants.take(20).forEach { grant ->
                    Text(grant.optString("name") + " · " + grant.optString("state") + " · " + grant.expiryLabel())
                    if (grant.optString("state") == "ACTIVE") OutlinedButton(enabled = !busy, onClick = { action(JSONObject().put("action", "revoke").put("id", grant.optString("id"))) }) { Text("Revoke") }
                }
                current.rows("alerts").take(10).forEach { alert -> Text(alert.optString("type") + " · " + alert.optString("actor") + " · " + alert.optInt("count"), color = MaterialTheme.colorScheme.error) }
                Text("Recent contact activity", style = MaterialTheme.typography.titleSmall)
                current.rows("events").take(10).forEach { event ->
                    Text(event.optString("actorName") + " · " + event.optString("action") + " · " + event.optString("createdAt"), style = MaterialTheme.typography.bodySmall)
                }
            } else {
                requests.take(5).forEach { request -> Text(request.optString("status") + " · " + request.optString("scope")) }
                grants.take(5).forEach { grant -> Text(grant.optString("state") + " · " + grant.expiryLabel()) }
                if (!current.optBoolean("requestsEnabled")) Text("The Principal has turned off contact access requests for this account.")
                if (current.optBoolean("requestsEnabled") && requests.none { it.optString("status") == "PENDING" } && grants.none { it.optString("state") == "ACTIVE" }) {
                    OutlinedTextField(value = purpose, onValueChange = { purpose = it.take(500) }, label = { Text("Request reason") }, modifier = Modifier.fillMaxWidth())
                    if (!teacher) {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            OutlinedButton(onClick = { scope = "SELECTED" }) { Text(if (scope == "SELECTED") "✓ Selected" else "Selected") }
                            OutlinedButton(onClick = { scope = "SCHOOL_WIDE" }) { Text(if (scope == "SCHOOL_WIDE") "✓ School-wide" else "School-wide") }
                        }
                        if (scope == "SELECTED") current.rows("classes").forEach { c ->
                            val id = c.optString("id")
                            OutlinedButton(onClick = { classIds = if (id in classIds) classIds - id else classIds + id }) { Text((if (id in classIds) "✓ " else "") + c.optString("name")) }
                            c.rows("sections").forEach { s ->
                                val sid = s.optString("id")
                                OutlinedButton(onClick = { sectionIds = if (sid in sectionIds) sectionIds - sid else sectionIds + sid }) { Text((if (sid in sectionIds) "✓ " else "") + c.optString("name") + " / " + s.optString("name")) }
                            }
                        }
                    }
                    Button(enabled = !busy && purpose.trim().length >= 3 && (teacher || scope == "SCHOOL_WIDE" || classIds.isNotEmpty() || sectionIds.isNotEmpty()), onClick = {
                        val selected = !teacher && scope == "SELECTED"
                        val input = JSONObject().put("purpose", purpose.trim()).put("scope", if (teacher) "ASSIGNED_CLASSES" else scope)
                            .put("classIds", JSONArray(if (selected) classIds.toList() else emptyList<String>()))
                            .put("sectionIds", JSONArray(if (selected) sectionIds.toList() else emptyList<String>()))
                        action(JSONObject().put("action", "request").put("input", input))
                    }) { Text("Request Principal approval") }
                }
            }
        }
    }
}

@Composable
internal fun ProtectedContactPanel(studentId: String, compact: Boolean = false) {
    val school = runCatching { SchoolContext.schoolSlug() }.getOrNull() ?: return
    val userId = Clerk.activeUser?.id ?: return
    val context = LocalContext.current
    val api = remember(school, userId) { AuthenticatedApiClient() }
    val coroutine = rememberCoroutineScope()
    var field by remember(studentId, school, userId) { mutableStateOf("phone") }
    var reason by remember(studentId, school, userId) { mutableStateOf("") }
    var phone by remember(studentId, school, userId) { mutableStateOf("") }
    var waiting by remember(studentId, school, userId) { mutableStateOf(false) }
    var busy by remember(studentId, school, userId) { mutableStateOf(false) }
    var error by remember(studentId, school, userId) { mutableStateOf("") }
    var work by remember(studentId, school, userId) { mutableStateOf<Job?>(null) }
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    fun hide() {
        work?.cancel()
        work = null
        phone = ""
        waiting = false
        busy = false
    }
    DisposableEffect(studentId, school, userId, lifecycle) {
        val observer = LifecycleEventObserver { _, event -> if (event == Lifecycle.Event.ON_PAUSE || event == Lifecycle.Event.ON_STOP) hide() }
        lifecycle.addObserver(observer)
        onDispose { lifecycle.removeObserver(observer); work?.cancel() }
    }
    WorkspacePanel(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text("Protected contacts", style = MaterialTheme.typography.titleMedium)
            Text(phone.ifEmpty { "•••• ••••••" }, style = MaterialTheme.typography.titleLarge)
            ContactChoice("Contact field", field, listOf("phone" to "Primary", "alternatePhone" to "Alternate", "fatherPhone" to "Father", "motherPhone" to "Mother", "guardianPhone" to "Guardian")) { hide(); field = it }
            ContactChoice("Viewing reason", reason, listOf("ATTENDANCE" to "Attendance", "EMERGENCY" to "Emergency", "PARENT_MEETING" to "Parent meeting", "OTHER" to "Other")) { hide(); reason = it }
            Button(enabled = !busy && reason.isNotBlank(), onClick = {
                if (phone.isNotEmpty()) hide() else {
                    busy = true
                    error = ""
                    work = coroutine.launch {
                        try {
                            val result = withContext(Dispatchers.IO) {
                                requestContactReveal(api, studentId, field, reason) {
                                    withContext(Dispatchers.Main) { waiting = true }
                                }
                            }
                            val remainingMs = minOf(30_000L, result.expiresAtMillis - System.currentTimeMillis())
                            if (remainingMs > 0 && lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED) && Clerk.activeUser?.id == userId && runCatching { SchoolContext.schoolSlug() }.getOrNull() == school) {
                                phone = result.value
                                busy = false
                                waiting = false
                                delay(remainingMs)
                                phone = ""
                            }
                        } catch (cancelled: CancellationException) {
                            throw cancelled
                        } catch (_: Exception) {
                            phone = ""
                            error = "Contact unavailable. Request permission or use the authorized Principal Vault."
                        } finally { busy = false; waiting = false }
                    }
                }
            }) { Icon(if (phone.isEmpty()) Icons.Filled.Visibility else Icons.Filled.VisibilityOff, contentDescription = null); Text(if (waiting) "Waiting for Principal…" else if (phone.isEmpty()) "Reveal contact" else "Hide contact", modifier = Modifier.padding(start = 6.dp)) }
            if (busy) TextButton(onClick = { hide() }) { Text("Cancel request") }
            if (waiting) Text("Ask the Principal to unlock the encrypted delivery inbox in an approved web browser.", style = MaterialTheme.typography.bodySmall)
            if (error.isNotBlank()) Text(error, color = MaterialTheme.colorScheme.error)
            Text("Live only · Hidden within 30 seconds or sooner when permission expires", style = MaterialTheme.typography.bodySmall)
            OutlinedButton(onClick = {
                hide()
                val uri = Uri.parse(BuildConfig.API_BASE_URL).buildUpon().appendPath(school).appendPath("students").appendPath(studentId).build()
                context.startActivity(Intent(Intent.ACTION_VIEW, uri))
            }) { Text("Request contact correction in web") }
        }
    }
    ContactAccessPreviewPanel(compact = compact)
}

@Composable
private fun ContactChoice(label: String, value: String, options: List<Pair<String, String>>, onChange: (String) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Box {
        OutlinedButton(onClick = { open = true }) { Text(options.find { it.first == value }?.second ?: label) }
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            options.forEach { (key, title) -> DropdownMenuItem(text = { Text(title) }, onClick = { open = false; onChange(key) }) }
        }
    }
}

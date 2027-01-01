package com.schooldb.mobile.privacy

import android.content.Intent
import android.net.Uri
import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.clerk.api.Clerk
import com.composables.icons.lucide.Activity
import com.composables.icons.lucide.Check
import com.composables.icons.lucide.ChevronDown
import com.composables.icons.lucide.ChevronLeft
import com.composables.icons.lucide.ChevronRight
import com.composables.icons.lucide.CircleAlert
import com.composables.icons.lucide.Clock
import com.composables.icons.lucide.Lock
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.RefreshCw
import com.composables.icons.lucide.Search
import com.composables.icons.lucide.Shield
import com.composables.icons.lucide.ShieldCheck
import com.composables.icons.lucide.ShieldOff
import com.schooldb.mobile.BuildConfig
import com.schooldb.mobile.network.AuthenticatedApiClient
import com.schooldb.mobile.network.SchoolContext
import com.schooldb.mobile.ui.SchoolDbConfirmDialog
import com.schooldb.mobile.ui.SchoolDbDialogTone
import com.schooldb.mobile.ui.WorkspacePanel
import com.schooldb.mobile.ui.theme.semanticColors
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.URLEncoder
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

private const val CONTACT_PATH = "api/v1/contact-access"

private val displayDateFormatter: DateTimeFormatter =
    DateTimeFormatter.ofPattern("d MMM, h:mm a", Locale.ENGLISH).withZone(ZoneId.systemDefault())

private fun JSONObject.expiryLabel(): String {
    if (isNull("expiresAt")) return "Never expires"
    val raw = optString("expiresAt")
    return formatContactTimestamp(raw)?.let { "Expires $it" } ?: "Expires $raw"
}

private fun formatContactTimestamp(raw: String): String? {
    if (raw.isBlank()) return null
    return runCatching { displayDateFormatter.format(Instant.parse(raw)) }.getOrNull()
}

private fun formatRoleLabel(raw: String): String = when (raw.uppercase(Locale.ENGLISH)) {
    "SCHOOL_ADMIN" -> "School Admin"
    "SUPER_ADMIN" -> "Super Admin"
    "PRINCIPAL" -> "Principal"
    "VICE_PRINCIPAL" -> "Vice Principal"
    "TEACHER" -> "Teacher"
    "ACCOUNTANT" -> "Accountant"
    "RECEPTIONIST" -> "Receptionist"
    "LIBRARIAN" -> "Librarian"
    "TRANSPORT_MANAGER" -> "Transport"
    "STAFF" -> "Staff"
    else -> raw.lowercase(Locale.ENGLISH).split('_').joinToString(" ") { part ->
        part.replaceFirstChar { it.titlecase(Locale.ENGLISH) }
    }
}

private fun formatScopeLabel(raw: String): String = when (raw.uppercase(Locale.ENGLISH)) {
    "SCHOOL_WIDE" -> "School-wide"
    "ASSIGNED_CLASSES" -> "Assigned classes"
    "SELECTED" -> "Selected classes"
    else -> raw.lowercase(Locale.ENGLISH).replace('_', ' ').replaceFirstChar { it.titlecase(Locale.ENGLISH) }
}

private fun initialsOf(name: String): String {
    val parts = name.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
    return when {
        parts.isEmpty() -> "?"
        parts.size == 1 -> parts[0].take(2).uppercase(Locale.ENGLISH)
        else -> (parts.first().take(1) + parts.last().take(1)).uppercase(Locale.ENGLISH)
    }
}

private fun JSONObject.rows(key: String): List<JSONObject> {
    val array = optJSONArray(key) ?: return emptyList()
    return (0 until array.length()).mapNotNull { array.optJSONObject(it) }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun ContactAccessPreviewPanel(compact: Boolean = false) {
    val school = runCatching { SchoolContext.schoolSlug() }.getOrNull() ?: return
    val userId = Clerk.activeUser?.id ?: return
    val context = LocalContext.current
    val api = remember(school, userId) { AuthenticatedApiClient() }
    val coroutine = rememberCoroutineScope()
    val semantics = MaterialTheme.semanticColors
    val primary = MaterialTheme.colorScheme.primary
    val surfaceVariant = MaterialTheme.colorScheme.surfaceVariant
    val outlineVariant = MaterialTheme.colorScheme.outlineVariant

    var data by remember(school, userId) { mutableStateOf<JSONObject?>(null) }
    var error by remember(school, userId) { mutableStateOf("") }
    var loadError by remember(school, userId) { mutableStateOf("") }
    var purpose by remember(school, userId) { mutableStateOf("") }
    var busy by remember(school, userId) { mutableStateOf(false) }
    var revision by remember(school, userId) { mutableIntStateOf(0) }
    var scope by remember(school, userId) { mutableStateOf("SELECTED") }
    var classIds by remember(school, userId) { mutableStateOf(setOf<String>()) }
    var sectionIds by remember(school, userId) { mutableStateOf(setOf<String>()) }
    var staffSearch by remember(school, userId) { mutableStateOf("") }
    var staffFilter by remember(school, userId) { mutableStateOf("") }
    var staffPage by remember(school, userId) { mutableIntStateOf(0) }

    LaunchedEffect(api, revision, staffPage, staffFilter) {
        try {
            val value = withContext(Dispatchers.IO) {
                api.get(
                    "$CONTACT_PATH?staffPage=$staffPage&staffSearch=" + URLEncoder.encode(staffFilter, "UTF-8"),
                    0L,
                    true,
                    false,
                )
            }
            if (Clerk.activeUser?.id == userId && runCatching { SchoolContext.schoolSlug() }.getOrNull() == school) {
                data = value
                loadError = ""
            }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            loadError = "Contact access is unavailable. Check your connection and permission, then retry."
            data = null
        }
    }

    val current = data
    if (current == null) {
        if (loadError.isNotBlank()) {
            WorkspacePanel(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Box(
                            Modifier
                                .size(34.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(semantics.danger.container),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(Lucide.CircleAlert, contentDescription = null, tint = semantics.danger.accent, modifier = Modifier.size(18.dp))
                        }
                        Text(loadError, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
                    }
                    OutlinedButton(onClick = { revision++ }, shape = RoundedCornerShape(10.dp)) {
                        Icon(Lucide.RefreshCw, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Retry contact access")
                    }
                }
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
                if (Clerk.activeUser?.id == userId && runCatching { SchoolContext.schoolSlug() }.getOrNull() == school) {
                    if (body.optString("action") == "request") {
                        purpose = ""
                        classIds = emptySet()
                        sectionIds = emptySet()
                    }
                    revision++
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                error = "Action unavailable. Check your permission and sign in again if needed."
            } finally {
                busy = false
            }
        }
    }

    val requests = current.rows("requests")
    val grants = current.rows("grants")
    val principal = current.optBoolean("isPrincipal")
    val teacher = current.optString("role") == "TEACHER"
    val pageInfo = current.optJSONObject("staffPage")
    val staffReady = if (pageInfo == null) {
        staffPage == 0 && staffFilter.isBlank()
    } else {
        pageInfo.optInt("page") == staffPage && pageInfo.optString("search") == staffFilter
    }
    var confirmDisable by remember(school, userId) { mutableStateOf<JSONObject?>(null) }

    confirmDisable?.let { staff ->
        SchoolDbConfirmDialog(
            eyebrow = "Privacy control",
            title = "Turn off contact access?",
            description = "Current grants for ${staff.optString("name")} will be revoked and pending requests rejected immediately.",
            confirmLabel = "Turn off",
            icon = Lucide.ShieldOff,
            tone = SchoolDbDialogTone.DESTRUCTIVE,
            pending = busy,
            onConfirm = {
                confirmDisable = null
                action(
                    JSONObject()
                        .put("action", "staff-access")
                        .put("input", JSONObject().put("membershipId", staff.optString("id")).put("enabled", false)),
                )
            },
            onDismiss = { confirmDisable = null },
        )
    }

    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        // 1. Header & security boundary card
        WorkspacePanel(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Box(
                        Modifier
                            .size(40.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(primary.copy(alpha = 0.12f)),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(Lucide.ShieldCheck, contentDescription = null, tint = primary, modifier = Modifier.size(20.dp))
                    }
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            "Contact privacy centre",
                            modifier = Modifier.semantics { heading() },
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                        )
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Text(
                                "School-scoped access",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                            Text("·", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Surface(
                                shape = RoundedCornerShape(999.dp),
                                color = semantics.success.container,
                            ) {
                                Row(
                                    Modifier.padding(horizontal = 7.dp, vertical = 2.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                                ) {
                                    Box(Modifier.size(6.dp).clip(CircleShape).background(semantics.success.accent))
                                    Text(
                                        "Live only",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = semantics.success.onContainer,
                                        fontWeight = FontWeight.SemiBold,
                                    )
                                }
                            }
                        }
                    }
                    if (!compact) {
                        IconButton(
                            onClick = { revision++ },
                            enabled = !busy,
                            modifier = Modifier
                                .size(36.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(surfaceVariant.copy(alpha = 0.6f))
                                .semantics { contentDescription = "Refresh contact privacy centre" },
                        ) {
                            Icon(Lucide.RefreshCw, contentDescription = null, tint = primary, modifier = Modifier.size(16.dp))
                        }
                    }
                }

                // Inline concise boundary note
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    color = surfaceVariant.copy(alpha = 0.45f),
                    border = BorderStroke(0.75.dp, outlineVariant.copy(alpha = 0.6f)),
                ) {
                    Row(
                        Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.Top,
                    ) {
                        Icon(
                            Lucide.Lock,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.padding(top = 2.dp).size(15.dp),
                        )
                        Text(
                            if (principal) {
                                "Vault setup, encrypted delivery and recovery use your approved web browser. This app never receives the school's Vault key."
                            } else {
                                "Your Principal controls contact access. Numbers are shown briefly and each reveal is recorded."
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            lineHeight = 17.sp,
                        )
                    }
                }

                if (error.isNotBlank()) {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(10.dp),
                        color = semantics.danger.container,
                    ) {
                        Row(
                            Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Icon(Lucide.CircleAlert, contentDescription = null, tint = semantics.danger.accent, modifier = Modifier.size(16.dp))
                            Text(error, color = semantics.danger.onContainer, style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
                        }
                    }
                }

                if (principal) {
                    val pendingCount = requests.count { it.optString("status") == "PENDING" }
                    val activeGrantsCount = grants.count { it.optString("state") == "ACTIVE" }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        PrivacyStatTile(
                            label = "Pending requests",
                            value = pendingCount.toString(),
                            accent = if (pendingCount > 0) semantics.warning.accent else MaterialTheme.colorScheme.onSurfaceVariant,
                            softBg = if (pendingCount > 0) semantics.warning.container else surfaceVariant.copy(alpha = 0.55f),
                            modifier = Modifier.weight(1f),
                        )
                        PrivacyStatTile(
                            label = "Active grants",
                            value = activeGrantsCount.toString(),
                            accent = if (activeGrantsCount > 0) semantics.success.accent else MaterialTheme.colorScheme.onSurfaceVariant,
                            softBg = if (activeGrantsCount > 0) semantics.success.container else surfaceVariant.copy(alpha = 0.55f),
                            modifier = Modifier.weight(1f),
                        )
                    }
                }
            }
        }

        if (principal) {
            // 2. Web Vault shortcuts (grouped row card)
            WorkspacePanel(Modifier.fillMaxWidth()) {
                Column {
                    PrivacyWebLinkRow(
                        icon = Lucide.Shield,
                        title = "Open Contact Vault in web",
                        subtitle = "Key setup, delivery inbox & recovery",
                        tint = primary,
                        onClick = {
                            val uri = Uri.parse(BuildConfig.API_BASE_URL).buildUpon()
                                .appendPath(school)
                                .appendPath("privacy-security")
                                .build()
                            context.startActivity(Intent(Intent.ACTION_VIEW, uri))
                        },
                    )
                    HorizontalDivider(
                        modifier = Modifier.padding(start = 66.dp, end = 16.dp),
                        thickness = 0.75.dp,
                        color = outlineVariant.copy(alpha = 0.6f),
                    )
                    PrivacyWebLinkRow(
                        icon = Lucide.Lock,
                        title = "Encrypted school contacts in web",
                        subtitle = "Browse & edit protected records in browser",
                        tint = semantics.success.accent,
                        onClick = {
                            val uri = Uri.parse(BuildConfig.API_BASE_URL).buildUpon()
                                .appendPath(school)
                                .appendPath("privacy-security")
                                .appendPath("contacts")
                                .build()
                            context.startActivity(Intent(Intent.ACTION_VIEW, uri))
                        },
                    )
                }
            }

            // 3. Pending approval requests (shown only when present)
            val pending = requests.filter { it.optString("status") == "PENDING" }
            if (pending.isNotEmpty()) {
                WorkspacePanel(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Text(
                                "Pending approvals",
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                            )
                            Surface(shape = RoundedCornerShape(999.dp), color = semantics.warning.container) {
                                Text(
                                    pending.size.toString(),
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = semantics.warning.onContainer,
                                )
                            }
                        }

                        pending.forEachIndexed { idx, request ->
                            if (idx > 0) HorizontalDivider(thickness = 0.75.dp, color = outlineVariant.copy(alpha = 0.6f))
                            var hours by remember(request.optString("id")) { mutableStateOf<Long?>(null) }
                            val selectedScope = describeContactScope(request, current.optJSONArray("classes"))
                            val reqName = request.optString("name")
                            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                                ) {
                                    InitialsAvatar(name = reqName, tint = semantics.warning.accent, bg = semantics.warning.container)
                                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                        Text(
                                            reqName,
                                            style = MaterialTheme.typography.bodyLarge,
                                            fontWeight = FontWeight.SemiBold,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                        Row(
                                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                        ) {
                                            RolePill(formatRoleLabel(request.optString("role")))
                                            Text(
                                                formatScopeLabel(request.optString("scope")),
                                                style = MaterialTheme.typography.labelSmall,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            )
                                        }
                                    }
                                }

                                selectedScope.lines.forEach { scopeLine ->
                                    Text(scopeLine, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
                                }
                                if (request.optString("purpose").isNotBlank()) {
                                    Text(
                                        request.optString("purpose"),
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = MaterialTheme.colorScheme.onSurface,
                                    )
                                }
                                formatContactTimestamp(request.optString("createdAt"))?.let { ts ->
                                    Text(
                                        "Requested $ts",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }

                                ContactChoice(
                                    label = "Permission expiry",
                                    value = hours?.toString() ?: "never",
                                    options = listOf(
                                        "never" to "Never expires (until revoked)",
                                        "1" to "1 hour",
                                        "24" to "1 day",
                                        "168" to "7 days",
                                    ),
                                    leadingIcon = Lucide.Clock,
                                ) { hours = it.toLongOrNull() }

                                if (hours == null) {
                                    Text(
                                        "Active until revoked. Account and scope checks still apply.",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }

                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    Button(
                                        enabled = !busy && selectedScope.valid,
                                        shape = RoundedCornerShape(10.dp),
                                        modifier = Modifier.weight(1f),
                                        onClick = {
                                            val input = JSONObject()
                                                .put("scope", request.optString("scope"))
                                                .put("classIds", request.optJSONArray("classIds") ?: JSONArray())
                                                .put("sectionIds", request.optJSONArray("sectionIds") ?: JSONArray())
                                                .put(
                                                    "expiresAt",
                                                    hours?.let { Instant.now().plusSeconds(it * 3600L).toString() } ?: JSONObject.NULL,
                                                )
                                            action(JSONObject().put("action", "approve").put("id", request.optString("id")).put("input", input))
                                        },
                                    ) {
                                        Icon(Lucide.Check, contentDescription = null, modifier = Modifier.size(16.dp))
                                        Spacer(Modifier.width(6.dp))
                                        Text("Approve scope")
                                    }
                                    OutlinedButton(
                                        enabled = !busy,
                                        shape = RoundedCornerShape(10.dp),
                                        onClick = { action(JSONObject().put("action", "reject").put("id", request.optString("id"))) },
                                    ) {
                                        Text("Reject")
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // 4. Staff contact access directory card
            val staffRows = if (staffReady) current.rows("staff") else emptyList()
            WorkspacePanel(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(vertical = 16.dp)) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                "Staff contact access",
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                            )
                            Text(
                                "Control who can request student phone access",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }

                    Spacer(Modifier.height(12.dp))

                    // Single-row search bar + Search button
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        OutlinedTextField(
                            value = staffSearch,
                            onValueChange = { staffSearch = it.take(100) },
                            placeholder = { Text("Find staff by name", maxLines = 1, overflow = TextOverflow.Ellipsis) },
                            leadingIcon = {
                                Icon(
                                    Lucide.Search,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.size(18.dp),
                                )
                            },
                            trailingIcon = if (staffSearch.isNotEmpty()) {
                                {
                                    IconButton(
                                        onClick = {
                                            staffSearch = ""
                                            staffPage = 0
                                            staffFilter = ""
                                        },
                                    ) {
                                        Icon(Icons.Filled.Close, contentDescription = "Clear search", modifier = Modifier.size(18.dp))
                                    }
                                }
                            } else {
                                null
                            },
                            singleLine = true,
                            shape = RoundedCornerShape(12.dp),
                            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                            keyboardActions = KeyboardActions(
                                onSearch = {
                                    staffPage = 0
                                    staffFilter = staffSearch.trim()
                                },
                            ),
                            colors = OutlinedTextFieldDefaults.colors(
                                unfocusedBorderColor = outlineVariant,
                                focusedBorderColor = primary,
                                unfocusedContainerColor = surfaceVariant.copy(alpha = 0.28f),
                                focusedContainerColor = MaterialTheme.colorScheme.surface,
                            ),
                            modifier = Modifier.weight(1f),
                        )
                        Button(
                            enabled = !busy,
                            onClick = {
                                staffPage = 0
                                staffFilter = staffSearch.trim()
                            },
                            shape = RoundedCornerShape(12.dp),
                            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 14.dp),
                        ) {
                            Text("Search")
                        }
                    }

                    Spacer(Modifier.height(10.dp))

                    when {
                        !staffReady -> {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 16.dp, vertical = 18.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.Center,
                            ) {
                                CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp)
                                Spacer(Modifier.width(10.dp))
                                Text(
                                    "Loading staff page…",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }

                        staffRows.isEmpty() -> {
                            Text(
                                "No eligible staff found on this page.",
                                modifier = Modifier.padding(horizontal = 16.dp, vertical = 18.dp),
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }

                        else -> {
                            staffRows.forEachIndexed { idx, staff ->
                                if (idx > 0) {
                                    HorizontalDivider(
                                        modifier = Modifier.padding(start = 66.dp, end = 16.dp),
                                        thickness = 0.75.dp,
                                        color = outlineVariant.copy(alpha = 0.55f),
                                    )
                                }
                                val name = staff.optString("name")
                                val role = formatRoleLabel(staff.optString("role"))
                                val enabled = staff.optBoolean("enabled")
                                val canRequest = staff.optBoolean("canRequest")
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 16.dp, vertical = 11.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                                ) {
                                    InitialsAvatar(
                                        name = name,
                                        tint = if (enabled) primary else MaterialTheme.colorScheme.onSurfaceVariant,
                                        bg = if (enabled) primary.copy(alpha = 0.12f) else surfaceVariant.copy(alpha = 0.65f),
                                    )
                                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                        Text(
                                            name,
                                            style = MaterialTheme.typography.bodyMedium,
                                            fontWeight = FontWeight.SemiBold,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                                        ) {
                                            RolePill(role)
                                            Text(
                                                if (enabled) "Allowed" else "Off",
                                                style = MaterialTheme.typography.labelSmall,
                                                color = if (enabled) semantics.success.accent else MaterialTheme.colorScheme.onSurfaceVariant,
                                                fontWeight = FontWeight.Medium,
                                            )
                                        }
                                    }
                                    if (enabled) {
                                        OutlinedButton(
                                            enabled = !busy,
                                            onClick = { confirmDisable = staff },
                                            shape = RoundedCornerShape(10.dp),
                                            border = BorderStroke(1.dp, semantics.danger.border),
                                            colors = ButtonDefaults.outlinedButtonColors(contentColor = semantics.danger.accent),
                                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                                            modifier = Modifier.height(34.dp),
                                        ) {
                                            Text("Turn off", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold)
                                        }
                                    } else {
                                        Button(
                                            enabled = !busy && canRequest,
                                            onClick = {
                                                action(
                                                    JSONObject()
                                                        .put("action", "staff-access")
                                                        .put("input", JSONObject().put("membershipId", staff.optString("id")).put("enabled", true)),
                                                )
                                            },
                                            shape = RoundedCornerShape(10.dp),
                                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                                            modifier = Modifier
                                                .height(34.dp)
                                                .semantics { contentDescription = "Allow new requests for $name" },
                                        ) {
                                            Text("Allow", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold)
                                        }
                                    }
                                }
                            }
                        }
                    }

                    HorizontalDivider(
                        modifier = Modifier.padding(top = 8.dp),
                        thickness = 0.75.dp,
                        color = outlineVariant.copy(alpha = 0.55f),
                    )

                    // Pagination bar
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(start = 16.dp, end = 16.dp, top = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        OutlinedButton(
                            enabled = !busy && staffReady && staffPage > 0,
                            onClick = { staffPage-- },
                            shape = RoundedCornerShape(10.dp),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                            modifier = Modifier.height(36.dp),
                        ) {
                            Icon(Lucide.ChevronLeft, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(4.dp))
                            Text("Previous", style = MaterialTheme.typography.labelMedium)
                        }
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = surfaceVariant.copy(alpha = 0.55f),
                        ) {
                            Text(
                                "Page ${staffPage + 1}",
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 5.dp),
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.SemiBold,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        OutlinedButton(
                            enabled = !busy && staffReady && staffPage < 10000 && pageInfo?.optBoolean("hasMore") == true,
                            onClick = { staffPage++ },
                            shape = RoundedCornerShape(10.dp),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                            modifier = Modifier.height(36.dp),
                        ) {
                            Text("Next", style = MaterialTheme.typography.labelMedium)
                            Spacer(Modifier.width(4.dp))
                            Icon(Lucide.ChevronRight, contentDescription = null, modifier = Modifier.size(16.dp))
                        }
                    }
                }
            }

            // 5. Grants card (if any)
            val grantRows = grants.take(20)
            if (grantRows.isNotEmpty()) {
                WorkspacePanel(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(vertical = 14.dp)) {
                        Text(
                            "Access grants",
                            modifier = Modifier.padding(horizontal = 16.dp),
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                        )
                        Spacer(Modifier.height(6.dp))
                        grantRows.forEachIndexed { idx, grant ->
                            if (idx > 0) {
                                HorizontalDivider(
                                    modifier = Modifier.padding(horizontal = 16.dp),
                                    thickness = 0.75.dp,
                                    color = outlineVariant.copy(alpha = 0.55f),
                                )
                            }
                            val active = grant.optString("state") == "ACTIVE"
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 16.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                    Text(
                                        grant.optString("name"),
                                        style = MaterialTheme.typography.bodyMedium,
                                        fontWeight = FontWeight.SemiBold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    describeContactScope(grant, current.optJSONArray("classes")).lines.forEach { scopeLine ->
                                        Text(scopeLine, style = MaterialTheme.typography.bodySmall)
                                    }
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    ) {
                                        Surface(
                                            shape = RoundedCornerShape(999.dp),
                                            color = if (active) semantics.success.container else surfaceVariant.copy(alpha = 0.65f),
                                        ) {
                                            Text(
                                                if (active) "Active" else formatScopeLabel(grant.optString("state")),
                                                modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp),
                                                style = MaterialTheme.typography.labelSmall,
                                                fontWeight = FontWeight.SemiBold,
                                                color = if (active) semantics.success.onContainer else MaterialTheme.colorScheme.onSurfaceVariant,
                                            )
                                        }
                                        Text(
                                            grant.expiryLabel(),
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                }
                                if (active) {
                                    OutlinedButton(
                                        enabled = !busy,
                                        onClick = { action(JSONObject().put("action", "revoke").put("id", grant.optString("id"))) },
                                        shape = RoundedCornerShape(10.dp),
                                        border = BorderStroke(1.dp, semantics.danger.border),
                                        colors = ButtonDefaults.outlinedButtonColors(contentColor = semantics.danger.accent),
                                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                                        modifier = Modifier.height(34.dp),
                                    ) {
                                        Text("Revoke", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold)
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // 6. Security alerts (only if present)
            val alerts = current.rows("alerts").take(10)
            if (alerts.isNotEmpty()) {
                WorkspacePanel(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Icon(Lucide.CircleAlert, contentDescription = null, tint = semantics.danger.accent, modifier = Modifier.size(18.dp))
                            Text("Security alerts", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = semantics.danger.accent)
                        }
                        alerts.forEach { alert ->
                            Surface(
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(10.dp),
                                color = semantics.danger.container,
                            ) {
                                Text(
                                    "${formatScopeLabel(alert.optString("type"))} · ${alert.optString("actor")} · ${alert.optInt("count")}",
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                    color = semantics.danger.onContainer,
                                    style = MaterialTheme.typography.bodySmall,
                                    fontWeight = FontWeight.Medium,
                                )
                            }
                        }
                    }
                }
            }

            // 7. Recent contact activity card
            val events = current.rows("events").take(10)
            if (events.isNotEmpty()) {
                WorkspacePanel(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(vertical = 14.dp)) {
                        Row(
                            modifier = Modifier.padding(horizontal = 16.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Icon(Lucide.Activity, contentDescription = null, tint = primary, modifier = Modifier.size(16.dp))
                            Text("Recent contact activity", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                        }
                        Spacer(Modifier.height(8.dp))
                        events.forEachIndexed { idx, event ->
                            if (idx > 0) {
                                HorizontalDivider(
                                    modifier = Modifier.padding(horizontal = 16.dp),
                                    thickness = 0.75.dp,
                                    color = outlineVariant.copy(alpha = 0.55f),
                                )
                            }
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 16.dp, vertical = 9.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                    Text(
                                        event.optString("actorName"),
                                        style = MaterialTheme.typography.bodySmall,
                                        fontWeight = FontWeight.SemiBold,
                                    )
                                    Text(
                                        formatScopeLabel(event.optString("action")),
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                                Text(
                                    formatContactTimestamp(event.optString("createdAt")) ?: event.optString("createdAt"),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }
                    }
                }
            }
        } else {
            // Staff / non-principal request workspace
            WorkspacePanel(Modifier.fillMaxWidth()) {
                Column(Modifier.animateContentSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    val activeGrants = grants.filter { it.optString("state") == "ACTIVE" }
                    val pendingRequests = requests.filter { it.optString("status") == "PENDING" }
                    var showHistory by remember(school, userId) { mutableStateOf(false) }
                    var showScopePicker by remember(school, userId) { mutableStateOf(false) }
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Icon(if (activeGrants.isNotEmpty()) Lucide.ShieldCheck else Lucide.Lock, contentDescription = null, tint = primary, modifier = Modifier.size(22.dp))
                        Column(Modifier.weight(1f)) {
                            Text("Your contact access", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                            Text(
                                if (activeGrants.isNotEmpty()) "Approved scope only · Reveals are audited"
                                else if (pendingRequests.isNotEmpty()) "Waiting for Principal approval"
                                else "No active permission",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                    activeGrants.forEach { grant ->
                        ContactAccessHistoryEntry(
                            title = "Access active", detail = grant.expiryLabel(),
                            scope = describeContactScope(grant, current.optJSONArray("classes")).lines,
                            active = true,
                        )
                    }
                    pendingRequests.forEach { request ->
                        ContactAccessHistoryEntry(
                            title = "Approval pending", detail = "Contacts stay hidden until approved",
                            scope = describeContactScope(request, current.optJSONArray("classes")).lines,
                        )
                    }
                    if (activeGrants.isEmpty() && pendingRequests.isEmpty()) {
                        Text("Ask the Principal for the classes you need. Previous approvals do not provide access after expiry or revocation.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    if (!current.optBoolean("requestsEnabled")) {
                        Text(
                            "The Principal has turned off contact access requests for this account.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    if (
                        current.optBoolean("requestsEnabled") &&
                        requests.none { it.optString("status") == "PENDING" } &&
                        grants.none { it.optString("state") == "ACTIVE" }
                    ) {
                        OutlinedTextField(
                            value = purpose,
                            onValueChange = { purpose = it.take(500) },
                            label = { Text("Request reason") },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth(),
                        )
                        if (!teacher) {
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                ScopeToggleChip(
                                    label = "Selected classes",
                                    selected = scope == "SELECTED",
                                    onClick = { scope = "SELECTED" },
                                )
                                ScopeToggleChip(
                                    label = "School-wide",
                                    selected = scope == "SCHOOL_WIDE",
                                    onClick = { scope = "SCHOOL_WIDE" },
                                )
                            }
                            if (scope == "SELECTED") {
                                OutlinedButton(onClick = { showScopePicker = !showScopePicker }, modifier = Modifier.fillMaxWidth()) {
                                    Text(if (classIds.isEmpty() && sectionIds.isEmpty()) "Choose classes and sections" else "${classIds.size} classes · ${sectionIds.size} sections selected")
                                    Spacer(Modifier.weight(1f))
                                    Icon(Lucide.ChevronDown, contentDescription = null, modifier = Modifier.size(16.dp))
                                }
                                if (showScopePicker) FlowRow(
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalArrangement = Arrangement.spacedBy(6.dp),
                                ) {
                                    current.rows("classes").forEach { c ->
                                        val id = c.optString("id")
                                        ScopeToggleChip(
                                            label = c.optString("name"),
                                            selected = id in classIds,
                                            onClick = { classIds = if (id in classIds) classIds - id else classIds + id },
                                        )
                                        c.rows("sections").forEach { s ->
                                            val sid = s.optString("id")
                                            ScopeToggleChip(
                                                label = "${c.optString("name")} / ${s.optString("name")}",
                                                selected = sid in sectionIds,
                                                onClick = { sectionIds = if (sid in sectionIds) sectionIds - sid else sectionIds + sid },
                                            )
                                        }
                                    }
                                }
                            }
                        }
                        Button(
                            enabled = !busy && purpose.trim().length >= 3 && (teacher || scope == "SCHOOL_WIDE" || classIds.isNotEmpty() || sectionIds.isNotEmpty()),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth(),
                            onClick = {
                                val selected = !teacher && scope == "SELECTED"
                                val input = JSONObject()
                                    .put("purpose", purpose.trim())
                                    .put("scope", if (teacher) "ASSIGNED_CLASSES" else scope)
                                    .put("classIds", JSONArray(if (selected) classIds.toList() else emptyList<String>()))
                                    .put("sectionIds", JSONArray(if (selected) sectionIds.toList() else emptyList<String>()))
                                action(JSONObject().put("action", "request").put("input", input))
                            },
                        ) {
                            Text("Request Principal approval")
                        }
                    }
                    if (requests.isNotEmpty() || grants.isNotEmpty()) {
                        HorizontalDivider(color = outlineVariant.copy(alpha = 0.6f))
                        TextButton(onClick = { showHistory = !showHistory }, modifier = Modifier.fillMaxWidth()) {
                            Icon(Lucide.Clock, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(8.dp))
                            Text(if (showHistory) "Hide access history" else "View access history")
                            Spacer(Modifier.weight(1f))
                            Icon(if (showHistory) Icons.Filled.Close else Lucide.ChevronDown, contentDescription = null, modifier = Modifier.size(16.dp))
                        }
                        if (showHistory) {
                            Text("Current and past access", style = MaterialTheme.typography.titleSmall, modifier = Modifier.semantics { heading() })
                            grants.take(5).forEach { grant ->
                                val state = grant.optString("state")
                                ContactAccessHistoryEntry(
                                    title = formatScopeLabel(state),
                                    detail = if (state == "REVOKED") "Permission withdrawn" else grant.expiryLabel(),
                                    scope = describeContactScope(grant, current.optJSONArray("classes")).lines,
                                    active = state == "ACTIVE",
                                )
                            }
                            Text("Request history", style = MaterialTheme.typography.titleSmall, modifier = Modifier.semantics { heading() })
                            Text("Approval records are historical. Current access is shown above.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            requests.take(5).forEach { request ->
                                ContactAccessHistoryEntry(
                                    title = "Request: ${formatScopeLabel(request.optString("status"))}",
                                    detail = formatContactTimestamp(request.optString("createdAt")) ?: "",
                                    scope = describeContactScope(request, current.optJSONArray("classes")).lines,
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ContactAccessHistoryEntry(title: String, detail: String, scope: List<String>, active: Boolean = false) {
    val colors = MaterialTheme.colorScheme
    val success = MaterialTheme.semanticColors.success
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        color = if (active) success.container else colors.surfaceVariant.copy(alpha = 0.4f),
        border = BorderStroke(1.dp, if (active) success.accent.copy(alpha = 0.25f) else colors.outlineVariant.copy(alpha = 0.5f)),
    ) {
        Row(Modifier.padding(14.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Icon(if (active) Lucide.ShieldCheck else Lucide.Clock, contentDescription = null, tint = if (active) success.accent else colors.onSurfaceVariant, modifier = Modifier.size(18.dp))
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(title, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.SemiBold, color = if (active) success.onContainer else colors.onSurface)
                scope.forEach { Text(it, style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant) }
                if (detail.isNotBlank()) Text(detail, style = MaterialTheme.typography.labelSmall, color = colors.onSurfaceVariant)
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
    val semantics = MaterialTheme.semanticColors
    val primary = MaterialTheme.colorScheme.primary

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
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_PAUSE || event == Lifecycle.Event.ON_STOP) hide()
        }
        lifecycle.addObserver(observer)
        onDispose {
            lifecycle.removeObserver(observer)
            work?.cancel()
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        WorkspacePanel(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Box(
                        Modifier
                            .size(34.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(primary.copy(alpha = 0.12f)),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(Lucide.Lock, contentDescription = null, tint = primary, modifier = Modifier.size(17.dp))
                    }
                    Text("Protected contacts", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                }

                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f),
                ) {
                    Text(
                        phone.ifEmpty { "•••• ••••••" },
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                    )
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    ContactChoice(
                        label = "Contact field",
                        value = field,
                        options = listOf(
                            "phone" to "Primary",
                            "alternatePhone" to "Alternate",
                            "fatherPhone" to "Father",
                            "motherPhone" to "Mother",
                            "guardianPhone" to "Guardian",
                        ),
                    ) {
                        hide()
                        field = it
                    }
                    ContactChoice(
                        label = "Viewing reason",
                        value = reason,
                        options = listOf(
                            "ATTENDANCE" to "Attendance",
                            "EMERGENCY" to "Emergency",
                            "PARENT_MEETING" to "Parent meeting",
                            "OTHER" to "Other",
                        ),
                    ) {
                        hide()
                        reason = it
                    }
                }

                Button(
                    enabled = !busy && reason.isNotBlank(),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth(),
                    onClick = {
                        if (phone.isNotEmpty()) {
                            hide()
                        } else {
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
                                    if (
                                        remainingMs > 0 &&
                                        lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED) &&
                                        Clerk.activeUser?.id == userId &&
                                        runCatching { SchoolContext.schoolSlug() }.getOrNull() == school
                                    ) {
                                        phone = result.value
                                        busy = false
                                        waiting = false
                                        delay(remainingMs)
                                        phone = ""
                                    }
                                } catch (cancelled: CancellationException) {
                                    throw cancelled
                                } catch (failure: Exception) {
                                    phone = ""
                                    error = contactRevealErrorMessage(failure)
                                } finally {
                                    busy = false
                                    waiting = false
                                }
                            }
                        }
                    },
                ) {
                    Icon(if (phone.isEmpty()) Icons.Filled.Visibility else Icons.Filled.VisibilityOff, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text(
                        if (waiting) "Waiting for Principal…" else if (phone.isEmpty()) "Reveal contact" else "Hide contact",
                    )
                }

                if (busy) TextButton(onClick = { hide() }) { Text("Cancel request") }
                if (waiting) {
                    Text(
                        "Ask the Principal to unlock the encrypted delivery inbox in an approved web browser.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                if (error.isNotBlank()) {
                    Text(error, color = semantics.danger.accent, style = MaterialTheme.typography.bodySmall)
                }
                Text(
                    "Live only · Hidden within 30 seconds or sooner when permission expires",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                OutlinedButton(
                    shape = RoundedCornerShape(10.dp),
                    onClick = {
                        hide()
                        val uri = Uri.parse(BuildConfig.API_BASE_URL).buildUpon()
                            .appendPath(school)
                            .appendPath("students")
                            .appendPath(studentId)
                            .build()
                        context.startActivity(Intent(Intent.ACTION_VIEW, uri))
                    },
                ) {
                    Text("Request contact correction in web")
                }
            }
        }
        ContactAccessPreviewPanel(compact = compact)
    }
}

@Composable
private fun PrivacyStatTile(
    label: String,
    value: String,
    accent: Color,
    softBg: Color,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(12.dp),
        color = softBg,
    ) {
        Column(Modifier.padding(horizontal = 12.dp, vertical = 10.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(
                value,
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold,
                color = accent,
            )
            Text(
                label,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
private fun PrivacyWebLinkRow(
    icon: ImageVector,
    title: String,
    subtitle: String,
    tint: Color,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(role = Role.Button, onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 13.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box(
            Modifier
                .size(38.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(tint.copy(alpha = 0.12f)),
            contentAlignment = Alignment.Center,
        ) {
            Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(19.dp))
        }
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(
                title,
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Icon(
            Lucide.ChevronRight,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.size(18.dp),
        )
    }
}

@Composable
private fun InitialsAvatar(name: String, tint: Color, bg: Color) {
    Box(
        modifier = Modifier
            .size(38.dp)
            .clip(CircleShape)
            .background(bg),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            initialsOf(name),
            style = MaterialTheme.typography.labelMedium,
            fontWeight = FontWeight.Bold,
            color = tint,
        )
    }
}

@Composable
private fun RolePill(label: String) {
    Surface(
        shape = RoundedCornerShape(6.dp),
        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.65f),
    ) {
        Text(
            label,
            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            fontWeight = FontWeight.Medium,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
private fun ScopeToggleChip(label: String, selected: Boolean, onClick: () -> Unit) {
    val primary = MaterialTheme.colorScheme.primary
    Surface(
        modifier = Modifier.clickable(role = Role.Button, onClick = onClick),
        shape = RoundedCornerShape(999.dp),
        color = if (selected) primary.copy(alpha = 0.14f) else MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f),
        border = BorderStroke(1.dp, if (selected) primary else MaterialTheme.colorScheme.outlineVariant),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            if (selected) {
                Icon(Lucide.Check, contentDescription = null, tint = primary, modifier = Modifier.size(14.dp))
            }
            Text(
                label,
                style = MaterialTheme.typography.labelMedium,
                fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
                color = if (selected) primary else MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

@Composable
private fun ContactChoice(
    label: String,
    value: String,
    options: List<Pair<String, String>>,
    leadingIcon: ImageVector? = null,
    onChange: (String) -> Unit,
) {
    var open by remember { mutableStateOf(false) }
    Box {
        OutlinedButton(
            onClick = { open = true },
            shape = RoundedCornerShape(10.dp),
            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
        ) {
            if (leadingIcon != null) {
                Icon(leadingIcon, contentDescription = null, modifier = Modifier.size(15.dp))
                Spacer(Modifier.width(6.dp))
            }
            Text(
                options.find { it.first == value }?.second ?: label,
                style = MaterialTheme.typography.labelMedium,
            )
            Spacer(Modifier.width(4.dp))
            Icon(Lucide.ChevronDown, contentDescription = null, modifier = Modifier.size(15.dp))
        }
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            options.forEach { (key, title) ->
                DropdownMenuItem(
                    text = { Text(title) },
                    onClick = {
                        open = false
                        onChange(key)
                    },
                )
            }
        }
    }
}

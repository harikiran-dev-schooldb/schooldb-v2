package com.schooldb.mobile.admin

import com.schooldb.mobile.privacy.ContactAccessPreviewPanel

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Scaffold
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.RefreshCw
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.schooldb.mobile.network.AuthenticatedApiClient
import com.schooldb.mobile.teacher.MobileContext
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.URLEncoder

private const val COMMAND_PATH = "api/v1/mobile/admin/command-centre"

private fun JSONObject.rows(key: String): List<JSONObject> {
    val array = optJSONArray(key) ?: return emptyList()
    return (0 until array.length()).mapNotNull { array.optJSONObject(it) }
}

@Composable
internal fun PrincipalCommandCentre(
    school: MobileContext,
    onBack: () -> Unit,
    onSection: (String) -> Unit,
) {
    val haptic = LocalHapticFeedback.current
    val api = remember(school.schoolSlug, school.userName) { AuthenticatedApiClient() }
    var selectedThread by remember(school.schoolSlug, school.userName) { mutableStateOf<String?>(null) }
    var priorityOnly by remember(school.schoolSlug,school.userName) { mutableStateOf(true) }
    var revision by remember(school.schoolSlug, school.userName) { mutableStateOf(0) }
    var response by remember(school.schoolSlug, school.userName, selectedThread, revision) { mutableStateOf<JSONObject?>(null) }
    var failed by remember(school.schoolSlug, school.userName, selectedThread, revision) { mutableStateOf(false) }

    LaunchedEffect(api, selectedThread, revision) {
        try {
            val threadId = selectedThread
            val path = if (threadId == null) COMMAND_PATH else
                "$COMMAND_PATH?threadId=" + URLEncoder.encode(threadId, "UTF-8")
            val result = withContext(Dispatchers.IO) {
                api.get(path, cacheTtlMillis = 0L, forceRefresh = true, useStaleCacheOnFailure = false)
            }
            if (result.optString("schoolSlug") != school.schoolSlug) {
                failed = true
            } else {
                response = result
            }
        } catch (error: CancellationException) {
            throw error
        } catch (_: Exception) {
            failed = true
        }
    }

    BackHandler(enabled = selectedThread != null) { selectedThread = null }
    val data = response
    Scaffold(containerColor = MaterialTheme.colorScheme.background, topBar = {
        AdminPremiumPageHeader(
            title = if (selectedThread == null) "Principal command centre" else "Conversation",
            subtitle = school.schoolName,
            onBack = { if (selectedThread != null) selectedThread = null else onBack() },
            actionIcon = Lucide.RefreshCw, actionDescription = "Refresh command centre", onAction = { revision++ },
        )
    }) { padding ->
    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(padding),
        contentPadding = PaddingValues(18.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        if (selectedThread == null) item { ContactAccessPreviewPanel() }
        if (failed) {
            item {
                Text("Unable to load live information. Check your connection and school permissions.",
                    color = MaterialTheme.colorScheme.error)
                Button(onClick = { revision++ }) { Text("Try again") }
            }
        } else if (data == null) {
            item { CircularProgressIndicator() }
        } else if (selectedThread != null) {
            val thread = data.optJSONObject("thread")
            if (thread == null) {
                item { Text("Conversation unavailable.") }
            } else {
                item {
                    Text(thread.optString("subject"), style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.SemiBold)
                    Text(thread.optString("status") + " · Latest 50 messages · Read-only review",
                        style = MaterialTheme.typography.bodySmall)
                }
                val messages = thread.rows("messages")
                if (messages.isEmpty()) item { Text("No messages.") }
                items(messages, key = { it.optString("id") }) { message ->
                    AdminCard(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text(message.optString("sender"), fontWeight = FontWeight.SemiBold,
                                color = MaterialTheme.colorScheme.primary)
                            Text(message.optString("body"))
                            Text(message.optString("createdAt").take(10),
                                style = MaterialTheme.typography.labelSmall)
                        }
                    }
                }
            }
        } else {
            val counts = data.optJSONObject("counts") ?: JSONObject()
            val permissions = data.optJSONObject("permissions") ?: JSONObject()
            item {
                Surface(
                    Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(20.dp),
                    color = Color.White,
                    shadowElevation = 2.dp,
                    border = BorderStroke(1.dp, Color(0xFFC7D2FE)),
                ) {
                    Column(
                        Modifier
                            .fillMaxWidth()
                            .background(Brush.linearGradient(listOf(MaterialTheme.colorScheme.primaryContainer.copy(alpha = .35f), MaterialTheme.colorScheme.surface)))
                            .padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        Text("Live school overview", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        Text(
                            "Priority checks and pending work across the school · ${data.optJSONObject("unified")?.optString("asOf").orEmpty()}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
            data.optJSONObject("unified")?.let { unified ->
                item {
                    Text("Priority operations review", style = MaterialTheme.typography.titleMedium)
                    Text("Live evidence · ${unified.optString("asOf")} IST · Review only", style = MaterialTheme.typography.bodySmall)
                }
                unified.optJSONObject("reviewSummary")?.let { summary -> item {
                    AdminCard(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text("Review status", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                            Text("${summary.optInt("urgent")} priority · ${summary.optInt("attention")} need review · ${summary.optInt("clear")} clear",
                                color = MaterialTheme.colorScheme.onSurfaceVariant)
                            if (summary.optInt("unavailable") > 0) Text("${summary.optInt("unavailable")} checks unavailable",
                                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
                        }
                    }
                } }
                unified.optJSONObject("finance")?.let { finance -> item {
                    AdminCard(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(16.dp)) {
                            Text("Receipts today", style = MaterialTheme.typography.titleSmall)
                            Text("${finance.optInt("receipts")} posted · ${formatMoney(finance.optDouble("collected"))}",
                                style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                            Text("Receipt value, before bank settlement", style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                } }
                val signals=unified.rows("signals")
                val visibleSignals=signals.filter { !priorityOnly || it.optString("severity")=="urgent" }
                item {
                    FilterChip(
                        selected = priorityOnly,
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            priorityOnly = !priorityOnly
                        },
                        label = {
                            Text(
                                if (priorityOnly) "Priority only" else "All review signals",
                                fontWeight = FontWeight.Medium,
                            )
                        },
                        shape = RoundedCornerShape(12.dp),
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = Color(0xFFEEF2FF),
                            selectedLabelColor = AdminWebIndigo,
                        ),
                        border = FilterChipDefaults.filterChipBorder(
                            enabled = true,
                            selected = priorityOnly,
                            borderColor = AdminWebBorder,
                            selectedBorderColor = AdminWebIndigo,
                        ),
                    )
                }
                if(visibleSignals.isEmpty())item { Text("No accessible signals in this view.",style=MaterialTheme.typography.bodySmall) }
                items(visibleSignals,key={it.optString("key")}) { signal ->
                    val severity = signal.optString("severity")
                    val tone = if (severity == "urgent") Color(0xFFC62828) else Color(0xFF986109)
                    val destination = when (signal.optString("route")) {
                        "students" -> "students"
                        "exams" -> "exams"
                        "admissions" -> "admissions"
                        "fees/payments" -> "fees"
                        "fees/collection" -> "fee-collection"
                        else -> null
                    }
                    AdminCard(Modifier.fillMaxWidth().then(if (destination != null) Modifier.clickable {
                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        onSection(destination)
                    } else Modifier)) {
                        Row(Modifier.fillMaxWidth().padding(16.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            Surface(shape = RoundedCornerShape(12.dp), color = tone.copy(alpha = .10f)) {
                                Text(if(signal.isNull("count")) "—" else signal.optInt("count").toString(),
                                    Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                    style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = tone)
                            }
                            Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(4.dp)) {
                                Text(signal.optString("label"),fontWeight=FontWeight.SemiBold)
                                Text(signal.optString("description"),style=MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant)
                                if (destination != null) Text("Open ${signal.optString("route").replace('/', ' ')} →",
                                    style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
                            }
                        }
                    }
                }
            }
            if (permissions.optBoolean("workflows")) {
                item {
                    CommandMetric("Open workflows", counts.optInt("workflows"),
                        "Overdue: " + counts.optInt("overdue") + " · Student interventions: " + counts.optInt("interventions"),
                        "Review workflows") { onSection("workflows") }
                }
            }
            if (permissions.optBoolean("leave")) item {
                CommandMetric("Pending leave requests", counts.optInt("leave"), "Existing leave approval workspace",
                    "Review leave") { onSection("leave") }
            }
            if (permissions.optBoolean("admissions")) item {
                CommandMetric("Admissions under review", counts.optInt("admissions"), "Applications currently in review",
                    "View admissions") { onSection("admissions") }
            }
            if (permissions.optBoolean("automation")) item {
                CommandMetric("Automation actions awaiting approval", counts.optInt("automation"),
                    "Review and release actions using the web Automation & Alerts workspace.")
            }
            if (permissions.optBoolean("messages")) {
                item {
                    Text("Parent–teacher inbox", style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.SemiBold)
                    Text(counts.optInt("messages").toString() + " open conversations · Latest 20 · Read-only",
                        style = MaterialTheme.typography.bodySmall)
                }
                val threads = data.rows("threads")
                if (threads.isEmpty()) item { Text("No conversations.") }
                items(threads, key = { it.optString("id") }) { thread ->
                    AdminCard(
                        Modifier
                            .fillMaxWidth()
                            .clickable {
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                selectedThread = thread.optString("id")
                            },
                    ) {
                        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                            Text(thread.optString("subject"), fontWeight = FontWeight.SemiBold)
                            Text(
                                thread.optString("status") + " · " + thread.optString("lastMessageAt").take(10),
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                style = MaterialTheme.typography.bodySmall,
                            )
                        }
                    }
                }
            }
            if (listOf("workflows", "leave", "admissions", "automation", "messages").none { permissions.optBoolean(it) }) {
                item { Text("No command centre modules are enabled for this school.") }
            }
        }
    }
}

}

@Composable
private fun CommandMetric(title: String, count: Int, detail: String,
    action: String? = null, onAction: (() -> Unit)? = null) {
    val haptic = LocalHapticFeedback.current
    AdminCard(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
            Text(count.toString(), style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
            Text(detail, color = MaterialTheme.colorScheme.onSurfaceVariant,
                style = MaterialTheme.typography.bodySmall)
            if (action != null && onAction != null) {
                OutlinedButton(
                    onClick = {
                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        onAction()
                    },
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(1.dp, AdminWebBorder),
                ) { Text(action, fontWeight = FontWeight.SemiBold) }
            }
        }
    }
}

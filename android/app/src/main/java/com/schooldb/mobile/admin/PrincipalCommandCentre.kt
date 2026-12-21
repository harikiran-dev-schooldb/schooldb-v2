package com.schooldb.mobile.admin

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.composables.icons.lucide.Activity
import com.composables.icons.lucide.ArrowRight
import com.composables.icons.lucide.CalendarClock
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.MessageSquareText
import com.composables.icons.lucide.ReceiptIndianRupee
import com.composables.icons.lucide.RefreshCw
import com.composables.icons.lucide.Sparkles
import com.composables.icons.lucide.UserRoundPlus
import com.schooldb.mobile.network.AuthenticatedApiClient
import com.schooldb.mobile.privacy.ContactAccessPreviewPanel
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

private data class CommandTileSpec(
    val title: String,
    val count: Int,
    val subtitle: String,
    val icon: ImageVector,
    val accent: Color,
    val destination: String? = null,
)

@Composable
internal fun PrincipalCommandCentre(
    school: MobileContext,
    onBack: () -> Unit,
    onSection: (String) -> Unit,
) {
    val haptic = LocalHapticFeedback.current
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f
    val api = remember(school.schoolSlug, school.userName) { AuthenticatedApiClient() }
    var selectedThread by remember(school.schoolSlug, school.userName) { mutableStateOf<String?>(null) }
    var priorityOnly by remember(school.schoolSlug, school.userName) { mutableStateOf(true) }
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

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            AdminPremiumPageHeader(
                title = if (selectedThread == null) "Command centre" else "Conversation",
                subtitle = school.schoolName,
                onBack = { if (selectedThread != null) selectedThread = null else onBack() },
                actionIcon = Lucide.RefreshCw,
                actionDescription = "Refresh command centre",
                onAction = { revision++ },
            )
        },
    ) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            if (selectedThread == null) item { ContactAccessPreviewPanel() }
            if (failed) {
                item {
                    AdminCard(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(
                                "Unable to load live information. Check your connection and school permissions.",
                                color = MaterialTheme.colorScheme.error,
                                style = MaterialTheme.typography.bodyMedium,
                            )
                            Button(onClick = { revision++ }, shape = RoundedCornerShape(12.dp)) { Text("Try again") }
                        }
                    }
                }
            } else if (data == null) {
                item {
                    Box(Modifier.fillMaxWidth().padding(32.dp), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator()
                    }
                }
            } else if (selectedThread != null) {
                val thread = data.optJSONObject("thread")
                if (thread == null) {
                    item { Text("Conversation unavailable.") }
                } else {
                    item {
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(thread.optString("subject"), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                            Text(
                                thread.optString("status") + " · Latest 50 messages · Read-only",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                    val messages = thread.rows("messages")
                    if (messages.isEmpty()) item { Text("No messages.") }
                    items(messages, key = { it.optString("id") }) { message ->
                        AdminCard(Modifier.fillMaxWidth()) {
                            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                    Text(message.optString("sender"), fontWeight = FontWeight.SemiBold, color = AdminWebIndigo, style = MaterialTheme.typography.labelLarge)
                                    Text(shortDate(message.optString("createdAt")), style = MaterialTheme.typography.labelSmall, color = AdminWebSlate)
                                }
                                Text(message.optString("body"), style = MaterialTheme.typography.bodyMedium)
                            }
                        }
                    }
                }
            } else {
                val counts = data.optJSONObject("counts") ?: JSONObject()
                val permissions = data.optJSONObject("permissions") ?: JSONObject()
                val unified = data.optJSONObject("unified")

                // Compact Live Overview + Finance strip
                item {
                    AdminCard(Modifier.fillMaxWidth()) {
                        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Row(
                                Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Column(Modifier.weight(1f)) {
                                    Text("Live school overview", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                                    val asOf = unified?.optString("asOf").orEmpty()
                                    Text(
                                        if (asOf.isNotBlank()) "Updated $asOf IST" else "Real-time operational snapshot",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                                unified?.optJSONObject("reviewSummary")?.let { summary ->
                                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                        val urgent = summary.optInt("urgent")
                                        val attention = summary.optInt("attention")
                                        if (urgent > 0) CommandPill("$urgent urgent", Color(0xFFE11D48), isLight)
                                        if (attention > 0) CommandPill("$attention review", Color(0xFFD97706), isLight)
                                        if (urgent == 0 && attention == 0) CommandPill("All clear", Color(0xFF059669), isLight)
                                    }
                                }
                            }

                            unified?.optJSONObject("finance")?.let { finance ->
                                Surface(
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = RoundedCornerShape(12.dp),
                                    color = Color(0xFF059669).copy(alpha = if (isLight) 0.08f else 0.18f),
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 9.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                            Icon(Lucide.ReceiptIndianRupee, null, modifier = Modifier.size(16.dp), tint = Color(0xFF059669))
                                            Column {
                                                Text("Receipts today", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                                Text(
                                                    "${finance.optInt("receipts")} posted",
                                                    style = MaterialTheme.typography.labelSmall,
                                                    color = AdminWebSlate,
                                                )
                                            }
                                        }
                                        Text(
                                            formatMoney(finance.optDouble("collected")),
                                            style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = "tnum"),
                                            fontWeight = FontWeight.Bold,
                                            color = Color(0xFF059669),
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                // Compact 2x2 Action Grid for Workflows, Leave, Admissions, Automation
                val tiles = buildList {
                    if (permissions.optBoolean("workflows")) {
                        add(
                            CommandTileSpec(
                                title = "Open workflows",
                                count = counts.optInt("workflows"),
                                subtitle = "${counts.optInt("overdue")} overdue · ${counts.optInt("interventions")} interventions",
                                icon = Lucide.Activity,
                                accent = Color(0xFF0284C7),
                                destination = "workflows",
                            ),
                        )
                    }
                    if (permissions.optBoolean("leave")) {
                        add(
                            CommandTileSpec(
                                title = "Pending leave",
                                count = counts.optInt("leave"),
                                subtitle = "Leave approval queue",
                                icon = Lucide.CalendarClock,
                                accent = Color(0xFFD97706),
                                destination = "leave",
                            ),
                        )
                    }
                    if (permissions.optBoolean("admissions")) {
                        add(
                            CommandTileSpec(
                                title = "Admissions review",
                                count = counts.optInt("admissions"),
                                subtitle = "Applications in review",
                                icon = Lucide.UserRoundPlus,
                                accent = Color(0xFF7C3AED),
                                destination = "admissions",
                            ),
                        )
                    }
                    if (permissions.optBoolean("automation")) {
                        add(
                            CommandTileSpec(
                                title = "Automation",
                                count = counts.optInt("automation"),
                                subtitle = "Awaiting web approval",
                                icon = Lucide.Sparkles,
                                accent = Color(0xFF059669),
                                destination = null,
                            ),
                        )
                    }
                }

                if (tiles.isNotEmpty()) {
                    item {
                        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            tiles.chunked(2).forEach { pair ->
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                    pair.forEach { tile ->
                                        CommandGridTile(
                                            spec = tile,
                                            isLight = isLight,
                                            modifier = Modifier.weight(1f),
                                            onClick = tile.destination?.let { dest ->
                                                {
                                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                                    onSection(dest)
                                                }
                                            },
                                        )
                                    }
                                    if (pair.size == 1) Spacer(Modifier.weight(1f))
                                }
                            }
                        }
                    }
                }

                // Priority operations signals
                if (unified != null) {
                    val signals = unified.rows("signals")
                    val visibleSignals = signals.filter { !priorityOnly || it.optString("severity") == "urgent" }
                    item {
                        Row(
                            Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text("Priority signals", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                            FilterChip(
                                selected = priorityOnly,
                                onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    priorityOnly = !priorityOnly
                                },
                                label = {
                                    Text(
                                        if (priorityOnly) "Urgent only" else "All (${signals.size})",
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = FontWeight.SemiBold,
                                    )
                                },
                                shape = RoundedCornerShape(10.dp),
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = AdminWebIndigo.copy(alpha = if (isLight) 0.12f else 0.24f),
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
                    }
                    if (visibleSignals.isEmpty()) {
                        item {
                            AdminCard(Modifier.fillMaxWidth()) {
                                Text(
                                    "No urgent signals right now.",
                                    modifier = Modifier.padding(14.dp),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }
                    }
                    items(visibleSignals, key = { it.optString("key") }) { signal ->
                        val severity = signal.optString("severity")
                        val tone = if (severity == "urgent") Color(0xFFE11D48) else Color(0xFFD97706)
                        val destination = when (signal.optString("route")) {
                            "students" -> "students"
                            "exams" -> "exams"
                            "admissions" -> "admissions"
                            "fees/payments" -> "fees"
                            "fees/collection" -> "fee-collection"
                            else -> null
                        }
                        AdminCard(
                            Modifier.fillMaxWidth().then(
                                if (destination != null) Modifier.clickable {
                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    onSection(destination)
                                } else Modifier,
                            ),
                        ) {
                            Row(
                                Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp),
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Surface(
                                    shape = RoundedCornerShape(12.dp),
                                    color = tone.copy(alpha = if (isLight) 0.11f else 0.22f),
                                ) {
                                    Text(
                                        if (signal.isNull("count")) "—" else signal.optInt("count").toString(),
                                        Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                        style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = "tnum"),
                                        fontWeight = FontWeight.Bold,
                                        color = tone,
                                    )
                                }
                                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                    Text(signal.optString("label"), style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
                                    Text(
                                        signal.optString("description"),
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                                if (destination != null) {
                                    Icon(Lucide.ArrowRight, null, modifier = Modifier.size(16.dp), tint = AdminWebIndigo)
                                }
                            }
                        }
                    }
                }

                // Parent-teacher inbox
                if (permissions.optBoolean("messages")) {
                    item {
                        Row(
                            Modifier.fillMaxWidth().padding(top = 4.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text("Parent–teacher inbox", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                            Text(
                                "${counts.optInt("messages")} open · Read-only",
                                style = MaterialTheme.typography.labelSmall,
                                color = AdminWebSlate,
                            )
                        }
                    }
                    val threads = data.rows("threads")
                    if (threads.isEmpty()) {
                        item {
                            AdminCard(Modifier.fillMaxWidth()) {
                                Text(
                                    "No open conversations.",
                                    modifier = Modifier.padding(14.dp),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }
                    }
                    items(threads, key = { it.optString("id") }) { thread ->
                        AdminCard(
                            Modifier.fillMaxWidth().clickable {
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                selectedThread = thread.optString("id")
                            },
                        ) {
                            Row(
                                Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp),
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Surface(
                                    shape = RoundedCornerShape(10.dp),
                                    color = AdminWebIndigo.copy(alpha = if (isLight) 0.10f else 0.22f),
                                    modifier = Modifier.size(36.dp),
                                ) {
                                    Box(contentAlignment = Alignment.Center) {
                                        Icon(Lucide.MessageSquareText, null, modifier = Modifier.size(17.dp), tint = AdminWebIndigo)
                                    }
                                }
                                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                    Text(
                                        thread.optString("subject"),
                                        style = MaterialTheme.typography.titleSmall,
                                        fontWeight = FontWeight.SemiBold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    Text(
                                        "${thread.optString("status")} · ${shortDate(thread.optString("lastMessageAt"))}",
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        style = MaterialTheme.typography.bodySmall,
                                    )
                                }
                                Icon(Lucide.ArrowRight, null, modifier = Modifier.size(15.dp), tint = AdminWebSlate)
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
private fun CommandGridTile(
    spec: CommandTileSpec,
    isLight: Boolean,
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)?,
) {
    val active = spec.count > 0
    val borderColor = if (active) spec.accent.copy(alpha = if (isLight) 0.25f else 0.36f)
        else MaterialTheme.colorScheme.outlineVariant
    Surface(
        onClick = { onClick?.invoke() },
        enabled = onClick != null,
        modifier = modifier,
        shape = MaterialTheme.shapes.large,
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(width = 1.dp, color = borderColor),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    androidx.compose.ui.graphics.Brush.verticalGradient(
                        listOf(
                            spec.accent.copy(alpha = if (active) (if (isLight) 0.055f else 0.14f) else 0f),
                            Color.Transparent,
                        ),
                    ),
                ),
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(3.dp)
                    .background(
                        androidx.compose.ui.graphics.Brush.horizontalGradient(
                            listOf(
                                spec.accent.copy(alpha = if (active) 0.85f else 0.35f),
                                spec.accent.copy(alpha = if (active) 0.28f else 0.12f),
                            ),
                        ),
                    ),
            )
            Column(
                modifier = Modifier.padding(horizontal = 13.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Surface(
                        shape = RoundedCornerShape(9.dp),
                        color = spec.accent.copy(alpha = if (isLight) 0.12f else 0.22f),
                        modifier = Modifier.size(32.dp),
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(spec.icon, contentDescription = null, modifier = Modifier.size(16.dp), tint = spec.accent)
                        }
                    }
                    if (onClick != null) {
                        Icon(
                            Lucide.ArrowRight,
                            contentDescription = null,
                            modifier = Modifier.size(14.dp),
                            tint = if (active) spec.accent else AdminWebSlate.copy(alpha = 0.6f),
                        )
                    }
                }
                Text(
                    text = spec.count.toString(),
                    style = MaterialTheme.typography.headlineSmall.copy(fontFeatureSettings = "tnum"),
                    fontWeight = FontWeight.ExtraBold,
                    color = if (active) spec.accent else MaterialTheme.colorScheme.onSurface,
                )
                Column(verticalArrangement = Arrangement.spacedBy(1.dp)) {
                    Text(
                        text = spec.title,
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        text = spec.subtitle,
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        fontSize = 11.sp,
                    )
                }
            }
        }
    }
}

@Composable
private fun CommandPill(text: String, accent: Color, isLight: Boolean) {
    Surface(
        shape = RoundedCornerShape(8.dp),
        color = accent.copy(alpha = if (isLight) 0.11f else 0.22f),
    ) {
        Text(
            text = text,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.SemiBold,
            color = accent,
        )
    }
}

package com.schooldb.mobile.admin

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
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
    val tilePrimary = MaterialTheme.colorScheme.primary
    val tileAccent = MaterialTheme.colorScheme.tertiary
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
                item { AdminMetricSkeletonRow() }
                item { AdminListSkeletonCard(rows = 4) }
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

                // Executive Sapphire→Teal Live Overview Hero + Finance strip
                item {
                    val colors = MaterialTheme.colorScheme
                    val heroGradient = Brush.linearGradient(
                        if (isLight) {
                            listOf(colors.primary, lerp(colors.primary, colors.tertiary, 0.42f))
                        } else {
                            listOf(
                                lerp(colors.surfaceContainerHigh, colors.primary, 0.28f),
                                lerp(colors.surfaceContainerHigh, colors.tertiary, 0.22f),
                            )
                        },
                    )
                    val heroFg = if (isLight) colors.onPrimary else colors.onSurface
                    val heroSubtle = heroFg.copy(alpha = 0.78f)
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(24.dp),
                        color = Color.Transparent,
                        shadowElevation = if (isLight) 4.dp else 0.dp,
                    ) {
                        Column(
                            Modifier.fillMaxWidth().background(heroGradient).padding(18.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            Row(
                                Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                    Text("Live school overview", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.ExtraBold, color = heroFg)
                                    val asOf = unified?.optString("asOf").orEmpty()
                                    Text(
                                        if (asOf.isNotBlank()) "Updated ${shortDate(asOf)} · IST" else "Real-time operational snapshot",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = heroSubtle,
                                    )
                                }
                                unified?.optJSONObject("reviewSummary")?.let { summary ->
                                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                        val urgent = summary.optInt("urgent")
                                        val attention = summary.optInt("attention")
                                        if (urgent > 0) {
                                            Surface(shape = CircleShape, color = Color(0xFFE11D48).copy(alpha = 0.90f)) {
                                                Text("$urgent urgent", Modifier.padding(horizontal = 9.dp, vertical = 3.dp), style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = Color.White)
                                            }
                                        }
                                        if (attention > 0) {
                                            Surface(shape = CircleShape, color = heroFg.copy(alpha = 0.18f)) {
                                                Text("$attention review", Modifier.padding(horizontal = 9.dp, vertical = 3.dp), style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = heroFg)
                                            }
                                        }
                                        if (urgent == 0 && attention == 0) {
                                            Surface(shape = CircleShape, color = Color(0xFF10B981).copy(alpha = 0.90f)) {
                                                Text("All clear", Modifier.padding(horizontal = 9.dp, vertical = 3.dp), style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = Color.White)
                                            }
                                        }
                                    }
                                }
                            }

                            unified?.optJSONObject("finance")?.let { finance ->
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(heroFg.copy(alpha = 0.12f))
                                        .padding(horizontal = 13.dp, vertical = 10.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                        Icon(Lucide.ReceiptIndianRupee, null, modifier = Modifier.size(16.dp), tint = heroFg)
                                        Column {
                                            Text("Receipts today", style = MaterialTheme.typography.labelSmall, color = heroSubtle)
                                            Text(
                                                "${finance.optInt("receipts")} posted",
                                                style = MaterialTheme.typography.labelSmall,
                                                color = heroSubtle,
                                            )
                                        }
                                    }
                                    Text(
                                        formatMoney(finance.optDouble("collected")),
                                        style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = "tnum"),
                                        fontWeight = FontWeight.ExtraBold,
                                        color = heroFg,
                                    )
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
                                accent = tileAccent,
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
                                accent = tilePrimary,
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
                                Row(Modifier.fillMaxWidth().height(IntrinsicSize.Max), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                    pair.forEach { tile ->
                                        CommandGridTile(
                                            spec = tile,
                                            isLight = isLight,
                                            modifier = Modifier.weight(1f).fillMaxHeight(),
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
                            Surface(
                                onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    priorityOnly = !priorityOnly
                                },
                                shape = CircleShape,
                                color = if (priorityOnly) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surface,
                                border = BorderStroke(
                                    0.75.dp,
                                    if (priorityOnly) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant,
                                ),
                            ) {
                                Box(
                                    modifier = Modifier.padding(horizontal = 13.dp, vertical = 7.dp),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Text(
                                        text = if (priorityOnly) "Urgent only" else "All (${signals.size})",
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.SemiBold,
                                        maxLines = 1,
                                        softWrap = false,
                                        color = if (priorityOnly) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurface,
                                    )
                                }
                            }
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
                                val displayTone = if (!isLight && tone.luminance() < 0.35f) lerp(tone, Color.White, 0.42f) else tone
                                Surface(
                                    shape = RoundedCornerShape(12.dp),
                                    color = lerp(MaterialTheme.colorScheme.surface, displayTone, if (isLight) 0.11f else 0.18f),
                                    border = BorderStroke(1.dp, lerp(MaterialTheme.colorScheme.surface, displayTone, 0.26f)),
                                ) {
                                    Text(
                                        if (signal.isNull("count")) "—" else signal.optInt("count").toString(),
                                        Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                        style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = "tnum"),
                                        fontWeight = FontWeight.Bold,
                                        color = displayTone,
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
                                    Icon(com.schooldb.mobile.ui.SchoolDbNavIcons.ChevronRight, null, modifier = Modifier.size(16.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.7f))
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
                                Column(
                                    modifier = Modifier.fillMaxWidth().padding(20.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    verticalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    com.schooldb.mobile.ui.PremiumIconBadge(
                                        icon = Lucide.MessageSquareText,
                                        accent = MaterialTheme.colorScheme.primary,
                                        size = 36.dp,
                                        iconSize = 18.dp,
                                        cornerRadius = 11.dp,
                                    )
                                    Text(
                                        "No open conversations.",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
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
                                com.schooldb.mobile.ui.PremiumIconBadge(
                                    icon = Lucide.MessageSquareText,
                                    accent = MaterialTheme.colorScheme.primary,
                                    size = 38.dp,
                                    iconSize = 18.dp,
                                    cornerRadius = 11.dp,
                                )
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
                                Icon(com.schooldb.mobile.ui.SchoolDbNavIcons.ChevronRight, null, modifier = Modifier.size(16.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.7f))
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
    val displayAccent = if (!isLight && spec.accent.luminance() < 0.35f) lerp(spec.accent, Color.White, 0.42f) else spec.accent
    val borderColor = if (active) displayAccent.copy(alpha = if (isLight) 0.24f else 0.34f)
        else MaterialTheme.colorScheme.outlineVariant
    Surface(
        onClick = { onClick?.invoke() },
        enabled = onClick != null,
        modifier = modifier,
        shape = RoundedCornerShape(20.dp),
        color = MaterialTheme.colorScheme.surface,
        shadowElevation = if (isLight) 1.dp else 0.dp,
        border = BorderStroke(width = 0.75.dp, color = borderColor.copy(alpha = 0.85f)),
    ) {
        Column(
            modifier = Modifier.fillMaxSize().padding(horizontal = 14.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                com.schooldb.mobile.ui.PremiumIconBadge(
                    icon = spec.icon,
                    accent = spec.accent,
                    size = 34.dp,
                    iconSize = 17.dp,
                    cornerRadius = 10.dp,
                )
                if (onClick != null) {
                    Icon(
                        com.schooldb.mobile.ui.SchoolDbNavIcons.ChevronRight,
                        contentDescription = null,
                        modifier = Modifier.size(15.dp),
                        tint = if (active) displayAccent else MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.6f),
                    )
                }
            }
            Text(
                text = spec.count.toString(),
                style = MaterialTheme.typography.headlineSmall.copy(fontFeatureSettings = "tnum"),
                fontWeight = FontWeight.ExtraBold,
                color = if (active) displayAccent else MaterialTheme.colorScheme.onSurface,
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

@Composable
private fun CommandPill(text: String, accent: Color, isLight: Boolean) {
    val displayAccent = if (!isLight && accent.luminance() < 0.35f) lerp(accent, Color.White, 0.42f) else accent
    Surface(
        shape = RoundedCornerShape(8.dp),
        color = lerp(MaterialTheme.colorScheme.surface, displayAccent, if (isLight) 0.11f else 0.18f),
        border = BorderStroke(1.dp, lerp(MaterialTheme.colorScheme.surface, displayAccent, 0.26f)),
    ) {
        Text(
            text = text,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.SemiBold,
            color = displayAccent,
        )
    }
}

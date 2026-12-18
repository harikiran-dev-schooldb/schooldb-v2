package com.schooldb.mobile.admin

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.composables.icons.lucide.BookOpenCheck
import com.composables.icons.lucide.Calendar
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.Plus
import com.composables.icons.lucide.RefreshCw
import com.composables.icons.lucide.Search
import com.composables.icons.lucide.X
import com.schooldb.mobile.network.AuthenticatedApiClient
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.time.LocalDate
import java.time.ZoneId
import kotlin.math.abs

private val HomeworkAccentPalette = listOf(
    Color(0xFF4F46E5), // Indigo
    Color(0xFF0284C7), // Sky
    Color(0xFF059669), // Emerald
    Color(0xFF7C3AED), // Violet
    Color(0xFFD97706), // Amber
    Color(0xFFE11D48), // Rose
)

private fun homeworkAccent(seed: String): Color =
    HomeworkAccentPalette[abs(seed.hashCode()) % HomeworkAccentPalette.size]

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun AdminHomeworkListScreen(onBack: () -> Unit, onCreate: () -> Unit, revision: Int) {
    BackHandler(onBack = onBack)
    val api = remember { AuthenticatedApiClient() }
    val haptic = LocalHapticFeedback.current
    var range by rememberSaveable { mutableStateOf("2 days") }
    var searchQuery by rememberSaveable { mutableStateOf("") }
    var page by remember { mutableIntStateOf(1) }
    var rows by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    var total by remember { mutableIntStateOf(0) }
    var hasMore by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    var refresh by remember { mutableIntStateOf(0) }
    val today = remember { LocalDate.now(ZoneId.of("Asia/Kolkata")) }
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f

    LaunchedEffect(range, page, revision, refresh) {
        loading = true
        error = null
        try {
            val from = when (range) {
                "2 days" -> today.minusDays(1).toString()
                "7 days" -> today.minusDays(6).toString()
                else -> null
            }
            val path = "api/v1/homework?page=$page&pageSize=20" + (from?.let { "&assignedFrom=$it" } ?: "")
            val data = withContext(Dispatchers.IO) { api.get(path, forceRefresh = true) }
            val array = data.getJSONArray("data")
            val next = (0 until array.length()).mapNotNull(array::optJSONObject)
            val visible = if (from == null) next else next.filter { it.optString("assignedDate").take(10) >= from }
            rows = if (page == 1) visible else (rows + visible).distinctBy { it.optString("id") }
            total = data.optInt("total")
            hasMore = page * 20 < total && (from == null ||
                (next.size == 20 && next.last().optString("assignedDate").take(10) >= from))
        } catch (cancel: CancellationException) {
            throw cancel
        } catch (failure: Exception) {
            error = failure.message ?: "Unable to load homework."
        } finally {
            loading = false
        }
    }

    val filteredRows = remember(rows, searchQuery) {
        val q = searchQuery.trim().lowercase()
        if (q.isEmpty()) rows
        else rows.filter { hw ->
            val title = hw.optString("title").lowercase()
            val cls = hw.optJSONObject("class")?.optString("name").orEmpty().lowercase()
            val sec = hw.optJSONObject("section")?.optString("name").orEmpty().lowercase()
            q in title || q in cls || q in sec
        }
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            AdminPremiumPageHeader(
                title = "Homework",
                subtitle = "Published classwork & assignments",
                onBack = onBack,
                actionIcon = Lucide.RefreshCw,
                actionDescription = "Refresh homework",
                actionEnabled = !loading,
                onAction = { refresh++ },
            )
        },
    ) { padding ->
        PullToRefreshBox(
            isRefreshing = loading && rows.isNotEmpty(),
            onRefresh = { refresh++ },
            modifier = Modifier.fillMaxSize().padding(padding),
        ) {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                // Compact top controls: segmented range + New button
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Surface(
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(14.dp),
                            color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = if (isLight) 0.55f else 0.35f),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f)),
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(3.dp),
                                horizontalArrangement = Arrangement.spacedBy(2.dp),
                            ) {
                                listOf("2 days", "7 days", "All").forEach { option ->
                                    val selected = range == option
                                    Surface(
                                        onClick = {
                                            if (!selected) {
                                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                                range = option
                                                page = 1
                                                rows = emptyList()
                                            }
                                        },
                                        modifier = Modifier.weight(1f),
                                        shape = RoundedCornerShape(11.dp),
                                        color = if (selected) MaterialTheme.colorScheme.surface else Color.Transparent,
                                        shadowElevation = if (selected) 1.dp else 0.dp,
                                    ) {
                                        Box(
                                            modifier = Modifier.padding(vertical = 8.dp),
                                            contentAlignment = Alignment.Center,
                                        ) {
                                            Text(
                                                text = option,
                                                style = MaterialTheme.typography.labelMedium,
                                                fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                                color = if (selected) AdminWebIndigo else MaterialTheme.colorScheme.onSurfaceVariant,
                                                maxLines = 1,
                                            )
                                        }
                                    }
                                }
                            }
                        }

                        Button(
                            onClick = {
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                onCreate()
                            },
                            shape = RoundedCornerShape(14.dp),
                            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 10.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = AdminWebIndigo,
                                contentColor = Color.White,
                            ),
                        ) {
                            Icon(Lucide.Plus, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(5.dp))
                            Text("New", fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                        }
                    }
                }

                // Quick search
                item {
                    OutlinedTextField(
                        value = searchQuery,
                        onValueChange = { searchQuery = it.take(80) },
                        modifier = Modifier.fillMaxWidth(),
                        placeholder = { Text("Search subject, topic or class") },
                        leadingIcon = { Icon(Lucide.Search, contentDescription = null, modifier = Modifier.size(18.dp), tint = AdminWebSlate) },
                        trailingIcon = {
                            if (searchQuery.isNotEmpty()) {
                                IconButton(onClick = { searchQuery = "" }) {
                                    Icon(Lucide.X, contentDescription = "Clear search", modifier = Modifier.size(18.dp))
                                }
                            }
                        },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = AdminWebIndigo,
                            unfocusedBorderColor = AdminWebBorder,
                            focusedContainerColor = MaterialTheme.colorScheme.surface,
                            unfocusedContainerColor = MaterialTheme.colorScheme.surface,
                        ),
                    )
                }

                // Count header
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 2.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        val shownCount = if (searchQuery.isNotBlank()) filteredRows.size
                            else if (range == "All") total else rows.size
                        Text(
                            "$shownCount ${if (shownCount == 1) "assignment" else "assignments"} · $range",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.SemiBold,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        if (rows.isNotEmpty() && searchQuery.isBlank()) {
                            Text(
                                "${rows.size} loaded",
                                style = MaterialTheme.typography.labelSmall,
                                color = AdminWebSlate,
                            )
                        }
                    }
                }

                if (loading && rows.isEmpty()) {
                    items(5) {
                        Box(
                            Modifier
                                .fillMaxWidth()
                                .height(86.dp)
                                .clip(RoundedCornerShape(16.dp))
                                .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f)),
                        )
                    }
                }

                error?.let { message ->
                    item {
                        AdminCard(Modifier.fillMaxWidth()) {
                            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(message, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodyMedium)
                                TextButton(onClick = { refresh++ }) { Text("Try again") }
                            }
                        }
                    }
                }

                if (!loading && filteredRows.isEmpty() && error == null) {
                    item {
                        AdminCard(Modifier.fillMaxWidth()) {
                            Column(
                                Modifier.fillMaxWidth().padding(22.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Surface(
                                    shape = CircleShape,
                                    color = AdminWebIndigo.copy(alpha = if (isLight) 0.10f else 0.22f),
                                    modifier = Modifier.size(44.dp),
                                ) {
                                    Box(contentAlignment = Alignment.Center) {
                                        Icon(Lucide.BookOpenCheck, null, modifier = Modifier.size(20.dp), tint = AdminWebIndigo)
                                    }
                                }
                                Text(
                                    if (searchQuery.isNotBlank()) "No matching homework" else "No homework in this period",
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.SemiBold,
                                )
                                Text(
                                    if (searchQuery.isNotBlank()) "Try a different keyword or switch to 7 days / All."
                                    else "Choose 7 days or All to review earlier classwork.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }
                    }
                }

                items(filteredRows, key = { it.optString("id") }) { homework ->
                    HomeworkRowCard(homework = homework, today = today, isLight = isLight)
                }

                if (hasMore && searchQuery.isBlank()) {
                    item {
                        OutlinedButton(
                            onClick = { page++ },
                            enabled = !loading,
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(14.dp),
                        ) {
                            Text(if (loading) "Loading…" else "Load more", fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun HomeworkRowCard(homework: JSONObject, today: LocalDate, isLight: Boolean) {
    val rawTitle = homework.optString("title").trim()
    val parts = rawTitle.split(" - ", limit = 2)
    val subjectLabel = if (parts.size == 2) parts[0].trim() else ""
    val topicTitle = if (parts.size == 2 && parts[1].isNotBlank()) parts[1].trim() else rawTitle
    val accent = homeworkAccent(subjectLabel.ifBlank { rawTitle })
    val className = homework.optJSONObject("class")?.optString("name").orEmpty().trim()
    val sectionName = homework.optJSONObject("section")?.optString("name").orEmpty().trim()
    val audience = listOf(className, sectionName).filter(String::isNotBlank).joinToString(" · ")
    val assignedDate = homework.optString("assignedDate").take(10)
    val dueDateIso = homework.optString("dueDate").take(10)
    val dueDate = runCatching { LocalDate.parse(dueDateIso) }.getOrNull()
    val isActive = homework.optBoolean("active", true)

    val (dueLabel, dueAccent) = when {
        dueDate == null -> "Due ${shortDate(dueDateIso)}" to AdminWebSlate
        dueDate.isBefore(today) -> "Overdue · ${shortDate(dueDateIso)}" to Color(0xFFE11D48)
        dueDate == today -> "Due today" to Color(0xFFD97706)
        dueDate == today.plusDays(1) -> "Due tomorrow" to Color(0xFF0284C7)
        else -> "Due ${shortDate(dueDateIso)}" to AdminWebSlate
    }

    AdminCard(Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.Top,
        ) {
            // Left color-coded subject icon badge
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = accent.copy(alpha = if (isLight) 0.11f else 0.22f),
                modifier = Modifier.size(40.dp),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        Lucide.BookOpenCheck,
                        contentDescription = null,
                        modifier = Modifier.size(19.dp),
                        tint = accent,
                    )
                }
            }

            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(5.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (subjectLabel.isNotBlank()) {
                        Text(
                            text = subjectLabel,
                            modifier = Modifier.weight(1f, fill = false),
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurface,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    } else {
                        Text(
                            text = topicTitle,
                            modifier = Modifier.weight(1f, fill = false),
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurface,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    if (!isActive) {
                        HomeworkPill(text = "Draft", accent = Color(0xFFD97706), isLight = isLight)
                    }
                }

                if (subjectLabel.isNotBlank() && topicTitle.isNotBlank()) {
                    Text(
                        text = topicTitle,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth().padding(top = 2.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (audience.isNotBlank()) {
                        HomeworkPill(text = audience, accent = accent, isLight = isLight)
                    }
                    HomeworkPill(text = dueLabel, accent = dueAccent, isLight = isLight)
                    Spacer(Modifier.weight(1f))
                    if (assignedDate.isNotBlank()) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(3.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Icon(Lucide.Calendar, null, modifier = Modifier.size(11.dp), tint = AdminWebSlate)
                            Text(
                                text = shortDate(assignedDate).substringBeforeLast(" "),
                                style = MaterialTheme.typography.labelSmall,
                                color = AdminWebSlate,
                                maxLines = 1,
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun HomeworkPill(text: String, accent: Color, isLight: Boolean) {
    Surface(
        shape = RoundedCornerShape(8.dp),
        color = accent.copy(alpha = if (isLight) 0.10f else 0.22f),
    ) {
        Text(
            text = text,
            modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp),
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.SemiBold,
            color = accent,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

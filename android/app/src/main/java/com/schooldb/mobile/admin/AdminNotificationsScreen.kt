package com.schooldb.mobile.admin

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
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
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import com.composables.icons.lucide.CalendarCheck
import com.composables.icons.lucide.ChevronDown
import com.composables.icons.lucide.ChevronUp
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.Megaphone
import com.composables.icons.lucide.RefreshCw
import com.composables.icons.lucide.Search
import com.composables.icons.lucide.X
import com.schooldb.mobile.network.ApiException
import com.schooldb.mobile.network.AuthenticatedApiClient
import com.schooldb.mobile.ui.notifications.NotificationDayHeading
import com.schooldb.mobile.ui.notifications.NotificationFilter
import com.schooldb.mobile.ui.notifications.PremiumNotificationCard
import com.schooldb.mobile.ui.notifications.PremiumNotificationData
import com.schooldb.mobile.ui.notifications.PremiumNotificationEmpty
import com.schooldb.mobile.ui.notifications.matches
import com.schooldb.mobile.ui.notifications.notificationDay
import java.io.IOException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

internal data class AdminNotification(
    val id: String,
    val title: String,
    val body: String,
    val category: String,
    val priority: String,
    val target: String,
    val publishedAt: String,
    val read: Boolean,
)

internal data class AdminNotificationsState(
    val items: List<AdminNotification> = emptyList(),
    val loading: Boolean = true,
    val error: String? = null,
)

internal sealed interface AdminNotificationRow {
    val key: String
    val day: String
    val read: Boolean

    data class Single(val item: AdminNotification, override val day: String) : AdminNotificationRow {
        override val key: String get() = item.id
        override val read: Boolean get() = item.read
    }

    data class DailyAttendanceSummary(
        override val day: String,
        val publishedAt: String,
        val entries: List<AdminNotification>,
        val classesCount: Int,
        val totalStudents: Int,
        val present: Int,
        val absent: Int,
        val late: Int,
        val leave: Int,
    ) : AdminNotificationRow {
        override val key: String get() = "attendance-summary-$day"
        override val read: Boolean get() = entries.all { it.read }
    }
}

private val ATTENDANCE_BODY_PATTERN = Regex(
    """(\d+)\s+students?\s*·\s*(\d+)\s+present\s*·\s*(\d+)\s+absent\s*·\s*(\d+)\s+late\s*·\s*(\d+)\s+leave""",
    RegexOption.IGNORE_CASE,
)

internal fun isStudentOnlyAttendanceAlert(item: AdminNotification): Boolean {
    val category = item.category.trim().uppercase()
    val body = item.body.trim().lowercase()
    return (category == "ATTENDANCE" || category == "ATTENDANCE_ALERT") &&
        (body.startsWith("you were marked ") || body.contains("was marked absent"))
}

internal fun isAttendanceSummaryItem(item: AdminNotification): Boolean {
    val category = item.category.trim().uppercase()
    val title = item.title.trim().lowercase()
    return category == "ATTENDANCE_SUMMARY" || title.endsWith("attendance completed")
}

/**
 * Filters out individual student absence alerts that do not belong in an admin/principal
 * inbox, and collapses per-class attendance completion notices into one expandable
 * day-wise summary card per date.
 */
internal fun groupAdminNotificationsForDisplay(items: List<AdminNotification>): List<AdminNotificationRow> {
    val relevant = items.filterNot(::isStudentOnlyAttendanceAlert)
    val summariesByDay = linkedMapOf<String, MutableList<AdminNotification>>()
    val singlesByOrder = mutableListOf<Pair<String, AdminNotification?>>()
    val emittedDays = mutableSetOf<String>()

    for (item in relevant) {
        val day = notificationDay(item.publishedAt)
        if (isAttendanceSummaryItem(item)) {
            summariesByDay.getOrPut(day) { mutableListOf() }.add(item)
            if (emittedDays.add(day)) {
                singlesByOrder.add(day to null)
            }
        } else {
            singlesByOrder.add(day to item)
        }
    }

    return singlesByOrder.map { (day, single) ->
        if (single != null) {
            AdminNotificationRow.Single(single, day)
        } else {
            val entries = summariesByDay[day].orEmpty()
            var students = 0
            var present = 0
            var absent = 0
            var late = 0
            var leave = 0
            entries.forEach { entry ->
                val match = ATTENDANCE_BODY_PATTERN.find(entry.body)
                if (match != null) {
                    students += match.groupValues[1].toIntOrNull() ?: 0
                    present += match.groupValues[2].toIntOrNull() ?: 0
                    absent += match.groupValues[3].toIntOrNull() ?: 0
                    late += match.groupValues[4].toIntOrNull() ?: 0
                    leave += match.groupValues[5].toIntOrNull() ?: 0
                }
            }
            AdminNotificationRow.DailyAttendanceSummary(
                day = day,
                publishedAt = entries.firstOrNull()?.publishedAt.orEmpty(),
                entries = entries,
                classesCount = entries.size,
                totalStudents = students,
                present = present,
                absent = absent,
                late = late,
                leave = leave,
            )
        }
    }
}

internal class AdminNotificationsViewModel : ViewModel() {
    private val api = AuthenticatedApiClient()
    private val mutableState = MutableStateFlow(AdminNotificationsState())
    val state = mutableState.asStateFlow()

    private var loadJob: Job? = null

    fun load(forceRefresh: Boolean = false) {
        if (loadJob?.isActive == true) return
        if (mutableState.value.loading && mutableState.value.items.isNotEmpty()) return
        mutableState.update { current -> current.copy(loading = true, error = null) }
        loadJob = viewModelScope.launch(Dispatchers.IO) {
            try {
                val data = withContext(Dispatchers.IO) {
                    api.get("api/v1/mobile/admin/notifications", cacheTtlMillis = 120_000L,
                        forceRefresh = forceRefresh)
                }
                val rows = data.getJSONArray("items")
                mutableState.value = AdminNotificationsState(
                    items = (0 until rows.length()).map { index ->
                        rows.getJSONObject(index).let { item ->
                            AdminNotification(
                                id = item.getString("id"),
                                title = item.optString("title"),
                                body = item.optString("body"),
                                category = item.optString("category"),
                                priority = item.optString("priority"),
                                target = item.optString("targetLabel"),
                                publishedAt = item.optString("publishedAt"),
                                read = item.optBoolean("read"),
                            )
                        }
                    },
                    loading = false,
                )
            } catch (cancel: CancellationException) {
                throw cancel
            } catch (error: Exception) {
                mutableState.update { current -> current.copy(loading = false, error = message(error)) }
            }
        }
    }

    fun markRead(item: AdminNotification) {
        if (item.read) return
        mutableState.update { current -> current.copy(
            items = mutableState.value.items.map { if (it.id == item.id) it.copy(read = true) else it },
        ) }
        viewModelScope.launch {
            try {
                withContext(Dispatchers.IO) {
                    api.post("api/v1/mobile/admin/notifications", JSONObject().put("id", item.id))
                }
            } catch (cancel: CancellationException) {
                throw cancel
            } catch (error: Exception) {
                mutableState.update { current -> current.copy(
                    items = mutableState.value.items.map { if (it.id == item.id) it.copy(read = false) else it },
                    error = message(error),
                ) }
            }
        }
    }

    fun markAllRead(items: List<AdminNotification>) {
        val unread = items.filter { !it.read }
        if (unread.isEmpty()) return
        val ids = unread.map { it.id }.toSet()
        mutableState.update { current -> current.copy(
            items = current.items.map { if (it.id in ids) it.copy(read = true) else it },
        ) }
        viewModelScope.launch {
            unread.forEach { item ->
                runCatching {
                    withContext(Dispatchers.IO) {
                        api.post("api/v1/mobile/admin/notifications", JSONObject().put("id", item.id))
                    }
                }
            }
        }
    }

    private fun message(error: Exception) = when (error) {
        is ApiException -> error.message
        is IOException -> "Could not reach SchoolDB. Check your connection."
        else -> "Could not load announcements."
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdminNotificationsScreen(onBack: () -> Unit, onCreate: (() -> Unit)?) {
    val viewModel: AdminNotificationsViewModel = viewModel()
    val state by viewModel.state.collectAsStateWithLifecycle()
    val haptic = LocalHapticFeedback.current
    var filter by rememberSaveable { mutableStateOf(NotificationFilter.ALL) }
    var searchQuery by rememberSaveable { mutableStateOf("") }
    var expandedId by rememberSaveable { mutableStateOf<String?>(null) }
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f

    val relevantItems = remember(state.items) {
        state.items.filterNot(::isStudentOnlyAttendanceAlert)
    }
    val feedTruncated = state.items.size == 50 && state.items.any(::isStudentOnlyAttendanceAlert)
    val allGroupedRows = remember(relevantItems) {
        groupAdminNotificationsForDisplay(relevantItems)
    }
    val unreadCount = allGroupedRows.count { !it.read }
    val visibleRows = remember(relevantItems, filter, searchQuery) {
        val q = searchQuery.trim().lowercase()
        val filtered = relevantItems.filter { item ->
            val matchesFilter = PremiumNotificationData(
                item.id, item.title, item.body, item.category, item.priority,
                item.target, item.publishedAt, item.read,
            ).matches(filter)
            val matchesSearch = q.isEmpty() ||
                q in item.title.lowercase() ||
                q in item.body.lowercase() ||
                q in item.target.lowercase()
            matchesFilter && matchesSearch
        }
        groupAdminNotificationsForDisplay(filtered)
    }

    AdminLightStatusBarEffect()
    BackHandler(onBack = onBack)
    LaunchedEffect(Unit) { viewModel.load() }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            val countWord = if (visibleRows.size == 1) "announcement" else "announcements"
            AdminPremiumPageHeader(
                title = "Announcements",
                subtitle = if (unreadCount > 0) "$unreadCount unread · ${visibleRows.size} $countWord" else "${visibleRows.size} $countWord",
                onBack = onBack,
                actionIcon = Lucide.RefreshCw,
                actionDescription = "Refresh announcements",
                actionEnabled = !state.loading,
                onAction = { viewModel.load(forceRefresh = true) },
            )
        },
    ) { padding ->
        PullToRefreshBox(
            isRefreshing = state.loading && state.items.isNotEmpty(),
            onRefresh = { viewModel.load(forceRefresh = true) },
            modifier = Modifier.fillMaxSize().padding(padding),
        ) {
            if (state.loading && state.items.isEmpty()) {
                AdminNotificationsSkeleton()
            } else {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    // Compact segmented filter + New announcement action
                    item {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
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
                                    listOf(
                                        NotificationFilter.ALL to "All",
                                        NotificationFilter.UNREAD to if (unreadCount > 0) "Unread ($unreadCount)" else "Unread",
                                        NotificationFilter.IMPORTANT to "Important",
                                    ).forEach { (option, label) ->
                                        val selected = filter == option
                                        Surface(
                                            onClick = {
                                                if (!selected) {
                                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                                    filter = option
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
                                                    text = label,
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

                            if (onCreate != null) {
                                Button(
                                    onClick = {
                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                        onCreate()
                                    },
                                    shape = RoundedCornerShape(14.dp),
                                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = AdminWebIndigo,
                                        contentColor = Color.White,
                                    ),
                                ) {
                                    Icon(Lucide.Megaphone, contentDescription = null, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(5.dp))
                                    Text("Post", fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                                }
                            }
                        }
                    }

                    // Quick search bar
                    if (relevantItems.size > 3) {
                        item {
                            OutlinedTextField(
                                value = searchQuery,
                                onValueChange = { searchQuery = it.take(80) },
                                modifier = Modifier.fillMaxWidth(),
                                placeholder = { Text("Search announcements") },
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
                    }

                    if (visibleRows.isEmpty()) item {
                        PremiumNotificationEmpty(filter)
                    }

                    var previousDay: String? = null
                    visibleRows.forEach { row ->
                        if (row.day != previousDay) {
                            item(key = "day-${row.day}") { NotificationDayHeading(row.day) }
                            previousDay = row.day
                        }
                        when (row) {
                            is AdminNotificationRow.DailyAttendanceSummary -> {
                                item(key = row.key) {
                                    DailyAttendanceSummaryCard(
                                        summary = row,
                                        expanded = expandedId == row.key,
                                        isPartialFeed = feedTruncated,
                                        onClick = {
                                            expandedId = if (expandedId == row.key) null else row.key
                                            viewModel.markAllRead(row.entries)
                                        },
                                    )
                                }
                            }
                            is AdminNotificationRow.Single -> {
                                val notification = row.item
                                item(key = row.key) {
                                    PremiumNotificationCard(
                                        item = PremiumNotificationData(
                                            notification.id, notification.title, notification.body, notification.category, notification.priority,
                                            notification.target, notification.publishedAt, notification.read,
                                        ),
                                        expanded = expandedId == notification.id,
                                        onClick = {
                                            expandedId = if (expandedId == notification.id) null else notification.id
                                            viewModel.markRead(notification)
                                        },
                                    )
                                }
                            }
                        }
                    }

                    state.error?.let { message -> item {
                        Text(message, color = MaterialTheme.colorScheme.error)
                    } }
                }
            }
        }
    }
}

@Composable
private fun DailyAttendanceSummaryCard(
    summary: AdminNotificationRow.DailyAttendanceSummary,
    expanded: Boolean,
    isPartialFeed: Boolean = false,
    onClick: () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val semantics = com.schooldb.mobile.ui.theme.LocalSemanticColors.current
    val pct = if (summary.totalStudents > 0) {
        ((summary.present + summary.late) * 100.0) / summary.totalStudents
    } else null
    val pctTone = when {
        pct == null -> semantics.neutral
        pct >= 90.0 -> semantics.success
        pct >= 75.0 -> semantics.warning
        else -> semantics.danger
    }

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .clickable(role = Role.Button, onClick = onClick),
        shape = RoundedCornerShape(18.dp),
        color = colors.surface,
        border = BorderStroke(
            width = if (!summary.read) 1.dp else 0.75.dp,
            color = if (!summary.read) colors.primary.copy(alpha = 0.35f) else colors.outlineVariant,
        ),
    ) {
        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Surface(
                    modifier = Modifier.size(40.dp),
                    shape = RoundedCornerShape(12.dp),
                    color = pctTone.container,
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(Lucide.CalendarCheck, contentDescription = null, tint = pctTone.accent, modifier = Modifier.size(20.dp))
                    }
                }
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            text = "Daily attendance summary",
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                            color = colors.onSurface,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f, fill = false),
                        )
                        if (!summary.read) {
                            Box(Modifier.size(7.dp).clip(CircleShape).background(colors.primary))
                        }
                    }
                    Text(
                        text = buildString {
                            append("${summary.classesCount} ${if (summary.classesCount == 1) "class" else "classes"} marked")
                            if (summary.totalStudents > 0) {
                                append(" · ${summary.totalStudents} students")
                            }
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.onSurfaceVariant,
                    )
                }
                if (pct != null) {
                    com.schooldb.mobile.ui.WorkspaceStatusBadge(
                        label = "${String.format(java.util.Locale.ENGLISH, "%.0f%%", pct)}",
                        tone = pctTone,
                    )
                }
                Icon(
                    if (expanded) Lucide.ChevronUp else Lucide.ChevronDown,
                    contentDescription = if (expanded) "Collapse classes" else "Expand classes",
                    tint = colors.onSurfaceVariant,
                    modifier = Modifier.size(18.dp),
                )
            }

            if (summary.totalStudents > 0) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    AttendanceCountChip("Present", summary.present, semantics.success, Modifier.weight(1f))
                    AttendanceCountChip("Absent", summary.absent, semantics.danger, Modifier.weight(1f))
                    AttendanceCountChip("Late", summary.late, semantics.warning, Modifier.weight(1f))
                    AttendanceCountChip("Leave", summary.leave, semantics.neutral, Modifier.weight(1f))
                }
            }

            if (isPartialFeed) {
                Text(
                    text = "Partial count from latest 50 server notices. View Dashboard for full school attendance.",
                    style = MaterialTheme.typography.labelSmall,
                    color = semantics.warning.accent,
                )
            }

            if (expanded) {
                HorizontalDivider(thickness = 0.5.dp, color = colors.outlineVariant)
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    summary.entries.forEach { entry ->
                        val label = entry.title.replace(Regex("(?i)\\s*attendance completed$"), "").trim()
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.Top,
                        ) {
                            Text(
                                text = label.ifBlank { entry.title },
                                style = MaterialTheme.typography.labelLarge,
                                fontWeight = FontWeight.SemiBold,
                                color = colors.onSurface,
                                modifier = Modifier.padding(end = 10.dp),
                            )
                            Text(
                                text = entry.body,
                                style = MaterialTheme.typography.bodySmall,
                                color = colors.onSurfaceVariant,
                                modifier = Modifier.weight(1f),
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun AttendanceCountChip(
    label: String,
    count: Int,
    tone: com.schooldb.mobile.ui.theme.SemanticTone,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(10.dp),
        color = tone.container,
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 6.dp, vertical = 6.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(
                text = count.toString(),
                style = MaterialTheme.typography.labelLarge.copy(fontFeatureSettings = "tnum"),
                fontWeight = FontWeight.Bold,
                color = tone.onContainer,
            )
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                color = tone.accent,
                maxLines = 1,
            )
        }
    }
}

@Composable
private fun AdminNotificationsSkeleton(modifier: Modifier = Modifier) {
    Column(
        modifier = modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        AdminListSkeletonCard(rows = 5)
    }
}

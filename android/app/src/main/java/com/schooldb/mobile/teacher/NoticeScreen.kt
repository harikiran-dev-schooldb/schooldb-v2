package com.schooldb.mobile.teacher

import androidx.activity.compose.BackHandler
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.composables.icons.lucide.ArrowLeft
import com.composables.icons.lucide.BellOff
import com.composables.icons.lucide.Info
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.RefreshCw
import com.schooldb.mobile.ui.WorkspaceCard
import com.schooldb.mobile.ui.WorkspaceListSkeletonCard
import com.schooldb.mobile.ui.notifications.NotificationDayHeading
import com.schooldb.mobile.ui.notifications.NotificationFilter
import com.schooldb.mobile.ui.notifications.PremiumNotificationCard
import com.schooldb.mobile.ui.notifications.PremiumNotificationData
import com.schooldb.mobile.ui.notifications.PremiumNotificationEmpty
import com.schooldb.mobile.ui.notifications.PremiumNotificationFilters
import com.schooldb.mobile.ui.notifications.matches
import com.schooldb.mobile.ui.notifications.notificationDay

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NoticeScreen(state: NoticeUiState, viewModel: NoticeViewModel) {
    BackHandler(enabled = state.selected != null) { viewModel.close() }
    state.selected?.let { notice ->
        TeacherNoticeDetails(notice, viewModel::close)
        return
    }

    var filter by rememberSaveable { mutableStateOf(NotificationFilter.ALL) }
    val visible = remember(state.items, filter) { state.items.filter { it.premiumData().matches(filter) } }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            com.schooldb.mobile.ui.WorkspacePageHeader(
                navigationIcon = {},
                title = {
                    Column {
                        Text("Notifications", style = MaterialTheme.typography.headlineSmall)
                        Text(
                            if (state.unreadCount > 0) "${state.unreadCount} unread school updates" else "You are all caught up",
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            style = MaterialTheme.typography.bodySmall,
                        )
                    }
                },
                actions = {
                    com.schooldb.mobile.ui.SchoolDbHeaderAction(onClick = viewModel::refresh, enabled = !state.loading) {
                        Icon(Lucide.RefreshCw, "Refresh notifications", Modifier.size(20.dp))
                    }
                },
            )
        },
    ) { padding ->
        when {
            state.loading && state.items.isEmpty() -> Column(
                Modifier.fillMaxSize().padding(padding).padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) { WorkspaceListSkeletonCard(rows = 5) }

            state.error != null && state.items.isEmpty() -> Box(
                Modifier.fillMaxSize().padding(padding).padding(16.dp),
                contentAlignment = Alignment.Center,
            ) {
                WorkspaceCard(Modifier.fillMaxWidth()) {
                    Column(
                        Modifier.fillMaxWidth().padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Surface(
                            modifier = Modifier.size(44.dp),
                            shape = RoundedCornerShape(12.dp),
                            color = MaterialTheme.colorScheme.error.copy(alpha = 0.11f),
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(Lucide.BellOff, null, Modifier.size(22.dp), tint = MaterialTheme.colorScheme.error)
                            }
                        }
                        Spacer(Modifier.height(12.dp))
                        Text("Couldn’t load notifications", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        Spacer(Modifier.height(4.dp))
                        Text(
                            state.error,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            textAlign = TextAlign.Center,
                        )
                        Spacer(Modifier.height(16.dp))
                        Button(
                            onClick = viewModel::refresh,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.height(46.dp),
                        ) { Text("Try again", fontWeight = FontWeight.SemiBold) }
                    }
                }
            }

            else -> PullToRefreshBox(
                isRefreshing = state.loading,
                onRefresh = viewModel::refresh,
                modifier = Modifier.fillMaxSize().padding(padding),
            ) {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(horizontal = 16.dp, vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                item {
                    PremiumNotificationFilters(filter, state.unreadCount, onSelect = { filter = it })
                }
                if (visible.isEmpty()) {
                    item { PremiumNotificationEmpty(filter) }
                } else {
                    var previousDay: String? = null
                    visible.forEach { notice ->
                        val day = notificationDay(notice.publishedAt)
                        if (day != previousDay) {
                            item(key = "day-$day") { NotificationDayHeading(day) }
                            previousDay = day
                        }
                        item(key = notice.id) {
                            PremiumNotificationCard(
                                item = notice.premiumData(),
                                expanded = false,
                                onClick = { viewModel.open(notice) },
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
private fun TeacherNoticeDetails(item: NoticeItem, onBack: () -> Unit) {
    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            com.schooldb.mobile.ui.WorkspacePageHeader(
                navigationIcon = {
                    com.schooldb.mobile.ui.SchoolDbHeaderAction(onClick = onBack) {
                        Icon(Lucide.ArrowLeft, "Back", Modifier.size(20.dp))
                    }
                },
                title = {
                    Column {
                        Text("Notification", style = MaterialTheme.typography.headlineSmall)
                        Text(
                            "School update details",
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            style = MaterialTheme.typography.bodySmall,
                        )
                    }
                },
            )
        },
    ) { padding ->
        Column(
            Modifier.fillMaxSize().padding(padding).verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            PremiumNotificationCard(item.premiumData(), expanded = true, onClick = {})
            WorkspaceCard(Modifier.fillMaxWidth()) {
                Row(
                    Modifier.fillMaxWidth().padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Surface(
                        modifier = Modifier.size(38.dp),
                        shape = RoundedCornerShape(10.dp),
                        color = MaterialTheme.colorScheme.primary.copy(alpha = 0.11f),
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(Lucide.Info, null, Modifier.size(18.dp), tint = MaterialTheme.colorScheme.primary)
                        }
                    }
                    Column(Modifier.weight(1f)) {
                        Text("About this update", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                        Spacer(Modifier.height(2.dp))
                        Text(
                            "Sent to ${item.targetLabel}",
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            style = MaterialTheme.typography.bodySmall,
                        )
                    }
                }
            }
        }
    }
}

private fun NoticeItem.premiumData() = PremiumNotificationData(
    id = id,
    title = title,
    body = body,
    category = category,
    priority = priority,
    target = targetLabel,
    publishedAt = publishedAt,
    read = read,
)

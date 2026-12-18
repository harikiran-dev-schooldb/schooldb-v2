package com.schooldb.mobile.admin

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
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

    val unreadCount = state.items.count { !it.read }
    val visibleItems = remember(state.items, filter, searchQuery) {
        val q = searchQuery.trim().lowercase()
        state.items.filter { item ->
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
    }

    AdminLightStatusBarEffect()
    BackHandler(onBack = onBack)
    LaunchedEffect(Unit) { viewModel.load() }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            AdminPremiumPageHeader(
                title = "Announcements",
                subtitle = if (unreadCount > 0) "$unreadCount unread · ${state.items.size} total" else "${state.items.size} announcements",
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
                    if (state.items.size > 3) {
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

                    if (visibleItems.isEmpty()) item {
                        PremiumNotificationEmpty(filter)
                    }

                    var previousDay: String? = null
                    visibleItems.forEach { notification ->
                        val day = notificationDay(notification.publishedAt)
                        if (day != previousDay) {
                            item(key = "day-$day") { NotificationDayHeading(day) }
                            previousDay = day
                        }
                        item(key = notification.id) {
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

                    if (state.loading) item { CircularProgressIndicator() }
                    state.error?.let { message -> item {
                        Text(message, color = MaterialTheme.colorScheme.error)
                    } }
                }
            }
        }
    }
}

@Composable
private fun AdminNotificationsSkeleton(modifier: Modifier = Modifier) {
    val transition = rememberInfiniteTransition(label = "notifications-skeleton")
    val pulse by transition.animateFloat(
        initialValue = 0.42f,
        targetValue = 0.82f,
        animationSpec = infiniteRepeatable(tween(850), repeatMode = RepeatMode.Reverse),
        label = "notifications-skeleton-pulse",
    )
    val fill = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = pulse)
    LazyColumn(modifier.fillMaxSize(), contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                repeat(3) { Box(Modifier.size(width = 88.dp, height = 34.dp)
                    .clip(RoundedCornerShape(12.dp)).background(fill)) }
            }
        }
        items(5) {
            Box(Modifier.fillMaxWidth().height(104.dp).clip(RoundedCornerShape(18.dp)).background(fill))
        }
    }
}

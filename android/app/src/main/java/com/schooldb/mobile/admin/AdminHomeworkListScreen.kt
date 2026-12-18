package com.schooldb.mobile.admin

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.Plus
import com.composables.icons.lucide.RefreshCw
import com.schooldb.mobile.network.AuthenticatedApiClient
import com.schooldb.mobile.ui.WorkspaceFilterChip
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.time.LocalDate
import java.time.ZoneId

@Composable
internal fun AdminHomeworkListScreen(onBack: () -> Unit, onCreate: () -> Unit, revision: Int) {
    BackHandler(onBack = onBack)
    val api = remember { AuthenticatedApiClient() }
    var range by remember { mutableStateOf("2 days") }
    var page by remember { mutableIntStateOf(1) }
    var rows by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    var total by remember { mutableIntStateOf(0) }
    var hasMore by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    var refresh by remember { mutableIntStateOf(0) }

    LaunchedEffect(range, page, revision, refresh) {
        loading = true
        error = null
        try {
            val today = LocalDate.now(ZoneId.of("Asia/Kolkata"))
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

    Scaffold(topBar = {
        AdminPremiumPageHeader("Homework", "Published classwork", onBack,
            actionIcon = Lucide.RefreshCw, actionDescription = "Refresh homework",
            onAction = { refresh++ })
    }) { padding ->
        LazyColumn(Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)) {
            item {
                Button(onClick = onCreate, modifier = Modifier.fillMaxWidth()) {
                    Icon(Lucide.Plus, null, Modifier.size(18.dp))
                    Spacer(Modifier.width(8.dp))
                    Text("Create homework")
                }
            }
            item {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("2 days", "7 days", "All").forEach { option ->
                        WorkspaceFilterChip(selected = range == option, onClick = {
                            range = option
                            page = 1
                            rows = emptyList()
                        }, label = { Text(option) })
                    }
                }
            }
            item { Text("${if (range == "All") total else rows.size} homework items · $range", style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.onSurfaceVariant) }
            if (loading && rows.isEmpty()) item { CircularProgressIndicator() }
            error?.let { message -> item {
                AdminCard(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(16.dp)) {
                        Text(message, color = MaterialTheme.colorScheme.error)
                        TextButton(onClick = { refresh++ }) { Text("Try again") }
                    }
                }
            } }
            if (!loading && rows.isEmpty() && error == null) item {
                AdminCard(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(20.dp)) {
                        Text("No homework in this period", style = MaterialTheme.typography.titleMedium)
                        Text("Choose 7 days or All to review earlier work.",
                            color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
            items(rows, key = { it.optString("id") }) { homework ->
                val audience = listOfNotNull(homework.optJSONObject("class")?.optString("name"),
                    homework.optJSONObject("section")?.optString("name")).filter(String::isNotBlank).joinToString(" · ")
                AdminCard(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        Text(homework.optString("title"), style = MaterialTheme.typography.titleMedium)
                        Text("${shortDate(homework.optString("assignedDate"))} · $audience",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text("Due ${shortDate(homework.optString("dueDate"))}",
                            style = MaterialTheme.typography.bodySmall)
                        AdminBadge(if (homework.optBoolean("active")) "Published" else "Draft")
                    }
                }
            }
            if (hasMore) item {
                OutlinedButton(onClick = { page++ }, enabled = !loading, modifier = Modifier.fillMaxWidth()) {
                    Text(if (loading) "Loading…" else "Load more")
                }
            }
        }
    }
}

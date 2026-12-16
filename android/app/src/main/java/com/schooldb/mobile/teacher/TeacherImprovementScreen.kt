package com.schooldb.mobile.teacher

import com.schooldb.mobile.ui.WorkspacePanel
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.schooldb.mobile.network.AuthenticatedApiClient
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject

private data class LearningFollowUp(
    val id: String, val student: String, val status: String, val dueDate: String,
    val action: String, val parentContacted: Boolean, val subject: String?,
    val baseline: String?, val target: String?, val reassessment: String?,
)

private fun JSONObject.presentString(key: String): String? =
    if (isNull(key)) null else optString(key).takeIf { it.isNotBlank() }

@Composable
internal fun TeacherImprovementScreen(schoolSlug: String, onBack: () -> Unit) {
    val api = remember(schoolSlug) { AuthenticatedApiClient() }
    val scope = rememberCoroutineScope()
    var page by remember(schoolSlug) { mutableIntStateOf(1) }
    var revision by remember(schoolSlug) { mutableIntStateOf(0) }
    var rows by remember(schoolSlug) { mutableStateOf<List<LearningFollowUp>>(emptyList()) }
    var summary by remember(schoolSlug) { mutableStateOf<JSONObject?>(null) }
    var loading by remember(schoolSlug) { mutableStateOf(true) }
    var saving by remember(schoolSlug) { mutableStateOf<String?>(null) }
    var error by remember(schoolSlug) { mutableStateOf<String?>(null) }
    var hasMore by remember(schoolSlug) { mutableStateOf(false) }
    LaunchedEffect(schoolSlug, page, revision) {
        loading = true
        error = null
        rows = emptyList()
        summary = null
        hasMore = false
        try {
            // No offline cache for student intervention data.
            val data = api.get("api/v1/student-follow-ups?source=EXAM_FAILURE&page=$page")
            summary = data.optJSONObject("improvement")
            val items = data.getJSONArray("followUps")
            rows = buildList {
                repeat(items.length()) { index ->
                    val item = items.getJSONObject(index)
                    if (item.optString("source") != "EXAM_FAILURE") return@repeat
                    val student = item.getJSONObject("student")
                    val evidence = item.optJSONObject("improvement")
                    add(LearningFollowUp(
                        item.getString("id"), student.presentString("fullName") ?: student.optString("admissionNo"),
                        item.optString("status"), item.optString("dueDate"), item.optString("nextAction"),
                        !item.isNull("parentContactedAt"), evidence?.presentString("subject"),
                        evidence?.presentString("baseline"), evidence?.presentString("target"),
                        evidence?.presentString("reassessment"),
                    ))
                }
            }
            hasMore = data.optBoolean("hasMore")
        } catch (cancel: CancellationException) {
            throw cancel
        } catch (failure: Exception) {
            error = failure.message ?: "Unable to load learning plans."
        } finally {
            loading = false
        }
    }
    fun update(item: LearningFollowUp, body: JSONObject) {
        if (saving != null) return
        saving = item.id
        error = null
        scope.launch {
            try {
                api.patch("api/v1/student-follow-ups/${item.id}", body)
                revision++
            } catch (cancel: CancellationException) {
                throw cancel
            } catch (failure: Exception) {
                error = failure.message ?: "Unable to update follow-up."
            } finally { saving = null }
        }
    }
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                TextButton(onClick = onBack) { Text("Back") }
                TextButton(onClick = { revision++ }, enabled = !loading && saving == null) { Text("Refresh") }
            }
            Text("Academic improvement", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(4.dp))
            Text("Your assigned academic follow-ups. Review targets and later assessment marks; contact parents only through approved school channels.", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        summary?.let { data ->
            item {
                WorkspacePanel(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface), border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("My learning plans", fontWeight = FontWeight.SemiBold)
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            LearningMetric("Plans", data.optInt("plans"), Modifier.weight(1f))
                            LearningMetric("Reassessed", data.optInt("reassessed"), Modifier.weight(1f))
                        }
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            LearningMetric("Improved", data.optInt("improved"), Modifier.weight(1f))
                            LearningMetric("Target met", data.optInt("targetMet"), Modifier.weight(1f))
                        }
                        Text("Parent contacted: ${data.optInt("parentContacted")}", color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }
        if (loading) item { LinearProgressIndicator(Modifier.fillMaxWidth()) }
        error?.let { message -> item { Text(message, color = MaterialTheme.colorScheme.error) } }
        if (!loading && rows.isEmpty() && error == null) item { WorkspacePanel(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainerLow)) { Text("No academic follow-ups on this page.", Modifier.padding(20.dp), color = MaterialTheme.colorScheme.onSurfaceVariant) } }
        items(rows, key = { it.id }) { item ->
            WorkspacePanel(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface), border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(item.student, fontWeight = FontWeight.Bold)
                    Text("${item.status.replace('_', ' ')} · Review ${item.dueDate}", style = MaterialTheme.typography.bodySmall)
                    Text(item.action)
                    item.subject?.let { subject ->
                        Text("$subject · Baseline ${item.baseline ?: "N/A"}% · Target ${item.target ?: "N/A"}%")
                        Text(item.reassessment?.let { "Reassessment $it%" } ?: "Awaiting comparable reassessment")
                    }
                    Text(if (item.parentContacted) "Parent contact recorded" else "Parent contact not recorded")
                    if (item.status == "OPEN") OutlinedButton(onClick = { update(item, JSONObject().put("status", "IN_PROGRESS")) }, enabled = saving == null) { Text("Start support") }
                    if (!item.parentContacted && item.status != "COMPLETED") OutlinedButton(onClick = { update(item, JSONObject().put("parentContacted", true)) }, enabled = saving == null) { Text("Record completed parent contact") }
                }
            }
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                TextButton(onClick = { page-- }, enabled = page > 1 && !loading && saving == null) { Text("Previous") }
                Text("Page $page", modifier = Modifier.padding(top = 12.dp))
                TextButton(onClick = { page++ }, enabled = hasMore && !loading && saving == null) { Text("Next") }
            }
        }
    }
}

@Composable
private fun LearningMetric(label: String, count: Int, modifier: Modifier = Modifier) {
    Surface(modifier, shape = MaterialTheme.shapes.medium, color = MaterialTheme.colorScheme.surfaceContainerLow) {
        Column(Modifier.padding(12.dp)) {
            Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Text(count.toString(), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
        }
    }
}

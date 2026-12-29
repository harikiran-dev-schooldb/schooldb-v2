package com.schooldb.mobile.teacher

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.composables.icons.lucide.ArrowLeft
import com.composables.icons.lucide.Check
import com.composables.icons.lucide.ClipboardCheck
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.Phone
import com.composables.icons.lucide.RefreshCw
import com.composables.icons.lucide.TrendingUp
import com.schooldb.mobile.network.AuthenticatedApiClient
import com.schooldb.mobile.ui.SchoolDbHeaderAction
import com.schooldb.mobile.ui.WorkspaceCard
import com.schooldb.mobile.ui.WorkspacePageHeader
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject

private data class LearningFollowUp(
    val id: String,
    val student: String,
    val status: String,
    val dueDate: String,
    val action: String,
    val parentContacted: Boolean,
    val subject: String?,
    val baseline: String?,
    val target: String?,
    val reassessment: String?,
)

private fun JSONObject.presentString(key: String): String? =
    if (isNull(key)) null else optString(key).takeIf { it.isNotBlank() }

@Composable
internal fun TeacherImprovementScreen(schoolSlug: String, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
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
                    add(
                        LearningFollowUp(
                            item.getString("id"),
                            student.presentString("fullName") ?: student.optString("admissionNo"),
                            item.optString("status"),
                            item.optString("dueDate"),
                            item.optString("nextAction"),
                            !item.isNull("parentContactedAt"),
                            evidence?.presentString("subject"),
                            evidence?.presentString("baseline"),
                            evidence?.presentString("target"),
                            evidence?.presentString("reassessment"),
                        ),
                    )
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
            } finally {
                saving = null
            }
        }
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            WorkspacePageHeader(
                navigationIcon = {
                    SchoolDbHeaderAction(onClick = onBack) {
                        Icon(Lucide.ArrowLeft, "Back", Modifier.size(20.dp))
                    }
                },
                title = {
                    Column {
                        Text("Academic improvement", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                        Text(
                            "Assigned learning plans & follow-ups",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                },
                actions = {
                    SchoolDbHeaderAction(onClick = { revision++ }, enabled = !loading && saving == null) {
                        Icon(Lucide.RefreshCw, "Refresh", Modifier.size(20.dp))
                    }
                },
            )
        },
    ) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                val accent = MaterialTheme.colorScheme.primary
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    color = accent.copy(alpha = 0.08f),
                    border = BorderStroke(1.dp, accent.copy(alpha = 0.22f)),
                    shadowElevation = 0.dp,
                    tonalElevation = 0.dp,
                ) {
                    Row(
                        Modifier.fillMaxWidth().padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Surface(
                            modifier = Modifier.size(38.dp),
                            shape = RoundedCornerShape(10.dp),
                            color = accent.copy(alpha = 0.14f),
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(Lucide.TrendingUp, null, Modifier.size(19.dp), tint = accent)
                            }
                        }
                        Text(
                            "Review targets and reassessment marks. Contact parents only through approved school channels.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.weight(1f),
                        )
                    }
                }
            }

            summary?.let { data ->
                item {
                    WorkspaceCard(Modifier.fillMaxWidth()) {
                        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Row(
                                Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text("My learning plans", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                Surface(
                                    shape = CircleShape,
                                    color = MaterialTheme.colorScheme.tertiary.copy(alpha = 0.11f),
                                ) {
                                    Text(
                                        "Parents contacted: ${data.optInt("parentContacted")}",
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = FontWeight.SemiBold,
                                        color = MaterialTheme.colorScheme.tertiary,
                                    )
                                }
                            }
                            Text(
                                "Counts started exam-failure learning plans across active enrollments. Outcomes use later same-subject exams.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                            Row(
                                Modifier.fillMaxWidth().height(IntrinsicSize.Max),
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                LearningMetric("Plans", data.optInt("plans"), MaterialTheme.colorScheme.primary, Modifier.weight(1f).fillMaxHeight())
                                LearningMetric("Reassessed", data.optInt("reassessed"), MaterialTheme.colorScheme.tertiary, Modifier.weight(1f).fillMaxHeight())
                            }
                            Row(
                                Modifier.fillMaxWidth().height(IntrinsicSize.Max),
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                LearningMetric("Improved", data.optInt("improved"), Color(0xFF059669), Modifier.weight(1f).fillMaxHeight())
                                LearningMetric("Target met", data.optInt("targetMet"), Color(0xFF059669), Modifier.weight(1f).fillMaxHeight())
                            }
                        }
                    }
                }
            }

            if (loading) {
                item {
                    LinearProgressIndicator(
                        modifier = Modifier.fillMaxWidth().height(5.dp).clip(RoundedCornerShape(4.dp)),
                    )
                }
            }

            error?.let { message ->
                item {
                    val errTint = MaterialTheme.colorScheme.error
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(14.dp),
                        color = errTint.copy(alpha = 0.08f),
                        border = BorderStroke(1.dp, errTint.copy(alpha = 0.25f)),
                        shadowElevation = 0.dp,
                        tonalElevation = 0.dp,
                    ) {
                        Text(
                            message,
                            modifier = Modifier.padding(14.dp),
                            style = MaterialTheme.typography.bodySmall,
                            color = errTint,
                            fontWeight = FontWeight.Medium,
                        )
                    }
                }
            }

            if (!loading && rows.isEmpty() && error == null) {
                item {
                    WorkspaceCard(Modifier.fillMaxWidth()) {
                        Column(
                            Modifier.fillMaxWidth().padding(24.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                        ) {
                            Surface(
                                modifier = Modifier.size(44.dp),
                                shape = RoundedCornerShape(12.dp),
                                color = MaterialTheme.colorScheme.primary.copy(alpha = 0.11f),
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(Lucide.ClipboardCheck, null, Modifier.size(22.dp), tint = MaterialTheme.colorScheme.primary)
                                }
                            }
                            Spacer(Modifier.height(10.dp))
                            Text("No academic follow-ups", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                            Spacer(Modifier.height(4.dp))
                            Text(
                                "There are no assigned academic improvement plans on this page.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                textAlign = TextAlign.Center,
                            )
                        }
                    }
                }
            }

            if (rows.isNotEmpty()) {
                item {
                    Row(
                        Modifier.fillMaxWidth().padding(top = 4.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            "My follow-ups",
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                        )
                        Surface(
                            shape = CircleShape,
                            color = MaterialTheme.colorScheme.surfaceVariant,
                        ) {
                            Text(
                                if (hasMore) "${rows.size}+" else "${rows.size}",
                                modifier = Modifier.padding(horizontal = 9.dp, vertical = 2.dp),
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.SemiBold,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                }
            }

            items(rows, key = { it.id }) { item ->
                val statusTint = when (item.status) {
                    "COMPLETED" -> Color(0xFF059669)
                    "IN_PROGRESS" -> Color(0xFF2563EB)
                    else -> Color(0xFFD97706)
                }
                WorkspaceCard(Modifier.fillMaxWidth()) {
                    Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(
                            Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Column(Modifier.weight(1f).padding(end = 8.dp)) {
                                Text(item.student, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                                Text(
                                    "Review ${item.dueDate}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                            Surface(shape = CircleShape, color = statusTint.copy(alpha = 0.12f)) {
                                Text(
                                    item.status.replace('_', ' '),
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = statusTint,
                                )
                            }
                        }

                        if (item.action.isNotBlank()) {
                            Text(item.action, style = MaterialTheme.typography.bodyMedium)
                        }

                        item.subject?.let { subject ->
                            Surface(
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(12.dp),
                                color = MaterialTheme.colorScheme.surfaceContainerLow,
                            ) {
                                Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Text(subject, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                                    Text(
                                        "Baseline ${item.baseline ?: "—"}% · Target ${item.target ?: "—"}%",
                                        style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
                                        fontWeight = FontWeight.Medium,
                                    )
                                    Text(
                                        item.reassessment?.let { "Reassessment $it%" } ?: "Awaiting comparable reassessment",
                                        style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                            }
                        }

                        val contactTint = if (item.parentContacted) Color(0xFF059669) else MaterialTheme.colorScheme.onSurfaceVariant
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Icon(
                                if (item.parentContacted) Lucide.Check else Lucide.Phone,
                                contentDescription = null,
                                modifier = Modifier.size(14.dp),
                                tint = contactTint,
                            )
                            Text(
                                if (item.parentContacted) "Parent contact recorded" else "Parent contact not recorded",
                                style = MaterialTheme.typography.labelMedium,
                                color = contactTint,
                                fontWeight = FontWeight.Medium,
                            )
                        }

                        if (item.status == "OPEN") {
                            Button(
                                onClick = { update(item, JSONObject().put("status", "IN_PROGRESS")) },
                                enabled = saving == null,
                                modifier = Modifier.fillMaxWidth().height(46.dp),
                                shape = RoundedCornerShape(12.dp),
                            ) { Text("Start support", fontWeight = FontWeight.SemiBold) }
                        }
                        if (!item.parentContacted && item.status != "COMPLETED") {
                            OutlinedButton(
                                onClick = { update(item, JSONObject().put("parentContacted", true)) },
                                enabled = saving == null,
                                modifier = Modifier.fillMaxWidth().height(46.dp),
                                shape = RoundedCornerShape(12.dp),
                            ) { Text("Record completed parent contact", fontWeight = FontWeight.SemiBold) }
                        }
                    }
                }
            }

            item {
                Row(
                    Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    OutlinedButton(
                        onClick = { page-- },
                        enabled = page > 1 && !loading && saving == null,
                        shape = RoundedCornerShape(12.dp),
                    ) { Text("Previous") }
                    Text(
                        "Page $page",
                        style = MaterialTheme.typography.labelLarge.copy(fontFeatureSettings = "tnum"),
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    OutlinedButton(
                        onClick = { page++ },
                        enabled = hasMore && !loading && saving == null,
                        shape = RoundedCornerShape(12.dp),
                    ) { Text("Next") }
                }
            }
        }
    }
}

@Composable
private fun LearningMetric(label: String, count: Int, accent: Color, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(12.dp),
        color = accent.copy(alpha = 0.08f),
        border = BorderStroke(1.dp, accent.copy(alpha = 0.18f)),
        shadowElevation = 0.dp,
        tonalElevation = 0.dp,
    ) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Text(
                count.toString(),
                style = MaterialTheme.typography.titleLarge.copy(fontFeatureSettings = "tnum"),
                fontWeight = FontWeight.Bold,
                color = accent,
            )
        }
    }
}

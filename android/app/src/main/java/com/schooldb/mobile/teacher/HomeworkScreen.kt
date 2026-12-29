package com.schooldb.mobile.teacher

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Assignment
import androidx.compose.material.icons.filled.Add
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.composables.icons.lucide.ArrowLeft
import com.composables.icons.lucide.Calendar
import com.composables.icons.lucide.ClipboardCheck
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.RefreshCw
import com.schooldb.mobile.ui.RequiredFieldLabel
import com.schooldb.mobile.ui.SchoolDateField
import com.schooldb.mobile.ui.SchoolDbHeaderAction
import com.schooldb.mobile.ui.WorkspaceCard
import com.schooldb.mobile.ui.WorkspaceListSkeletonCard
import com.schooldb.mobile.ui.WorkspacePageHeader
import com.schooldb.mobile.ui.rememberProtectedFormBack
import java.time.LocalDate

@Composable
fun HomeworkScreen(
    onBack: () -> Unit,
    showBack: Boolean = true,
    viewModel: HomeworkViewModel = viewModel(),
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val snackbar = remember { SnackbarHostState() }
    BackHandler {
        if (state.showForm) viewModel.cancelCreating() else onBack()
    }

    LaunchedEffect(state.message) {
        state.message?.let {
            snackbar.showSnackbar(it)
            viewModel.clearMessage()
        }
    }

    if (state.showForm) {
        HomeworkFormScreen(
            state = state,
            snackbar = snackbar,
            onBack = viewModel::cancelCreating,
            onPublish = viewModel::publish,
        )
    } else {
        HomeworkListScreen(
            state = state,
            snackbar = snackbar,
            onBack = onBack,
            showBack = showBack,
            onRefresh = viewModel::refresh,
            onCreate = viewModel::startCreating,
            onEdit = viewModel::startEditing,
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun HomeworkListScreen(
    state: HomeworkUiState,
    snackbar: SnackbarHostState,
    onBack: () -> Unit,
    showBack: Boolean = true,
    onRefresh: () -> Unit,
    onCreate: () -> Unit,
    onEdit: (HomeworkItem) -> Unit,
) {
    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        snackbarHost = { SnackbarHost(snackbar) },
        topBar = {
            WorkspacePageHeader(
                navigationIcon = {
                    if (showBack) {
                        SchoolDbHeaderAction(onClick = onBack) {
                            Icon(Lucide.ArrowLeft, contentDescription = "Back", modifier = Modifier.size(20.dp))
                        }
                    }
                },
                title = {
                    Column {
                        Text("Homework", style = MaterialTheme.typography.headlineSmall)
                        Text(
                            if (state.items.isNotEmpty()) "${state.items.size} published assignment${if (state.items.size == 1) "" else "s"}" else "Publish and manage class work",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                },
                actions = {
                    SchoolDbHeaderAction(onClick = onRefresh, enabled = !state.loading) {
                        Icon(Lucide.RefreshCw, contentDescription = "Refresh", modifier = Modifier.size(20.dp))
                    }
                },
            )
        },
    ) { padding ->
        when {
            state.loading && state.items.isEmpty() -> Column(
                Modifier.fillMaxSize().padding(padding).padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) { WorkspaceListSkeletonCard(rows = 4) }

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
                                Icon(Lucide.ClipboardCheck, null, Modifier.size(22.dp), tint = MaterialTheme.colorScheme.error)
                            }
                        }
                        Spacer(Modifier.height(12.dp))
                        Text("Couldn’t load homework", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        Spacer(Modifier.height(4.dp))
                        Text(state.error, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center)
                        Spacer(Modifier.height(16.dp))
                        Button(
                            onClick = onRefresh,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.height(46.dp),
                        ) { Text("Try again", fontWeight = FontWeight.SemiBold) }
                    }
                }
            }

            else -> PullToRefreshBox(
                isRefreshing = state.loading,
                onRefresh = onRefresh,
                modifier = Modifier.fillMaxSize().padding(padding),
            ) {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                state.error?.let { message -> item { InfoCard("Update failed", message) } }
                item {
                    Button(
                        onClick = onCreate,
                        enabled = state.allocations.isNotEmpty(),
                        modifier = Modifier.fillMaxWidth().height(50.dp),
                        shape = RoundedCornerShape(12.dp),
                    ) {
                        Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(20.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("Create homework", fontWeight = FontWeight.SemiBold)
                    }
                }
                if (state.allocations.isEmpty()) {
                    item {
                        InfoCard(
                            "No class allocations",
                            "No active class and subject allocations are linked to this teacher.",
                        )
                    }
                }
                item {
                    Text(
                        "Recent homework",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(top = 4.dp),
                    )
                }
                if (state.items.isEmpty()) {
                    item {
                        InfoCard(
                            "No homework yet",
                            "Assignments you publish to your classes will appear here.",
                        )
                    }
                } else {
                    items(state.items, key = { it.id }) { HomeworkCard(it, onEdit) }
                }
            }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun HomeworkFormScreen(
    state: HomeworkUiState,
    snackbar: SnackbarHostState,
    onBack: () -> Unit,
    onPublish: (String?, String, String, String) -> Unit,
) {
    val editingItem = state.editingItem
    var allocationId by rememberSaveable(editingItem?.id) { mutableStateOf(editingItem?.allocationId) }
    var title by rememberSaveable(editingItem?.id) { mutableStateOf(editingItem?.title.orEmpty()) }
    var description by rememberSaveable(editingItem?.id) { mutableStateOf(editingItem?.description.orEmpty()) }
    var dueDate by rememberSaveable(editingItem?.id) {
        mutableStateOf(editingItem?.dueDate ?: LocalDate.now().plusDays(1).toString())
    }
    val requestBack = rememberProtectedFormBack(
        title != editingItem?.title.orEmpty() ||
            description != editingItem?.description.orEmpty() ||
            allocationId != editingItem?.allocationId ||
            dueDate != (editingItem?.dueDate ?: LocalDate.now().plusDays(1).toString()),
        state.saving,
        onBack,
    )

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        snackbarHost = { SnackbarHost(snackbar) },
        topBar = {
            WorkspacePageHeader(
                navigationIcon = {
                    SchoolDbHeaderAction(onClick = requestBack, enabled = !state.saving) {
                        Icon(Lucide.ArrowLeft, contentDescription = "Back", modifier = Modifier.size(20.dp))
                    }
                },
                title = {
                    Column {
                        Text(
                            if (editingItem == null) "Create homework" else "Edit homework",
                            style = MaterialTheme.typography.headlineSmall,
                        )
                        Text(
                            if (editingItem == null) "Assign work to a class & subject" else "Update assignment details",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                },
            )
        },
    ) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            item {
                WorkspaceCard(Modifier.fillMaxWidth()) {
                    Column(
                        Modifier.fillMaxWidth().padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(14.dp),
                    ) {
                        com.schooldb.mobile.ui.WorkspaceOptionPicker(
                            label = "Class, section and subject",
                            value = allocationId,
                            options = state.allocations.map { it.id to it.label },
                            enabled = !state.saving,
                            placeholder = "Choose class, section and subject",
                            onSelect = { allocationId = it },
                        )
                        OutlinedTextField(
                            value = title,
                            onValueChange = { title = it.take(200) },
                            label = { RequiredFieldLabel("Title") },
                            placeholder = { Text("What should students complete?") },
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(12.dp),
                            singleLine = true,
                        )
                        OutlinedTextField(
                            value = description,
                            onValueChange = { description = it.take(2000) },
                            label = { RequiredFieldLabel("Instructions") },
                            placeholder = { Text("Write clear homework instructions") },
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(12.dp),
                            minLines = 5,
                        )
                        SchoolDateField("Due date", dueDate, { dueDate = it }, required = false, enabled = !state.saving)
                    }
                }
            }
            item {
                Button(
                    onClick = { onPublish(allocationId, title, description, dueDate) },
                    enabled = !state.saving,
                    modifier = Modifier.fillMaxWidth().height(50.dp),
                    shape = RoundedCornerShape(12.dp),
                ) {
                    if (state.saving) {
                        CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp, color = MaterialTheme.colorScheme.onPrimary)
                    } else {
                        Icon(Icons.AutoMirrored.Filled.Assignment, contentDescription = null, modifier = Modifier.size(19.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(if (editingItem == null) "Publish homework" else "Save changes", fontWeight = FontWeight.SemiBold)
                    }
                }
            }
        }
    }
}

@Composable
private fun HomeworkCard(item: HomeworkItem, onEdit: (HomeworkItem) -> Unit) {
    val accent = androidx.compose.material3.MaterialTheme.colorScheme.primary
    val classMeta = listOf(item.className, item.sectionName, item.subjectName)
        .filter(String::isNotBlank)
        .joinToString(" · ")
    WorkspaceCard(Modifier.fillMaxWidth()) {
        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Surface(
                    modifier = Modifier.size(40.dp),
                    shape = RoundedCornerShape(11.dp),
                    color = accent.copy(alpha = 0.11f),
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(Lucide.ClipboardCheck, contentDescription = null, tint = accent, modifier = Modifier.size(19.dp))
                    }
                }
                Column(Modifier.weight(1f).padding(start = 12.dp)) {
                    Text(
                        item.title,
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                    if (classMeta.isNotBlank()) {
                        Spacer(Modifier.height(2.dp))
                        Text(
                            classMeta,
                            color = MaterialTheme.colorScheme.primary,
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
            if (item.description.isNotBlank()) {
                Text(
                    item.description,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 3,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Surface(
                    shape = CircleShape,
                    color = MaterialTheme.colorScheme.surfaceContainerLow,
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp),
                    ) {
                        Icon(Lucide.Calendar, null, Modifier.size(13.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(
                            item.dueDate?.let { "Due $it" } ?: "No due date",
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Medium,
                        )
                    }
                }
            }
            OutlinedButton(
                onClick = { onEdit(item) },
                modifier = Modifier.fillMaxWidth().height(44.dp),
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
            ) {
                Text("Edit homework", fontWeight = FontWeight.SemiBold)
            }
        }
    }
}

@Composable
private fun InfoCard(title: String, message: String) {
    WorkspaceCard(Modifier.fillMaxWidth()) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(22.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Surface(
                modifier = Modifier.size(44.dp),
                shape = RoundedCornerShape(12.dp),
                color = MaterialTheme.colorScheme.primary.copy(alpha = 0.11f),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(Lucide.ClipboardCheck, null, Modifier.size(21.dp), tint = MaterialTheme.colorScheme.primary)
                }
            }
            Spacer(Modifier.height(10.dp))
            Text(title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(4.dp))
            Text(
                message,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
            )
        }
    }
}

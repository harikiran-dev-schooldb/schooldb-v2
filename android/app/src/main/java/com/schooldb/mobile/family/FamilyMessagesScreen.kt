package com.schooldb.mobile.family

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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.outlined.Campaign
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material.icons.outlined.ErrorOutline
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.X
import com.schooldb.mobile.ui.SchoolDbHeaderAction
import com.schooldb.mobile.ui.StudentAvatar
import com.schooldb.mobile.ui.WorkspaceListSkeletonCard
import com.schooldb.mobile.ui.WorkspaceOptionPicker
import com.schooldb.mobile.ui.WorkspacePanel
import com.schooldb.mobile.ui.WorkspaceStatusBadge
import com.schooldb.mobile.ui.formatShortDate
import com.schooldb.mobile.ui.theme.semanticColors
import java.time.Instant
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

private fun formatMessageTime(iso: String): String {
    val instant = runCatching { Instant.parse(iso) }
        .getOrElse { runCatching { OffsetDateTime.parse(iso).toInstant() }.getOrNull() }
        ?: return formatShortDate(iso)
    return instant.atZone(ZoneId.of("Asia/Kolkata"))
        .format(DateTimeFormatter.ofPattern("d MMM, h:mm a", Locale.ENGLISH))
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun FamilyMessagesScreen(
    student: FamilyStudent,
    state: FamilyUiState,
    onRefresh: () -> Unit,
    onOpenThread: (String) -> Unit,
    onCreateThread: (studentId: String, teacherUserId: String, subject: String, body: String) -> Unit,
    onReply: (threadId: String, body: String) -> Unit,
    onOpenAnnouncements: () -> Unit,
    onClearNotice: () -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = MaterialTheme.colorScheme
    val semantics = MaterialTheme.semanticColors
    var activeThreadId by rememberSaveable(student.id) { mutableStateOf<String?>(null) }
    var showComposer by rememberSaveable(student.id) { mutableStateOf(false) }

    val activeThread = state.teacherThreads.firstOrNull { it.id == activeThreadId }

    LaunchedEffect(activeThreadId) {
        activeThreadId?.let(onOpenThread)
    }

    BackHandler(enabled = activeThread != null) {
        activeThreadId = null
    }

    if (activeThread != null) {
        ThreadDetailView(
            thread = activeThread,
            saving = state.teacherMessagesSaving,
            error = state.teacherMessagesError,
            onReply = { body -> onReply(activeThread.id, body) },
            onBack = { activeThreadId = null },
            modifier = modifier,
        )
        return
    }

    PullToRefreshBox(
        isRefreshing = state.teacherMessagesLoading && state.teacherThreads.isNotEmpty(),
        onRefresh = onRefresh,
        modifier = modifier
            .fillMaxSize()
            .background(colors.background),
    ) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item(key = "messages-header") {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Column(Modifier.weight(1f)) {
                        Text(
                            text = "Teacher messages",
                            modifier = Modifier.semantics { heading() },
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold,
                            color = colors.onSurface,
                        )
                        Text(
                            text = "Direct conversations for ${student.fullName}",
                            style = MaterialTheme.typography.bodySmall,
                            color = colors.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    SchoolDbHeaderAction(
                        onClick = onRefresh,
                        enabled = !state.teacherMessagesLoading,
                        modifier = Modifier.size(44.dp),
                    ) {
                        Icon(Icons.Default.Refresh, contentDescription = "Refresh messages", modifier = Modifier.size(19.dp))
                    }
                }
            }

            // Actions row: New message (only when class teacher options exist) + Announcements shortcut
            item(key = "messages-actions") {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    if (state.canMessageTeachers && state.teacherOptions.isNotEmpty()) {
                        Button(
                            onClick = {
                                onClearNotice()
                                showComposer = true
                            },
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 46.dp),
                            shape = RoundedCornerShape(14.dp),
                        ) {
                            Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("New message", fontWeight = FontWeight.Bold)
                        }
                    }
                    OutlinedButton(
                        onClick = onOpenAnnouncements,
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 46.dp),
                        shape = RoundedCornerShape(14.dp),
                    ) {
                        Icon(Icons.Outlined.Campaign, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Announcements", fontWeight = FontWeight.SemiBold, maxLines = 1)
                    }
                }
            }

            state.teacherMessagesNotice?.let { notice ->
                item(key = "messages-notice") {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(14.dp),
                        color = semantics.success.container,
                        border = BorderStroke(0.75.dp, semantics.success.border),
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 14.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(notice, Modifier.weight(1f), style = MaterialTheme.typography.bodySmall, color = semantics.success.onContainer)
                            TextButton(onClick = onClearNotice) { Text("OK", color = semantics.success.accent) }
                        }
                    }
                }
            }

            when {
                state.teacherMessagesLoading && state.teacherThreads.isEmpty() -> {
                    item(key = "messages-loading") {
                        WorkspaceListSkeletonCard(rows = 4)
                    }
                }
                state.teacherMessagesError != null && state.teacherThreads.isEmpty() -> {
                    item(key = "messages-error") {
                        WorkspacePanel(Modifier.fillMaxWidth()) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(20.dp),
                                verticalArrangement = Arrangement.spacedBy(10.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                            ) {
                                Icon(Icons.Outlined.ErrorOutline, contentDescription = null, tint = semantics.danger.accent, modifier = Modifier.size(28.dp))
                                Text(
                                    text = state.teacherMessagesError,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = semantics.danger.onContainer,
                                )
                                Text(
                                    text = "You can still read all school notices and teacher updates in Announcements.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = colors.onSurfaceVariant,
                                )
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    OutlinedButton(onClick = onRefresh) { Text("Retry") }
                                    Button(onClick = onOpenAnnouncements) { Text("Open Announcements") }
                                }
                            }
                        }
                    }
                }
                !state.canMessageTeachers && state.teacherThreads.isEmpty() -> {
                    item(key = "messages-parent-only") {
                        WorkspacePanel(Modifier.fillMaxWidth()) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(20.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                            ) {
                                Icon(Icons.Outlined.ChatBubbleOutline, contentDescription = null, tint = colors.primary, modifier = Modifier.size(28.dp))
                                Text(
                                    text = "Direct teacher messages are for parents",
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.Bold,
                                )
                                Text(
                                    text = "Check Announcements for updates from your teachers and school office.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = colors.onSurfaceVariant,
                                )
                                Button(onClick = onOpenAnnouncements) { Text("View announcements") }
                            }
                        }
                    }
                }
                state.teacherThreads.isEmpty() -> {
                    item(key = "messages-empty") {
                        WorkspacePanel(Modifier.fillMaxWidth()) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(24.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                            ) {
                                Icon(Icons.Outlined.ChatBubbleOutline, contentDescription = null, tint = colors.primary, modifier = Modifier.size(28.dp))
                                Text(
                                    text = "No conversations yet",
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.Bold,
                                )
                                Text(
                                    text = if (state.teacherOptions.isNotEmpty()) {
                                        "Start a message with ${student.fullName}'s class teacher whenever you have a question."
                                    } else {
                                        "No active class teacher is assigned for direct messaging yet."
                                    },
                                    style = MaterialTheme.typography.bodySmall,
                                    color = colors.onSurfaceVariant,
                                )
                            }
                        }
                    }
                }
                else -> {
                    items(state.teacherThreads, key = { it.id }) { thread ->
                        val lastMessage = thread.messages.lastOrNull()
                        WorkspacePanel(
                            onClick = { activeThreadId = thread.id },
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(18.dp),
                            border = BorderStroke(
                                width = if (thread.unread) 1.25.dp else 0.75.dp,
                                color = if (thread.unread) colors.primary.copy(alpha = 0.45f) else colors.outlineVariant,
                            ),
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(14.dp),
                                verticalAlignment = Alignment.Top,
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                            ) {
                                StudentAvatar(
                                    name = thread.teacherName,
                                    imageUrl = null,
                                    size = 42.dp,
                                    backgroundColor = colors.primaryContainer,
                                    contentColor = colors.primary,
                                )
                                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    ) {
                                        Text(
                                            text = thread.subject,
                                            modifier = Modifier.weight(1f),
                                            style = MaterialTheme.typography.titleSmall,
                                            fontWeight = if (thread.unread) FontWeight.ExtraBold else FontWeight.Bold,
                                            color = colors.onSurface,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                        if (thread.unread) {
                                            Box(
                                                Modifier
                                                    .size(8.dp)
                                                    .clip(CircleShape)
                                                    .background(colors.primary),
                                            )
                                        }
                                    }
                                    Text(
                                        text = "${thread.teacherName} · ${thread.studentName}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = colors.onSurfaceVariant,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    if (lastMessage != null) {
                                        Text(
                                            text = lastMessage.body,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = colors.onSurfaceVariant,
                                            maxLines = 2,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Text(
                                            text = formatMessageTime(thread.lastMessageAt),
                                            style = MaterialTheme.typography.labelSmall,
                                            color = colors.onSurfaceVariant,
                                        )
                                        WorkspaceStatusBadge(
                                            label = if (thread.status == "CLOSED") "Closed" else "Open",
                                            tone = if (thread.status == "CLOSED") semantics.neutral else semantics.success,
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showComposer && state.teacherOptions.isNotEmpty()) {
        NewTeacherMessageSheet(
            options = state.teacherOptions,
            saving = state.teacherMessagesSaving,
            onSend = { studentId, teacherUserId, subject, body ->
                onCreateThread(studentId, teacherUserId, subject, body)
                showComposer = false
            },
            onDismiss = { showComposer = false },
        )
    }
}

@Composable
private fun ThreadDetailView(
    thread: FamilyTeacherThread,
    saving: Boolean,
    error: String?,
    onReply: (String) -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = MaterialTheme.colorScheme
    val semantics = MaterialTheme.semanticColors
    var draft by rememberSaveable(thread.id) { mutableStateOf("") }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(colors.background),
    ) {
        Surface(color = colors.surface, shadowElevation = 0.dp) {
            Column {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back to messages")
                    }
                    Column(Modifier.weight(1f)) {
                        Text(
                            text = thread.subject,
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Text(
                            text = thread.teacherName,
                            style = MaterialTheme.typography.bodySmall,
                            color = colors.onSurfaceVariant,
                        )
                    }
                    WorkspaceStatusBadge(
                        label = if (thread.status == "CLOSED") "Closed" else "Open",
                        tone = if (thread.status == "CLOSED") semantics.neutral else semantics.success,
                    )
                }
                HorizontalDivider(thickness = 0.5.dp, color = colors.outlineVariant)
            }
        }

        LazyColumn(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            items(thread.messages, key = { it.id }) { message ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = if (message.isMine) Arrangement.End else Arrangement.Start,
                ) {
                    Surface(
                        modifier = Modifier.widthIn(max = 290.dp),
                        shape = RoundedCornerShape(
                            topStart = 16.dp,
                            topEnd = 16.dp,
                            bottomStart = if (message.isMine) 16.dp else 4.dp,
                            bottomEnd = if (message.isMine) 4.dp else 16.dp,
                        ),
                        color = if (message.isMine) colors.primary else colors.surface,
                        border = if (message.isMine) null else BorderStroke(0.75.dp, colors.outlineVariant),
                    ) {
                        Column(
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                            verticalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            Text(
                                text = if (message.isMine) "You" else message.senderName,
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                color = if (message.isMine) colors.onPrimary.copy(alpha = 0.85f) else colors.primary,
                            )
                            Text(
                                text = message.body,
                                style = MaterialTheme.typography.bodyMedium,
                                color = if (message.isMine) colors.onPrimary else colors.onSurface,
                            )
                            Text(
                                text = formatMessageTime(message.createdAt),
                                style = MaterialTheme.typography.labelSmall,
                                color = if (message.isMine) colors.onPrimary.copy(alpha = 0.72f) else colors.onSurfaceVariant,
                            )
                        }
                    }
                }
            }
            if (error != null) {
                item {
                    Text(
                        text = error,
                        style = MaterialTheme.typography.bodySmall,
                        color = semantics.danger.accent,
                    )
                }
            }
        }

        if (thread.status == "OPEN") {
            Surface(color = colors.surface, shadowElevation = 4.dp) {
                Column(Modifier.navigationBarsPadding()) {
                    HorizontalDivider(thickness = 0.5.dp, color = colors.outlineVariant)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        OutlinedTextField(
                            value = draft,
                            onValueChange = { draft = it.take(4000) },
                            modifier = Modifier.weight(1f),
                            placeholder = { Text("Write a reply…") },
                            maxLines = 4,
                            shape = RoundedCornerShape(16.dp),
                            enabled = !saving,
                        )
                        Surface(
                            onClick = {
                                val text = draft.trim()
                                if (text.isNotEmpty() && !saving) {
                                    onReply(text)
                                    draft = ""
                                }
                            },
                            enabled = draft.isNotBlank() && !saving,
                            shape = CircleShape,
                            color = if (draft.isNotBlank()) colors.primary else colors.surfaceContainerHigh,
                            modifier = Modifier.size(48.dp),
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                if (saving) {
                                    CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp, color = colors.onPrimary)
                                } else {
                                    Icon(
                                        Icons.AutoMirrored.Filled.Send,
                                        contentDescription = "Send reply",
                                        tint = if (draft.isNotBlank()) colors.onPrimary else colors.onSurfaceVariant,
                                        modifier = Modifier.size(20.dp),
                                    )
                                }
                            }
                        }
                    }
                }
            }
        } else {
            Surface(color = colors.surfaceContainerLow, modifier = Modifier.fillMaxWidth()) {
                Text(
                    text = "This conversation has been closed by the school.",
                    modifier = Modifier.padding(14.dp),
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.onSurfaceVariant,
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun NewTeacherMessageSheet(
    options: List<FamilyTeacherOption>,
    saving: Boolean,
    onSend: (studentId: String, teacherUserId: String, subject: String, body: String) -> Unit,
    onDismiss: () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var selectedKey by rememberSaveable { mutableStateOf("${options.first().studentId}:${options.first().teacherUserId}") }
    var subject by rememberSaveable { mutableStateOf("") }
    var body by rememberSaveable { mutableStateOf("") }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
        containerColor = colors.surface,
        contentColor = colors.onSurface,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 20.dp)
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text("New message", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                Surface(
                    onClick = onDismiss,
                    shape = CircleShape,
                    color = colors.surfaceContainerHigh,
                    modifier = Modifier.size(34.dp),
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(Lucide.X, contentDescription = "Close", modifier = Modifier.size(16.dp))
                    }
                }
            }
            WorkspaceOptionPicker(
                label = "Class teacher",
                value = selectedKey,
                options = options.map { "${it.studentId}:${it.teacherUserId}" to "${it.teacherName} (${it.studentName})" },
                onSelect = { selectedKey = it },
            )
            OutlinedTextField(
                value = subject,
                onValueChange = { subject = it.take(180) },
                label = { Text("Subject") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp),
            )
            OutlinedTextField(
                value = body,
                onValueChange = { body = it.take(4000) },
                label = { Text("Message") },
                minLines = 3,
                maxLines = 6,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp),
            )
            Button(
                onClick = {
                    val chosen = options.firstOrNull { "${it.studentId}:${it.teacherUserId}" == selectedKey } ?: return@Button
                    onSend(chosen.studentId, chosen.teacherUserId, subject.trim(), body.trim())
                },
                enabled = !saving && subject.trim().length >= 3 && body.isNotBlank(),
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 48.dp),
                shape = RoundedCornerShape(14.dp),
            ) {
                if (saving) {
                    CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp, color = colors.onPrimary)
                    Spacer(Modifier.width(8.dp))
                }
                Text("Send message", fontWeight = FontWeight.Bold)
            }
        }
    }
}

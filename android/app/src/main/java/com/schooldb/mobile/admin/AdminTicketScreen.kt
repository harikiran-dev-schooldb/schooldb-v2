package com.schooldb.mobile.admin
import com.schooldb.mobile.ui.SchoolDbPremiumDialog

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.draw.clip
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.TextButton
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import com.schooldb.mobile.network.ApiException
import com.schooldb.mobile.network.AuthenticatedApiClient
import com.composables.icons.lucide.ArrowLeft
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.RefreshCw
import java.io.IOException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

internal data class TicketNote(val id: String, val author: String, val body: String)
internal data class AdminTicket(
    val number: String,
    val subject: String,
    val description: String,
    val status: String,
    val priority: String,
    val parentName: String,
    val parentPhone: String,
    val student: String,
    val notes: List<TicketNote>,
)
internal data class AdminTicketState(
    val ticket: AdminTicket? = null,
    val loading: Boolean = true,
    val saving: Boolean = false,
    val error: String? = null,
)

internal class AdminTicketViewModel : ViewModel() {
    private val api = AuthenticatedApiClient()
    private val mutableState = MutableStateFlow(AdminTicketState())
    val state = mutableState.asStateFlow()

    fun load(id: String) {
        mutableState.update { current -> current.copy(loading = true, error = null) }
        viewModelScope.launch(Dispatchers.IO) {
            try {
                val data = withContext(Dispatchers.IO) { api.get("api/v1/support/tickets/$id") }
                val messages = data.getJSONArray("messages")
                val ticket = AdminTicket(
                    number = data.getString("ticketNo"),
                    subject = data.getString("subject"),
                    description = data.getString("description"),
                    status = data.getString("status"),
                    priority = data.getString("priority"),
                    parentName = data.optString("parentName").takeUnless { it == "null" }.orEmpty(),
                    parentPhone = data.optString("parentPhone").takeUnless { it == "null" }.orEmpty(),
                    student = data.optJSONObject("student")?.optString("fullName").orEmpty(),
                    notes = (0 until messages.length()).map { index ->
                        val message = messages.getJSONObject(index)
                        val author = message.optJSONObject("author")
                        TicketNote(
                            id = message.getString("id"),
                            author = listOf(author?.optString("firstName"), author?.optString("lastName"))
                                .filterNotNull().filter(String::isNotBlank).joinToString(" ").ifBlank { "Staff" },
                            body = message.getString("body"),
                        )
                    },
                )
                mutableState.value = AdminTicketState(ticket = ticket, loading = false)
            } catch (cancel: CancellationException) {
                throw cancel
            } catch (error: Exception) {
                mutableState.update { current -> current.copy(loading = false, error = message(error)) }
            }
        }
    }

    fun updateStatus(id: String, status: String) {
        if (mutableState.value.saving) return
        mutableState.update { current -> current.copy(saving = true, error = null) }
        viewModelScope.launch {
            try {
                withContext(Dispatchers.IO) {
                    api.patch("api/v1/support/tickets/$id", JSONObject().put("status", status))
                }
                mutableState.update { current -> current.copy(saving = false) }
                load(id)
            } catch (cancel: CancellationException) {
                throw cancel
            } catch (error: Exception) {
                mutableState.update { current -> current.copy(saving = false, error = message(error)) }
            }
        }
    }

    fun addNote(id: String, body: String, onSaved: () -> Unit) {
        if (mutableState.value.saving || body.isBlank()) return
        mutableState.update { current -> current.copy(saving = true, error = null) }
        viewModelScope.launch {
            try {
                withContext(Dispatchers.IO) {
                    api.post("api/v1/support/tickets/$id/messages", JSONObject().put("body", body.trim()))
                }
                mutableState.update { current -> current.copy(saving = false) }
                onSaved()
                load(id)
            } catch (cancel: CancellationException) {
                throw cancel
            } catch (error: Exception) {
                mutableState.update { current -> current.copy(saving = false, error = message(error)) }
            }
        }
    }

    private fun message(error: Exception) = when (error) {
        is ApiException -> error.message
        is IOException -> "Could not reach SchoolDB. Check your connection."
        else -> "Could not update this ticket."
    }
}

@Composable
fun AdminTicketScreen(id: String, canManage: Boolean, onBack: () -> Unit) {
    val viewModel: AdminTicketViewModel = viewModel(key = "admin-ticket-$id")
    val state by viewModel.state.collectAsStateWithLifecycle()
    var note by rememberSaveable(id) { mutableStateOf("") }
    var pendingStatus by rememberSaveable(id) { mutableStateOf<String?>(null) }
    val haptic = LocalHapticFeedback.current
    pendingStatus?.let { next ->
        com.schooldb.mobile.ui.SchoolDbConfirmDialog(
            eyebrow = "Support ticket",
            title = "Change ticket status?",
            description = "Move this ticket to " + next.replace('_', ' ').lowercase().replaceFirstChar(Char::uppercase) + "?",
            confirmLabel = "Confirm",
            icon = Lucide.RefreshCw,
            tone = com.schooldb.mobile.ui.SchoolDbDialogTone.PRIMARY,
            onConfirm = { pendingStatus = null; viewModel.updateStatus(id, next) },
            onDismiss = { pendingStatus = null },
        )
    }
    val requestBack = rememberFormBackAction(note.isNotBlank(), state.saving, onBack)
    LaunchedEffect(id) { viewModel.load(id) }

    Scaffold(containerColor = MaterialTheme.colorScheme.background, topBar = {
        AdminPremiumPageHeader(
            title = "Support ticket",
            subtitle = state.ticket?.number ?: "Loading ticket",
            eyebrow = "SUPPORT DESK",
            onBack = requestBack,
        )
    }) { padding ->
        val ticket = state.ticket
        if (ticket == null && state.loading) {
            AdminTicketSkeleton(Modifier.padding(padding))
        } else if (ticket == null) {
            Column(Modifier.fillMaxSize().padding(padding).padding(24.dp),
                verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
                Text(state.error ?: "Ticket unavailable", color = MaterialTheme.colorScheme.error)
                Spacer(Modifier.height(12.dp))
                Button(onClick = { viewModel.load(id) }) { Text("Try again") }
            }
        } else {
            LazyColumn(Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(18.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)) {
                item {
                    val highPriority = ticket.priority in setOf("URGENT", "HIGH")
                    val colors = MaterialTheme.colorScheme
                    val accent = if (highPriority) colors.error else colors.primary
                    Surface(
                        Modifier.fillMaxWidth(),
                        shape = MaterialTheme.shapes.large,
                        color = colors.surface,
                        shadowElevation = 0.dp,
                        border = BorderStroke(1.dp, accent.copy(alpha = 0.25f)),
                    ) {
                        Column(
                            Modifier
                                .fillMaxWidth()
                                .background(
                                    Brush.verticalGradient(
                                        listOf(accent.copy(alpha = 0.06f), Color.Transparent),
                                    ),
                                ),
                        ) {
                            Box(
                                Modifier
                                    .fillMaxWidth()
                                    .height(3.dp)
                                    .background(
                                        Brush.horizontalGradient(
                                            listOf(accent.copy(alpha = 0.85f), accent.copy(alpha = 0.28f)),
                                        ),
                                    ),
                            )
                            Column(Modifier.fillMaxWidth().padding(18.dp)) {
                                Text(
                                    ticket.number,
                                    style = MaterialTheme.typography.labelMedium,
                                    color = accent,
                                    fontWeight = FontWeight.ExtraBold,
                                )
                                Spacer(Modifier.height(2.dp))
                                Text(
                                    ticket.subject,
                                    color = colors.onSurface,
                                    style = MaterialTheme.typography.headlineSmall,
                                    fontWeight = FontWeight.Bold,
                                )
                                Spacer(Modifier.height(10.dp))
                                AdminBadge(
                                    label = "${ticket.status.replace('_', ' ')} · ${ticket.priority}",
                                    isError = highPriority,
                                )
                            }
                        }
                    }
                }
                item { TicketTextCard("Description", ticket.description) }
                if (ticket.student.isNotBlank()) item { TicketTextCard("Student", ticket.student) }
                if (ticket.parentName.isNotBlank() || ticket.parentPhone.isNotBlank()) item {
                    TicketTextCard("Parent contact", listOf(ticket.parentName, ticket.parentPhone)
                        .filter(String::isNotBlank).joinToString(" · "))
                }
                if (canManage) item {
                    Text("Update status", style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(8.dp))
                    Row(modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        allowedTicketStatuses(ticket.status).forEach { status ->
                            FilterChip(selected = ticket.status == status,
                                onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    pendingStatus = status
                                },
                                enabled = !state.saving,
                                colors = FilterChipDefaults.filterChipColors(
                                    containerColor = MaterialTheme.colorScheme.surface,
                                    selectedContainerColor = MaterialTheme.colorScheme.primaryContainer,
                                    selectedLabelColor = MaterialTheme.colorScheme.primary,
                                ),
                                border = FilterChipDefaults.filterChipBorder(
                                    enabled = !state.saving,
                                    selected = ticket.status == status,
                                    borderColor = AdminWebBorder,
                                    selectedBorderColor = MaterialTheme.colorScheme.primary.copy(alpha = 0.4f),
                                ),
                                label = { Text(status.replace('_', ' ')) })
                        }
                    }
                }
                item { Text("Replies", color = MaterialTheme.colorScheme.onSurface, style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold) }
                items(ticket.notes, key = { it.id }) { message ->
                    TicketTextCard(message.author, message.body)
                }
                if (ticket.status != "CLOSED") item {
                    OutlinedTextField(value = note, onValueChange = { note = it.take(5000) },
                        label = { Text("Add reply") }, modifier = Modifier.fillMaxWidth(),
                        minLines = 3, maxLines = 6, shape = RoundedCornerShape(16.dp))
                    Spacer(Modifier.height(8.dp))
                    Button(onClick = {
                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        viewModel.addNote(id, note) { note = "" }
                    },
                        modifier = Modifier.fillMaxWidth().height(50.dp),
                        shape = RoundedCornerShape(16.dp),
                        enabled = note.isNotBlank() && !state.saving,
                    ) {
                        if (state.saving) {
                            CircularProgressIndicator(
                                Modifier.size(18.dp),
                                strokeWidth = 2.dp,
                                color = MaterialTheme.colorScheme.onPrimary,
                            )
                        } else {
                            Text("Send reply")
                        }
                    }
                }
                if (state.loading) item { AdminListSkeletonCard(rows = 3) }
                state.error?.let { message -> item { Text(message, color = MaterialTheme.colorScheme.error) } }
            }
        }
    }
}

@Composable
private fun AdminTicketSkeleton(modifier: Modifier = Modifier) {
    val transition = rememberInfiniteTransition(label = "ticket-skeleton")
    val pulse by transition.animateFloat(
        initialValue = 0.42f,
        targetValue = 0.82f,
        animationSpec = infiniteRepeatable(tween(850), repeatMode = RepeatMode.Reverse),
        label = "ticket-skeleton-pulse",
    )
    val fill = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = pulse)
    LazyColumn(modifier.fillMaxSize(), contentPadding = PaddingValues(18.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)) {
        item { Box(Modifier.fillMaxWidth().height(136.dp).clip(RoundedCornerShape(20.dp)).background(fill)) }
        items(3) {
            Box(Modifier.fillMaxWidth().height(92.dp).clip(RoundedCornerShape(16.dp)).background(fill))
        }
        item { Box(Modifier.fillMaxWidth(0.42f).height(22.dp).clip(RoundedCornerShape(11.dp)).background(fill)) }
    }
}

@Composable
private fun TicketTextCard(title: String, body: String) {
    AdminCard(Modifier.fillMaxWidth()) {
        Column(Modifier.fillMaxWidth().padding(17.dp)) {
            Text(title, style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(5.dp))
            Text(body, style = MaterialTheme.typography.bodyMedium)
        }
    }
}

internal fun allowedTicketStatuses(current:String):List<String> = when(current){
 "OPEN" -> listOf("ASSIGNED","IN_PROGRESS","RESOLVED","CLOSED")
 "ASSIGNED" -> listOf("OPEN","IN_PROGRESS","WAITING","RESOLVED","CLOSED")
 "IN_PROGRESS" -> listOf("ASSIGNED","WAITING","RESOLVED","CLOSED")
 "REOPENED","WAITING" -> listOf("ASSIGNED","IN_PROGRESS","WAITING","RESOLVED","CLOSED").filter{it!=current}
 "RESOLVED" -> listOf("REOPENED","CLOSED")
 "CLOSED" -> listOf("REOPENED")
 else -> emptyList()
}

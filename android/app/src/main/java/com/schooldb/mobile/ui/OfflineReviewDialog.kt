package com.schooldb.mobile.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.schooldb.mobile.network.PendingActionQueue
import java.text.DateFormat
import java.util.Date
import kotlinx.coroutines.delay

@Composable
internal fun OfflineReviewDialog(onDismiss: () -> Unit) {
    var selected by remember { mutableStateOf<PendingActionQueue.ReviewItem?>(null) }
    var notice by remember { mutableStateOf("") }
    val snapshot by produceState(initialValue = PendingActionQueue.reviewSnapshot()) {
        while (true) {
            value = PendingActionQueue.reviewSnapshot()
            delay(1_000)
        }
    }
    val item = selected
    AlertDialog(
        onDismissRequest = { if (item != null) selected = null else onDismiss() },
        title = { Text(if (item != null) "Remove local rejected change?" else "Offline change review") },
        text = {
            if (item != null) {
                Text("Verify the current server record first. Removing this local copy will not undo a server change. If the change is still needed, enter it again in the appropriate screen after checking the record.")
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Rejected changes are not automatically sent again. Check the live record or contact school support before resolving each item.")
                    Text("Only changes from your current account and school are shown. Contents are not displayed here.")
                    if (notice.isNotBlank()) Text(notice, color = MaterialTheme.colorScheme.primary)
                    if (snapshot.isEmpty()) Text("No rejected changes for this workspace.")
                    LazyColumn(Modifier.heightIn(max = 280.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(snapshot, key = { it.id }) { entry ->
                            Column(Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
                                Text(entry.operation, style = MaterialTheme.typography.titleSmall)
                                Text(DateFormat.getDateTimeInstance().format(Date(entry.createdAt)), style = MaterialTheme.typography.bodySmall)
                                Text(entry.reason + " · Ref " + entry.id.take(8), style = MaterialTheme.typography.bodySmall)
                                Row { TextButton(onClick = { selected = entry }) { Text("Resolve after checking") } }
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = {
                if (item == null) onDismiss() else {
                    notice = if (PendingActionQueue.discardReviewed(item)) "Local copy removed." else "Change no longer available in this workspace."
                    selected = null
                }
            }) { Text(if (item != null) "Remove local copy" else "Close") }
        },
        dismissButton = { if (item != null) TextButton(onClick = { selected = null }) { Text("Keep change") } },
    )
}

package com.schooldb.mobile.ui

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CloudOff
import androidx.compose.material.icons.outlined.CloudSync
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.TextButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.produceState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.delay
import com.schooldb.mobile.network.PendingActionQueue

@Composable
fun rememberIsOnline(): State<Boolean> {
    val context = LocalContext.current
    return produceState(initialValue = context.hasValidatedNetwork(), context) {
        val manager = context.getSystemService(ConnectivityManager::class.java)
        callbackFlow {
            val callback = object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) { trySend(context.hasValidatedNetwork()) }
                override fun onLost(network: Network) { trySend(context.hasValidatedNetwork()) }
                override fun onCapabilitiesChanged(network: Network, capabilities: NetworkCapabilities) {
                    trySend(capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED))
                }
            }
            manager.registerNetworkCallback(NetworkRequest.Builder().build(), callback)
            awaitClose { manager.unregisterNetworkCallback(callback) }
        }.collect { value = it }
    }
}

@Composable
fun OfflineDataBanner(modifier: Modifier = Modifier) {
    Row(
        modifier.fillMaxWidth()
            .background(MaterialTheme.colorScheme.tertiaryContainer)
            .padding(horizontal = 18.dp, vertical = 7.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            Icons.Outlined.CloudOff,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.onTertiaryContainer,
        )
        Text(
            "Offline · showing saved information",
            Modifier.padding(start = 8.dp),
            color = MaterialTheme.colorScheme.onTertiaryContainer,
            fontWeight = FontWeight.SemiBold,
            fontSize = 12.sp,
        )
    }
}

@Composable
fun PendingSyncBanner(modifier: Modifier = Modifier) {
    val items by produceState(initialValue = PendingActionQueue.syncItems()) {
        while (true) {
            value = PendingActionQueue.syncItems()
            delay(2_000)
        }
    }
    val pending = items.count { !it.failed }
    val failed = items.count { it.failed }
    var showSync by remember { mutableStateOf(false) }
    var discard by remember { mutableStateOf<String?>(null) }
    if (items.isEmpty() && !showSync) return
    Row(
        modifier.fillMaxWidth().background(MaterialTheme.colorScheme.secondaryContainer).padding(horizontal = 18.dp, vertical = 7.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(Icons.Outlined.CloudSync, contentDescription = null, tint = MaterialTheme.colorScheme.onSecondaryContainer)
        Text("$pending pending · $failed failed", Modifier.padding(start = 8.dp).weight(1f),
            color = MaterialTheme.colorScheme.onSecondaryContainer, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
        TextButton(onClick = { showSync = true }) { Text("Sync centre") }
    }
    if (showSync) AlertDialog(
        onDismissRequest = { showSync = false },
        title = { Text("Sync centre") },
        text = {
            Column(Modifier.heightIn(max = 340.dp).verticalScroll(rememberScrollState())) {
                Text("Only changes belonging to your current school and account are shown. Rejected changes require review before retry.")
                items.forEach { item ->
                    Text(item.operation + if (item.failed) " · Needs review" else " · Waiting to sync", fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 12.dp))
                    if (item.failed) Row {
                        TextButton(onClick = { PendingActionQueue.retryFailed(item.id) }) { Text("Retry") }
                        TextButton(onClick = { discard = item.id }) { Text("Discard") }
                    }
                }
                if (items.isEmpty()) Text("No changes awaiting sync.")
            }
        },
        confirmButton = { TextButton(onClick = { PendingActionQueue.retryNow(); showSync = false }) { Text("Sync now") } },
        dismissButton = { TextButton(onClick = { showSync = false }) { Text("Close") } },
    )
    discard?.let { id ->
        AlertDialog(onDismissRequest = { discard = null }, title = { Text("Discard rejected change?") },
            text = { Text("This removes the local queued change only. Verify the school record first.") },
            confirmButton = { TextButton(onClick = { PendingActionQueue.discardFailed(id); discard = null }) { Text("Discard") } },
            dismissButton = { TextButton(onClick = { discard = null }) { Text("Keep") } })
    }
}

private fun Context.hasValidatedNetwork(): Boolean {
    val manager = getSystemService(ConnectivityManager::class.java)
    val capabilities = manager.getNetworkCapabilities(manager.activeNetwork) ?: return false
    return capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
        capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
}

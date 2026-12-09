package com.schooldb.mobile.ui

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CloudOff
import androidx.compose.material.icons.outlined.CloudSync
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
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
                    trySend(context.hasValidatedNetwork())
                }
            }
            manager.registerDefaultNetworkCallback(callback)
            trySend(context.hasValidatedNetwork())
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
            "Offline · displayed information may be out of date",
            Modifier.padding(start = 8.dp),
            color = MaterialTheme.colorScheme.onTertiaryContainer,
            fontWeight = FontWeight.SemiBold,
            fontSize = 12.sp,
        )
    }
}

@Composable
fun PendingSyncBanner(modifier: Modifier = Modifier) {
    val pending by produceState(initialValue = PendingActionQueue.pendingCount()) {
        while (true) {
            value = PendingActionQueue.pendingCount()
            delay(2_000)
        }
    }
    val review by produceState(initialValue = PendingActionQueue.reviewCount()) {
        while (true) { value = PendingActionQueue.reviewCount(); delay(2_000) }
    }
    var reviewOpen by remember { mutableStateOf(false) }
    if (reviewOpen) OfflineReviewDialog(onDismiss = { reviewOpen = false })
    if (pending <= 0 && review <= 0) return
    val online by rememberIsOnline()
    Row(
        modifier.fillMaxWidth()
            .background(MaterialTheme.colorScheme.secondaryContainer)
            .padding(horizontal = 18.dp, vertical = 7.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(Icons.Outlined.CloudSync, contentDescription = null, tint = MaterialTheme.colorScheme.onSecondaryContainer)
        Text(
            listOfNotNull(if (pending > 0) "$pending waiting to sync" else null, if (review > 0) "$review need review" else null).joinToString(" · "),
            Modifier.padding(start = 8.dp).weight(1f),
            color = MaterialTheme.colorScheme.onSecondaryContainer,
            fontWeight = FontWeight.SemiBold,
            fontSize = 12.sp,
        )
        if (pending > 0) TextButton(onClick = { PendingActionQueue.retryNow() }, enabled = online) { Text(if (online) "Retry" else "Offline", fontSize = 12.sp) }
        if (review > 0) TextButton(onClick = { reviewOpen = true }) { Text("Review", fontSize = 12.sp) }
    }
}

private fun Context.hasValidatedNetwork(): Boolean {
    val manager = getSystemService(ConnectivityManager::class.java)
    val capabilities = manager.getNetworkCapabilities(manager.activeNetwork) ?: return false
    return capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
        capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
}

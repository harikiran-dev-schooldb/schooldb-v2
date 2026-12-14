package com.schooldb.mobile.ui

import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.os.Handler
import android.os.Looper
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
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.delay
import com.schooldb.mobile.network.PendingActionQueue

internal val LocalHasNetworkPath = compositionLocalOf { true }

@Composable
internal fun ObserveConnectivity(content: @Composable () -> Unit) {
    val context = LocalContext.current.applicationContext
    val manager = remember(context) { context.getSystemService(ConnectivityManager::class.java) }
    val hasNetworkPath by produceState(initialValue = true, manager) {
        if (manager == null) return@produceState
        callbackFlow {
            var observedNetwork: Network? = null
            var receivedCallback = false
            val callback = object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) {
                    receivedCallback = true
                    observedNetwork = network
                }

                override fun onLost(network: Network) {
                    receivedCallback = true
                    if (observedNetwork != network) return
                    observedNetwork = null
                    trySend(false)
                }

                override fun onCapabilitiesChanged(network: Network, capabilities: NetworkCapabilities) {
                    if (observedNetwork == network) {
                        trySend(capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET))
                    }
                }
            }
            val handler = Handler(Looper.getMainLooper())
            try {
                // Serialize registration and the initial snapshot with subsequent callbacks.
                manager.registerDefaultNetworkCallback(callback, handler)
            } catch (_: SecurityException) {
                trySend(true)
                close()
                return@callbackFlow
            }
            val initialSnapshot = Runnable {
                if (!receivedCallback) {
                    val active = manager.activeNetwork
                    val capabilities = active?.let(manager::getNetworkCapabilities)
                    observedNetwork = active
                    if (active == null || capabilities != null) {
                        trySend(capabilities?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) == true)
                    }
                }
            }
            handler.post(initialSnapshot)
            awaitClose {
                handler.removeCallbacks(initialSnapshot)
                manager.unregisterNetworkCallback(callback)
            }
        }.collectLatest { reachable ->
            // Give Wi-Fi/cellular handoffs time to announce their replacement network.
            if (!reachable) delay(400)
            value = reachable
        }
    }
    CompositionLocalProvider(LocalHasNetworkPath provides hasNetworkPath, content = content)
}
@Composable
fun OfflineDataBanner(modifier: Modifier = Modifier) {
    if (LocalHasNetworkPath.current) return
    val colors = MaterialTheme.colorScheme
    Row(
        modifier.fillMaxWidth()
            .background(colors.surfaceContainerHighest)
            .semantics { liveRegion = LiveRegionMode.Polite }
            .padding(horizontal = 16.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            Icons.Outlined.CloudOff,
            contentDescription = null,
            tint = colors.onSurfaceVariant,
        )
        Text(
            "No network connection. Data may be out of date.",
            Modifier.padding(start = 8.dp),
            color = colors.onSurfaceVariant,
            style = MaterialTheme.typography.bodySmall,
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
    val online = LocalHasNetworkPath.current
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

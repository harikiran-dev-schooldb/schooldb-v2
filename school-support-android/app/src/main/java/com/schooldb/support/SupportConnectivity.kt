package com.schooldb.support

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import androidx.compose.runtime.Composable
import androidx.compose.runtime.State
import androidx.compose.runtime.produceState
import androidx.compose.ui.platform.LocalContext
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.callbackFlow

private fun ConnectivityManager.online(): Boolean =
    getNetworkCapabilities(activeNetwork)?.let { capabilities ->
        capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) && capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
    } == true

@Composable
internal fun rememberSupportOnline(): State<Boolean> {
    val context = LocalContext.current
    val manager = context.getSystemService(ConnectivityManager::class.java)
    return produceState(initialValue = manager.online(), manager) {
        callbackFlow {
            val callback = object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) { trySend(manager.online()) }
                override fun onLost(network: Network) { trySend(manager.online()) }
                override fun onCapabilitiesChanged(network: Network, capabilities: NetworkCapabilities) { trySend(manager.online()) }
            }
            manager.registerDefaultNetworkCallback(callback)
            trySend(manager.online())
            awaitClose { manager.unregisterNetworkCallback(callback) }
        }.collect { value = it }
    }
}

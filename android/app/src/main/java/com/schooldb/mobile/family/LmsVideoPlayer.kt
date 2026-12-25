package com.schooldb.mobile.family

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.annotation.OptIn
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Fullscreen
import androidx.compose.material.icons.filled.OpenInNew
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.media3.common.MediaItem
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.PlayerView

private data class BunnyVideoRef(val libraryId: String, val videoId: String)

private fun extractBunnyVideoRef(url: String): BunnyVideoRef? {
    val uri = runCatching { Uri.parse(url.trim()) }.getOrNull() ?: return null
    if (!uri.host.equals("iframe.mediadelivery.net", ignoreCase = true)) return null
    val segs = uri.pathSegments
    if (segs.size < 3) return null
    if (segs[0] != "embed" && segs[0] != "play") return null
    val libraryId = segs[1].takeIf { it.all(Char::isDigit) } ?: return null
    val videoId = segs[2].takeIf { it.isNotBlank() } ?: return null
    return BunnyVideoRef(libraryId, videoId)
}

private fun extractYouTubeId(url: String): String? {
    val uri = runCatching { Uri.parse(url.trim()) }.getOrNull() ?: return null
    val host = uri.host?.lowercase()?.removePrefix("www.") ?: return null
    return when {
        host == "youtu.be" -> uri.pathSegments.firstOrNull()?.takeIf { it.isNotBlank() }
        host == "youtube.com" || host == "m.youtube.com" || host == "youtube-nocookie.com" -> {
            val segs = uri.pathSegments
            when {
                segs.isEmpty() -> null
                segs[0] == "watch" -> uri.getQueryParameter("v")?.takeIf { it.isNotBlank() }
                segs[0] in setOf("embed", "shorts", "live") -> segs.getOrNull(1)?.takeIf { it.isNotBlank() }
                else -> null
            }
        }
        else -> null
    }
}

private fun buildYouTubeEmbedUrl(videoId: String): String = Uri.Builder()
    .scheme("https")
    .authority("www.youtube-nocookie.com")
    .appendPath("embed")
    .appendPath(videoId)
    .appendQueryParameter("rel", "0")
    .appendQueryParameter("modestbranding", "1")
    .appendQueryParameter("playsinline", "1")
    .build()
    .toString()

private fun buildYouTubeWatchUri(videoId: String): Uri = Uri.Builder()
    .scheme("https")
    .authority("www.youtube.com")
    .appendPath("watch")
    .appendQueryParameter("v", videoId)
    .build()

private fun buildBunnyFallbackEmbedUrl(libraryId: String, videoId: String): String = Uri.Builder()
    .scheme("https")
    .authority("iframe.mediadelivery.net")
    .appendPath("embed")
    .appendPath(libraryId)
    .appendPath(videoId)
    .appendQueryParameter("responsive", "true")
    .build()
    .toString()

private fun isNativeVideoUrl(url: String): Boolean {
    val lower = url.trim().lowercase()
    return lower.contains(".m3u8") ||
        lower.contains(".mp4") ||
        lower.contains(".webm") ||
        lower.contains(".mov") ||
        lower.contains(".m4v") ||
        lower.contains("/api/v1/lms/media/videos")
}

@Composable
fun LmsVideoPlayer(
    title: String,
    videoUrl: String?,
    hlsUrl: String?,
    allowExternalVideoLink: Boolean,
    repository: LmsRepository,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val resolvedNativeUrl = remember(hlsUrl, videoUrl) {
        when {
            !hlsUrl.isNullOrBlank() -> repository.resolveMediaUrl(hlsUrl)
            !videoUrl.isNullOrBlank() && isNativeVideoUrl(videoUrl) -> repository.resolveMediaUrl(videoUrl)
            else -> null
        }
    }

    if (resolvedNativeUrl != null) {
        ExoPlayerVideoCard(
            title = title,
            streamUrl = resolvedNativeUrl,
            modifier = modifier,
        )
        return
    }

    val rawUrl = videoUrl?.trim().orEmpty()
    if (rawUrl.isBlank()) return

    val bunnyRef = remember(rawUrl) { extractBunnyVideoRef(rawUrl) }
    val youtubeId = remember(rawUrl) { extractYouTubeId(rawUrl) }

    var resolvedEmbedUrl by remember(rawUrl) {
        mutableStateOf(
            when {
                youtubeId != null -> buildYouTubeEmbedUrl(youtubeId)
                bunnyRef != null -> null
                else -> rawUrl
            },
        )
    }

    LaunchedEffect(bunnyRef) {
        if (bunnyRef != null) {
            resolvedEmbedUrl = runCatching {
                repository.getSignedBunnyEmbedUrl(bunnyRef.libraryId, bunnyRef.videoId)
            }.getOrNull() ?: buildBunnyFallbackEmbedUrl(bunnyRef.libraryId, bunnyRef.videoId)
        }
    }

    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(16f / 9f),
            shape = RoundedCornerShape(14.dp),
            color = Color.Black,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        ) {
            val embed = resolvedEmbedUrl
            if (embed != null) {
                EmbeddedVideoWebView(
                    embedUrl = embed,
                    blockExternalNav = !allowExternalVideoLink,
                    modifier = Modifier.fillMaxSize(),
                )
            } else {
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text("Loading video…", color = Color.White, style = MaterialTheme.typography.bodySmall)
                }
            }
        }
        if (allowExternalVideoLink && youtubeId != null) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                TextButton(
                    onClick = {
                        runCatching {
                            context.startActivity(Intent(Intent.ACTION_VIEW, buildYouTubeWatchUri(youtubeId)))
                        }
                    },
                ) {
                    Icon(Icons.Default.OpenInNew, contentDescription = null, modifier = Modifier.size(15.dp))
                    Text(" Watch on YouTube", style = MaterialTheme.typography.labelMedium)
                }
            }
        }
    }
}

@OptIn(UnstableApi::class)
@Composable
private fun ExoPlayerVideoCard(
    title: String,
    streamUrl: String,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    var isFullScreen by remember(streamUrl) { mutableStateOf(false) }

    val exoPlayer = remember(streamUrl) {
        ExoPlayer.Builder(context).build().apply {
            setMediaItem(MediaItem.fromUri(streamUrl))
            prepare()
            playWhenReady = false
        }
    }

    DisposableEffect(exoPlayer) {
        onDispose {
            exoPlayer.release()
        }
    }

    Box(
        modifier = modifier
            .fillMaxWidth()
            .aspectRatio(16f / 9f)
            .clip(RoundedCornerShape(14.dp))
            .background(Color.Black),
    ) {
        if (!isFullScreen) {
            AndroidView(
                factory = { ctx ->
                    PlayerView(ctx).apply {
                        player = exoPlayer
                        useController = true
                        setShowBuffering(PlayerView.SHOW_BUFFERING_WHEN_PLAYING)
                        layoutParams = ViewGroup.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.MATCH_PARENT,
                        )
                    }
                },
                update = { view ->
                    if (view.player !== exoPlayer) {
                        view.player = exoPlayer
                    }
                },
                modifier = Modifier.fillMaxSize(),
            )
            IconButton(
                onClick = { isFullScreen = true },
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(6.dp),
            ) {
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = Color.Black.copy(alpha = 0.55f),
                ) {
                    Icon(
                        imageVector = Icons.Default.Fullscreen,
                        contentDescription = "Full screen",
                        tint = Color.White,
                        modifier = Modifier.padding(6.dp).size(18.dp),
                    )
                }
            }
        }
    }

    if (isFullScreen) {
        Dialog(
            onDismissRequest = { isFullScreen = false },
            properties = DialogProperties(usePlatformDefaultWidth = false),
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.Black),
            ) {
                AndroidView(
                    factory = { ctx ->
                        PlayerView(ctx).apply {
                            player = exoPlayer
                            useController = true
                            setShowBuffering(PlayerView.SHOW_BUFFERING_WHEN_PLAYING)
                            layoutParams = ViewGroup.LayoutParams(
                                ViewGroup.LayoutParams.MATCH_PARENT,
                                ViewGroup.LayoutParams.MATCH_PARENT,
                            )
                        }
                    },
                    update = { view ->
                        if (view.player !== exoPlayer) {
                            view.player = exoPlayer
                        }
                    },
                    modifier = Modifier.fillMaxSize(),
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .align(Alignment.TopStart)
                        .background(Color.Black.copy(alpha = 0.55f))
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(
                        text = title,
                        color = Color.White,
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1,
                        modifier = Modifier.weight(1f),
                    )
                    IconButton(onClick = { isFullScreen = false }) {
                        Icon(Icons.Default.Close, contentDescription = "Close full screen", tint = Color.White)
                    }
                }
            }
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun EmbeddedVideoWebView(
    embedUrl: String,
    blockExternalNav: Boolean,
    modifier: Modifier = Modifier,
) {
    AndroidView(
        factory = { ctx ->
            WebView(ctx).apply {
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                settings.mediaPlaybackRequiresUserGesture = false
                settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
                webChromeClient = WebChromeClient()
                webViewClient = object : WebViewClient() {
                    override fun shouldOverrideUrlLoading(
                        view: WebView?,
                        request: WebResourceRequest?,
                    ): Boolean {
                        if (!blockExternalNav) return false
                        val host = request?.url?.host?.lowercase().orEmpty()
                        val allowed = host.contains("youtube-nocookie.com") ||
                            host.contains("mediadelivery.net") ||
                            host.contains("player.vimeo.com") ||
                            host.contains("b-cdn.net")
                        return !allowed
                    }
                }
                loadUrl(embedUrl)
            }
        },
        update = { webView ->
            if (webView.url != embedUrl) {
                webView.loadUrl(embedUrl)
            }
        },
        modifier = modifier,
    )
}

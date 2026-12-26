package com.schooldb.mobile.family

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import android.content.pm.ActivityInfo
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.compose.BackHandler
import androidx.annotation.Keep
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
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Fullscreen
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
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.datasource.HttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.ui.PlayerView
import com.schooldb.mobile.BuildConfig
import com.schooldb.mobile.network.AuthenticatedApiClient

private data class BunnyVideoRef(val libraryId: String, val videoId: String)

private tailrec fun Context.findActivity(): Activity? = when (this) {
    is Activity -> this
    is ContextWrapper -> baseContext.findActivity()
    else -> null
}

private fun setLandscapeImmersive(activity: Activity?, enabled: Boolean) {
    val act = activity ?: return
    runCatching {
        act.requestedOrientation = if (enabled) {
            ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        } else {
            ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        }
        val controller = WindowCompat.getInsetsController(act.window, act.window.decorView)
        if (enabled) {
            controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            controller.hide(WindowInsetsCompat.Type.systemBars())
        } else {
            controller.show(WindowInsetsCompat.Type.systemBars())
        }
    }
}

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

private fun embedRefererOrigin(): String = Uri.Builder()
    .scheme("https")
    .authority("www.schooldb.co.in")
    .build()
    .toString()

private fun youtubeIframeApiUrl(): String = Uri.Builder()
    .scheme("https")
    .authority("www.youtube.com")
    .appendPath("iframe_api")
    .build()
    .toString()

private fun youtubeNoCookieHost(): String = Uri.Builder()
    .scheme("https")
    .authority("www.youtube-nocookie.com")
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
    val rawUrl = videoUrl?.trim().orEmpty()
    val bunnyRef = remember(rawUrl) { extractBunnyVideoRef(rawUrl) }
    val resolvedNativeUrl = remember(hlsUrl, videoUrl, bunnyRef) {
        when {
            bunnyRef != null -> null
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

    if (rawUrl.isBlank()) return

    val youtubeId = remember(rawUrl) { extractYouTubeId(rawUrl) }
    if (youtubeId != null) {
        Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            CustomYouTubePlayerCard(
                title = title,
                videoId = youtubeId,
                modifier = Modifier.fillMaxWidth(),
            )
            if (allowExternalVideoLink) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                    TextButton(
                        onClick = {
                            runCatching {
                                context.startActivity(Intent(Intent.ACTION_VIEW, buildYouTubeWatchUri(youtubeId)))
                            }
                        },
                    ) {
                        Icon(Icons.AutoMirrored.Filled.OpenInNew, contentDescription = null, modifier = Modifier.size(15.dp))
                        Text(" Watch on YouTube", style = MaterialTheme.typography.labelMedium)
                    }
                }
            }
        }
        return
    }

    var resolvedEmbedUrl by remember(rawUrl) {
        mutableStateOf(if (bunnyRef != null) null else rawUrl)
    }

    LaunchedEffect(bunnyRef) {
        if (bunnyRef != null) {
            resolvedEmbedUrl = runCatching {
                repository.getSignedBunnyEmbedUrl(bunnyRef.libraryId, bunnyRef.videoId)
            }.getOrNull() ?: buildBunnyFallbackEmbedUrl(bunnyRef.libraryId, bunnyRef.videoId)
        }
    }

    Surface(
        modifier = modifier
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
}

private fun escapeHtml(text: String): String = text
    .replace("&", "&amp;")
    .replace("<", "&lt;")
    .replace(">", "&gt;")
    .replace("\"", "&quot;")
    .replace("'", "&#39;")

private fun buildCustomYouTubePlayerHtml(videoId: String, title: String): String {
    val safeId = videoId.replace(Regex("[^a-zA-Z0-9_-]"), "")
    val safeTitle = escapeHtml(title)
    val apiSrc = youtubeIframeApiUrl()
    val hostUrl = youtubeNoCookieHost()
    val originUrl = embedRefererOrigin()
    return """
        <!DOCTYPE html>
        <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
          <style>
            * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; user-select: none; }
            html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #000; overflow: hidden; font-family: -apple-system, BlinkMacSystemFont, Roboto, sans-serif; }
            #wrap { position: fixed; inset: 0; width: 100%; height: 100%; background: #000; overflow: hidden; }
            /* Keep full uncropped 16:9 video frame so top/bottom lesson text is never sliced off */
            #player, #player iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; pointer-events: none; }
            #poster { position: absolute; inset: 0; z-index: 6; background: radial-gradient(circle at center, #182032 0%, #0b0d12 75%); display: flex; flex-direction: column; align-items: center; justify-content: flex-start; padding: 14px 16px; transition: opacity 0.25s ease; }
            #posterTitle { font-size: 13px; font-weight: 600; color: rgba(255,255,255,0.92); text-align: center; max-width: 90%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            #poster.hidden { opacity: 0; pointer-events: none; }
            /* Mask YouTube's paused top title overlay without cropping the playing video */
            #pauseTopMask { position: absolute; left: 0; right: 0; top: 0; height: 60px; z-index: 8; background: linear-gradient(to bottom, #0b0d12 70%, transparent); opacity: 0; pointer-events: none; transition: opacity 0.2s ease; }
            #pauseTopMask.visible { opacity: 1; }
            #topBar { position: absolute; left: 0; right: 0; top: 0; z-index: 22; padding: 10px 14px; background: linear-gradient(to bottom, rgba(0,0,0,0.88), transparent); color: #fff; display: none; align-items: center; justify-content: space-between; gap: 10px; transition: opacity 0.22s ease; }
            #wrap.fs-mode #topBar { display: flex; }
            #topBar.hidden { opacity: 0; pointer-events: none; }
            #topTitle { font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; }
            #shield { position: absolute; inset: 0; z-index: 10; display: flex; align-items: center; justify-content: center; background: transparent; cursor: pointer; }
            #centerPlay { width: 58px; height: 58px; border-radius: 999px; background: rgba(11, 13, 18, 0.85); border: 1px solid rgba(255,255,255,0.24); color: #fff; display: flex; align-items: center; justify-content: center; transition: opacity 0.2s ease, transform 0.15s ease; }
            #centerPlay.hidden { opacity: 0; pointer-events: none; transform: scale(0.92); }
            /* Solid opaque bottom bar so no underlying iframe chrome can ever bleed behind the time or buttons */
            #controls { position: absolute; left: 0; right: 0; bottom: 0; z-index: 20; padding: 8px 12px 10px; background: #0b0d12; border-top: 1px solid rgba(255,255,255,0.08); color: #fff; display: flex; flex-direction: column; gap: 6px; transition: opacity 0.22s ease, transform 0.22s ease; }
            #controls.hidden { opacity: 0; pointer-events: none; transform: translateY(8px); }
            #seek { width: 100%; height: 4px; accent-color: #3b82f6; cursor: pointer; margin: 0; }
            .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
            .grp { display: flex; align-items: center; gap: 6px; }
            .btn { background: rgba(255,255,255,0.12); color: #fff; border: 0; border-radius: 6px; padding: 5px 8px; font-size: 12px; font-weight: 600; display: inline-flex; align-items: center; justify-content: center; min-width: 30px; height: 28px; }
            .btn:active { background: rgba(255,255,255,0.26); }
            .time { font-size: 11px; font-variant-numeric: tabular-nums; color: rgba(255,255,255,0.92); margin-left: 2px; }
            svg { width: 15px; height: 15px; fill: currentColor; }
          </style>
        </head>
        <body>
          <div id="wrap">
            <div id="player"></div>
            <div id="poster"><div id="posterTitle">$safeTitle</div></div>
            <div id="pauseTopMask"></div>
            <div id="topBar">
              <div id="topTitle">$safeTitle</div>
              <button id="closeFsBtn" class="btn" type="button" aria-label="Exit full screen">
                <svg viewBox="0 0 24 24"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
              </button>
            </div>
            <div id="shield">
              <div id="centerPlay" aria-label="Play">
                <svg viewBox="0 0 24 24" style="width:24px;height:24px;margin-left:2px;"><path d="M8 5v14l11-7z"/></svg>
              </div>
            </div>
            <div id="controls">
              <input id="seek" type="range" min="0" max="100" step="0.5" value="0" />
              <div class="row">
                <div class="grp">
                  <button id="playBtn" class="btn" type="button" aria-label="Play or pause">
                    <svg id="playIcon" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
                  </button>
                  <button id="backBtn" class="btn" type="button" aria-label="Back 10 seconds">-10s</button>
                  <button id="fwdBtn" class="btn" type="button" aria-label="Forward 10 seconds">+10s</button>
                  <span id="timeText" class="time">0:00 / 0:00</span>
                </div>
                <div class="grp">
                  <button id="speedBtn" class="btn" type="button">1x</button>
                  <button id="fsBtn" class="btn" type="button" aria-label="Full screen">
                    <svg id="fsIcon" viewBox="0 0 24 24"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>
                  </button>
                </div>
              </div>
            </div>
          </div>
          <script>
            var player = null;
            var ready = false;
            var playing = false;
            var hasStarted = false;
            var seeking = false;
            var isFs = false;
            var speeds = [0.75, 1, 1.25, 1.5, 2];
            var speedIdx = 1;
            var hideTimer = null;

            var wrap = document.getElementById('wrap');
            var poster = document.getElementById('poster');
            var pauseTopMask = document.getElementById('pauseTopMask');
            var topBar = document.getElementById('topBar');
            var closeFsBtn = document.getElementById('closeFsBtn');
            var shield = document.getElementById('shield');
            var centerPlay = document.getElementById('centerPlay');
            var controls = document.getElementById('controls');
            var seek = document.getElementById('seek');
            var playBtn = document.getElementById('playBtn');
            var playIcon = document.getElementById('playIcon');
            var backBtn = document.getElementById('backBtn');
            var fwdBtn = document.getElementById('fwdBtn');
            var timeText = document.getElementById('timeText');
            var speedBtn = document.getElementById('speedBtn');
            var fsBtn = document.getElementById('fsBtn');
            var fsIcon = document.getElementById('fsIcon');

            function fmt(sec) {
              if (!isFinite(sec) || sec < 0) return '0:00';
              var t = Math.floor(sec);
              var m = Math.floor(t / 60);
              var s = t % 60;
              return m + ':' + (s < 10 ? '0' + s : s);
            }

            function showControls(autoHide) {
              controls.classList.remove('hidden');
              topBar.classList.remove('hidden');
              if (hideTimer) clearTimeout(hideTimer);
              if (autoHide && playing) {
                hideTimer = setTimeout(function() {
                  controls.classList.add('hidden');
                  topBar.classList.add('hidden');
                }, 3200);
              }
            }

            function syncPlayUi() {
              if (playing) {
                hasStarted = true;
                poster.classList.add('hidden');
                pauseTopMask.classList.remove('visible');
                centerPlay.classList.add('hidden');
                playIcon.innerHTML = '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>';
                showControls(true);
              } else {
                if (!hasStarted) {
                  poster.classList.remove('hidden');
                  pauseTopMask.classList.remove('visible');
                } else {
                  pauseTopMask.classList.add('visible');
                }
                centerPlay.classList.remove('hidden');
                playIcon.innerHTML = '<path d="M8 5v14l11-7z"/>';
                showControls(false);
              }
            }

            window.setFullscreenUi = function(active) {
              isFs = !!active;
              if (isFs) {
                wrap.classList.add('fs-mode');
              } else {
                wrap.classList.remove('fs-mode');
              }
              fsIcon.innerHTML = isFs
                ? '<path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"/>'
                : '<path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/>';
              showControls(true);
            };

            function togglePlay() {
              if (!ready || !player) return;
              if (playing) {
                player.pauseVideo();
              } else {
                player.playVideo();
              }
            }

            shield.addEventListener('click', function() {
              if (controls.classList.contains('hidden')) {
                showControls(true);
              } else {
                togglePlay();
              }
            });

            playBtn.addEventListener('click', function(e) {
              e.stopPropagation();
              togglePlay();
            });

            backBtn.addEventListener('click', function(e) {
              e.stopPropagation();
              if (!ready || !player) return;
              var t = Math.max(0, (player.getCurrentTime() || 0) - 10);
              player.seekTo(t, true);
              showControls(true);
            });

            fwdBtn.addEventListener('click', function(e) {
              e.stopPropagation();
              if (!ready || !player) return;
              var d = player.getDuration() || 0;
              var t = Math.min(d, (player.getCurrentTime() || 0) + 10);
              player.seekTo(t, true);
              showControls(true);
            });

            seek.addEventListener('input', function() {
              seeking = true;
              var d = (ready && player) ? (player.getDuration() || 0) : 0;
              timeText.textContent = fmt(Number(seek.value)) + ' / ' + fmt(d);
            });

            seek.addEventListener('change', function() {
              if (ready && player) {
                player.seekTo(Number(seek.value), true);
              }
              seeking = false;
              showControls(true);
            });

            speedBtn.addEventListener('click', function(e) {
              e.stopPropagation();
              speedIdx = (speedIdx + 1) % speeds.length;
              var rate = speeds[speedIdx];
              speedBtn.textContent = rate + 'x';
              if (ready && player) player.setPlaybackRate(rate);
              showControls(true);
            });

            function requestToggleFullscreen(e) {
              e.stopPropagation();
              if (window.SchoolDbPlayer && window.SchoolDbPlayer.toggleFullscreen) {
                window.SchoolDbPlayer.toggleFullscreen();
              }
              showControls(true);
            }

            fsBtn.addEventListener('click', requestToggleFullscreen);
            closeFsBtn.addEventListener('click', requestToggleFullscreen);

            function onYouTubeIframeAPIReady() {
              player = new YT.Player('player', {
                videoId: '$safeId',
                host: '$hostUrl',
                playerVars: {
                  controls: 0,
                  modestbranding: 1,
                  rel: 0,
                  iv_load_policy: 3,
                  disablekb: 1,
                  fs: 0,
                  playsinline: 1,
                  enablejsapi: 1,
                  origin: '$originUrl'
                },
                events: {
                  onReady: function(ev) {
                    ready = true;
                    var d = ev.target.getDuration() || 0;
                    if (d > 0) seek.max = d;
                    timeText.textContent = '0:00 / ' + fmt(d);
                  },
                  onStateChange: function(ev) {
                    playing = (ev.data === 1);
                    if (ev.data === 0) {
                      hasStarted = false;
                    }
                    syncPlayUi();
                  }
                }
              });
            }

            setInterval(function() {
              if (!ready || !player || seeking) return;
              try {
                var c = player.getCurrentTime() || 0;
                var d = player.getDuration() || 0;
                if (d > 0) {
                  seek.max = d;
                  seek.value = Math.min(c, d);
                }
                timeText.textContent = fmt(c) + ' / ' + fmt(d);
              } catch (err) {}
            }, 500);

            var tag = document.createElement('script');
            tag.src = '$apiSrc';
            document.head.appendChild(tag);
          </script>
        </body>
        </html>
    """.trimIndent()
}

internal object LmsFullscreenOverlay {
    var isActive by mutableStateOf(false)
        private set

    private var activeActivity: Activity? = null
    private var activeVideoId: String? = null
    private var activeWebView: WebView? = null
    private var overlayView: FrameLayout? = null
    private var inlineContainer: FrameLayout? = null

    fun acquireExistingWebView(videoId: String): WebView? =
        if (activeVideoId == videoId) activeWebView else null

    fun register(videoId: String, webView: WebView, inline: FrameLayout?) {
        if (activeVideoId == videoId && activeWebView === webView && inline != null) {
            inlineContainer = inline
        }
    }

    fun toggle(activity: Activity?, videoId: String, webView: WebView, inline: FrameLayout?) {
        if (isActive && activeWebView === webView) {
            exit()
        } else {
            enter(activity, videoId, webView, inline)
        }
    }

    fun enter(activity: Activity?, videoId: String, webView: WebView, inline: FrameLayout?) {
        val act = activity ?: return
        val decor = act.window?.decorView as? FrameLayout ?: return
        if (isActive && activeWebView !== webView) {
            exit()
        }
        activeActivity = act
        activeVideoId = videoId
        activeWebView = webView
        if (inline != null) {
            inlineContainer = inline
        }

        val overlay = overlayView ?: FrameLayout(act).apply {
            setBackgroundColor(android.graphics.Color.BLACK)
            isClickable = true
            isFocusable = true
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            )
        }.also { overlayView = it }

        (webView.parent as? ViewGroup)?.removeView(webView)
        overlay.addView(
            webView,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            ),
        )
        if (overlay.parent !== decor) {
            (overlay.parent as? ViewGroup)?.removeView(overlay)
            decor.addView(overlay)
        }
        overlay.bringToFront()
        isActive = true
        setLandscapeImmersive(act, true)
        webView.evaluateJavascript("window.setFullscreenUi && window.setFullscreenUi(true);", null)
    }

    fun exit() {
        val webView = activeWebView
        val overlay = overlayView
        val act = activeActivity

        if (overlay != null) {
            if (webView != null) {
                overlay.removeView(webView)
            }
            (overlay.parent as? ViewGroup)?.removeView(overlay)
            overlayView = null
        }

        val inline = inlineContainer
        if (webView != null && inline != null && inline.isAttachedToWindow && webView.parent !== inline) {
            (webView.parent as? ViewGroup)?.removeView(webView)
            inline.addView(
                webView,
                FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT,
                ),
            )
        }

        isActive = false
        setLandscapeImmersive(act, false)
        webView?.evaluateJavascript("window.setFullscreenUi && window.setFullscreenUi(false);", null)
    }

    fun releaseIfNotFullscreen(videoId: String, webView: WebView) {
        // Keep WebView alive when LazyColumn recycles the inline card during landscape rotation.
        if (isActive && activeWebView === webView) return
        if (activeVideoId == videoId && activeWebView === webView) {
            activeActivity = null
            activeVideoId = null
            activeWebView = null
            inlineContainer = null
        }
        (webView.parent as? ViewGroup)?.removeView(webView)
        webView.destroy()
    }

    fun clearAll() {
        val webView = activeWebView
        if (isActive) {
            exit()
        }
        activeActivity = null
        activeVideoId = null
        activeWebView = null
        inlineContainer = null
        if (webView != null) {
            (webView.parent as? ViewGroup)?.removeView(webView)
            webView.destroy()
        }
    }
}

@Keep
private class PlayerJsBridge(private val onToggleFullscreen: () -> Unit) {
    @JavascriptInterface
    fun toggleFullscreen() {
        onToggleFullscreen()
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun CustomYouTubePlayerCard(
    title: String,
    videoId: String,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val activity = remember(context) { context.findActivity() }
    val baseUrl = remember { embedRefererOrigin() + "/" }
    val mainHandler = remember { Handler(Looper.getMainLooper()) }
    val inlineContainerRef = remember(videoId) { arrayOfNulls<FrameLayout>(1) }
    val isFullScreen = LmsFullscreenOverlay.isActive

    val webView = remember(videoId) {
        LmsFullscreenOverlay.acquireExistingWebView(videoId) ?: WebView(context).apply {
            setBackgroundColor(android.graphics.Color.BLACK)
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            )
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            addJavascriptInterface(
                PlayerJsBridge {
                    mainHandler.post {
                        LmsFullscreenOverlay.toggle(activity, videoId, this, inlineContainerRef[0])
                    }
                },
                "SchoolDbPlayer",
            )
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest?,
                ): Boolean {
                    val uri = request?.url ?: return true
                    val host = uri.host?.lowercase().orEmpty()
                    val path = uri.path?.lowercase().orEmpty()
                    val isEmbed = (host.contains("youtube.com") || host.contains("youtube-nocookie.com")) && path.startsWith("/embed/")
                    val isOrigin = host.contains("schooldb.co.in")
                    return !(isEmbed || isOrigin)
                }
            }
            loadDataWithBaseURL(baseUrl, buildCustomYouTubePlayerHtml(videoId, title), "text/html", "utf-8", null)
        }
    }

    DisposableEffect(webView) {
        onDispose {
            LmsFullscreenOverlay.releaseIfNotFullscreen(videoId, webView)
        }
    }

    Surface(
        modifier = modifier
            .fillMaxWidth()
            .aspectRatio(16f / 9f),
        shape = RoundedCornerShape(14.dp),
        color = Color.Black,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        AndroidView(
            factory = { ctx ->
                FrameLayout(ctx).apply {
                    inlineContainerRef[0] = this
                    LmsFullscreenOverlay.register(videoId, webView, this)
                    if (!isFullScreen && webView.parent !== this) {
                        (webView.parent as? ViewGroup)?.removeView(webView)
                        addView(
                            webView,
                            FrameLayout.LayoutParams(
                                ViewGroup.LayoutParams.MATCH_PARENT,
                                ViewGroup.LayoutParams.MATCH_PARENT,
                            ),
                        )
                    }
                }
            },
            update = { container ->
                inlineContainerRef[0] = container
                LmsFullscreenOverlay.register(videoId, webView, container)
                if (!isFullScreen && webView.parent !== container) {
                    (webView.parent as? ViewGroup)?.removeView(webView)
                    container.addView(
                        webView,
                        FrameLayout.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.MATCH_PARENT,
                        ),
                    )
                }
            },
            modifier = Modifier.fillMaxSize(),
        )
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
    val activity = remember(context) { context.findActivity() }
    var isFullScreen by remember(streamUrl) { mutableStateOf(false) }
    var retryTick by remember(streamUrl) { mutableStateOf(0) }
    var playbackError by remember(streamUrl, retryTick) { mutableStateOf<String?>(null) }

    val requiresAuth = remember(streamUrl) {
        val base = BuildConfig.API_BASE_URL.trimEnd('/')
        val pathMatches = runCatching {
            Uri.parse(streamUrl).path?.startsWith("/api/v1/lms/media/videos") == true
        }.getOrDefault(false)
        streamUrl.startsWith(base, ignoreCase = true) || pathMatches
    }
    var authHeaders by remember(streamUrl, retryTick) {
        mutableStateOf<Map<String, String>?>(
            if (requiresAuth) null else mapOf("Referer" to embedRefererOrigin()),
        )
    }

    LaunchedEffect(streamUrl, requiresAuth, retryTick) {
        if (requiresAuth) {
            authHeaders = runCatching { AuthenticatedApiClient().authHeaders() }
                .getOrElse {
                    playbackError = "Unable to authenticate video stream. Please retry."
                    mapOf("Referer" to embedRefererOrigin())
                }
        }
    }

    val headers = authHeaders
    val exoPlayer = remember(streamUrl, headers, retryTick) {
        if (headers == null) {
            null
        } else {
            val dataSourceFactory = DefaultHttpDataSource.Factory()
                .setAllowCrossProtocolRedirects(true)
                .apply {
                    if (headers.isNotEmpty()) {
                        setDefaultRequestProperties(headers)
                    }
                }
            ExoPlayer.Builder(context)
                .setMediaSourceFactory(DefaultMediaSourceFactory(dataSourceFactory))
                .build()
                .apply {
                    addListener(
                        object : Player.Listener {
                            override fun onPlayerError(error: PlaybackException) {
                                val httpError = error.cause as? HttpDataSource.InvalidResponseCodeException
                                playbackError = when {
                                    httpError != null -> "Video error (HTTP ${httpError.responseCode})"
                                    else -> "${error.localizedMessage ?: "Unable to play this video."} (${error.errorCodeName})"
                                }
                            }
                        },
                    )
                    setMediaItem(MediaItem.fromUri(streamUrl))
                    prepare()
                    playWhenReady = false
                }
        }
    }

    DisposableEffect(isFullScreen) {
        if (isFullScreen && exoPlayer != null) {
            setLandscapeImmersive(activity, true)
        }
        onDispose {
            if (isFullScreen && exoPlayer != null) {
                setLandscapeImmersive(activity, false)
            }
        }
    }

    DisposableEffect(exoPlayer) {
        onDispose {
            setLandscapeImmersive(activity, false)
            exoPlayer?.release()
        }
    }

    Box(
        modifier = modifier
            .fillMaxWidth()
            .aspectRatio(16f / 9f)
            .clip(RoundedCornerShape(14.dp))
            .background(Color.Black),
    ) {
        if (playbackError != null) {
            Column(
                modifier = Modifier.fillMaxSize().padding(16.dp),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(
                    text = playbackError ?: "Unable to play video.",
                    color = Color.White,
                    style = MaterialTheme.typography.bodySmall,
                )
                TextButton(onClick = { retryTick += 1 }) {
                    Text("Retry", color = Color.White)
                }
            }
        } else if (exoPlayer == null) {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Text("Loading video…", color = Color.White, style = MaterialTheme.typography.bodySmall)
            }
        } else if (!isFullScreen) {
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

    if (isFullScreen && exoPlayer != null) {
        Dialog(
            onDismissRequest = { isFullScreen = false },
            properties = DialogProperties(
                usePlatformDefaultWidth = false,
                decorFitsSystemWindows = false,
            ),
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

private fun buildEmbedIframeHtml(embedUrl: String): String {
    val safeUrl = embedUrl
        .replace("&", "&amp;")
        .replace("\"", "&quot;")
    return """
        <!DOCTYPE html>
        <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
          <style>
            html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #000; overflow: hidden; }
            iframe { position: fixed; inset: 0; width: 100%; height: 100%; border: 0; }
          </style>
        </head>
        <body>
          <iframe
            src="$safeUrl"
            referrerpolicy="strict-origin-when-cross-origin"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowfullscreen
          ></iframe>
        </body>
        </html>
    """.trimIndent()
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun EmbeddedVideoWebView(
    embedUrl: String,
    blockExternalNav: Boolean,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val activity = remember(context) { context.findActivity() }
    val baseUrl = remember { embedRefererOrigin() + "/" }

    var customView by remember { mutableStateOf<View?>(null) }
    var customViewCallback by remember { mutableStateOf<WebChromeClient.CustomViewCallback?>(null) }

    fun exitWebFullScreen() {
        val decor = activity?.window?.decorView as? FrameLayout
        customView?.let { view ->
            decor?.removeView(view)
        }
        customView = null
        customViewCallback?.onCustomViewHidden()
        customViewCallback = null
        setLandscapeImmersive(activity, false)
    }

    BackHandler(enabled = customView != null) {
        exitWebFullScreen()
    }

    DisposableEffect(Unit) {
        onDispose {
            exitWebFullScreen()
        }
    }

    AndroidView(
        factory = { ctx ->
            WebView(ctx).apply {
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                settings.mediaPlaybackRequiresUserGesture = false
                settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
                webChromeClient = object : WebChromeClient() {
                    override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
                        if (view == null) return
                        if (customView != null) {
                            callback?.onCustomViewHidden()
                            return
                        }
                        val decor = activity?.window?.decorView as? FrameLayout
                        if (decor == null) {
                            callback?.onCustomViewHidden()
                            return
                        }
                        view.setBackgroundColor(android.graphics.Color.BLACK)
                        decor.addView(
                            view,
                            FrameLayout.LayoutParams(
                                ViewGroup.LayoutParams.MATCH_PARENT,
                                ViewGroup.LayoutParams.MATCH_PARENT,
                            ),
                        )
                        customView = view
                        customViewCallback = callback
                        setLandscapeImmersive(activity, true)
                    }

                    override fun onHideCustomView() {
                        exitWebFullScreen()
                    }
                }
                webViewClient = object : WebViewClient() {
                    override fun shouldOverrideUrlLoading(
                        view: WebView?,
                        request: WebResourceRequest?,
                    ): Boolean {
                        if (!blockExternalNav) return false
                        val uri = request?.url ?: return true
                        val host = uri.host?.lowercase().orEmpty()
                        val path = uri.path?.lowercase().orEmpty()
                        val isEmbedFrame = (host.contains("youtube.com") || host.contains("youtube-nocookie.com")) && path.startsWith("/embed/")
                        val isAllowed = isEmbedFrame ||
                            host.contains("mediadelivery.net") ||
                            host.contains("player.vimeo.com") ||
                            host.contains("b-cdn.net") ||
                            host.contains("schooldb.co.in")
                        return !isAllowed
                    }
                }
                tag = embedUrl
                loadDataWithBaseURL(baseUrl, buildEmbedIframeHtml(embedUrl), "text/html", "utf-8", null)
            }
        },
        update = { webView ->
            if (webView.tag != embedUrl) {
                webView.tag = embedUrl
                webView.loadDataWithBaseURL(baseUrl, buildEmbedIframeHtml(embedUrl), "text/html", "utf-8", null)
            }
        },
        modifier = modifier,
    )
}

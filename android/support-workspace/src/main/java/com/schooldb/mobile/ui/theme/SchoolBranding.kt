package com.schooldb.mobile.ui.theme

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.*
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

private const val DEFAULT_BRAND = "#2345c8"
private const val DEFAULT_ACCENT = "#0f766e"
private val HEX = Regex("^#[0-9a-fA-F]{6}$")

internal fun brandColor(value: String?): Color? = value?.takeIf { HEX.matches(it) }
    ?.let { Color((0xFF000000L or it.substring(1).toLong(16)).toInt()) }

internal fun readableBrand(color: Color, darkTheme: Boolean): Color {
    val foreground = if (darkTheme) Color(0xFF0B1220) else Color.White
    val target = if (darkTheme) 1f else 0f
    for (step in 0..100) {
        val amount = step / 100f
        fun channel(value: Float) = ((value + (target - value) * amount) * 255).roundToInt().coerceIn(0, 255)
        val candidate = Color(channel(color.red), channel(color.green), channel(color.blue))
        val a = candidate.luminance()
        val b = foreground.luminance()
        if ((max(a, b) + .05f) / (min(a, b) + .05f) >= 7f) return candidate
    }
    return color
}

val LocalSchoolDocumentPrimary = staticCompositionLocalOf { Color(0xFF2345C8) }
val LocalSchoolLogoUrl = staticCompositionLocalOf<String?> { null }
val LocalSchoolAccentColor = staticCompositionLocalOf { Color(0xFF0F766E) }
val LocalSchoolNameFallback = staticCompositionLocalOf<String?> { null }

private data class Branding(val primary: String, val accent: String, val logoUrl: String? = null)

/** School-scoped cache, refreshed on entry and resume; no authentication data is stored. */
@Composable
fun SchoolBrandingTheme(
    schoolSlug: String,
    apiBaseUrl: String,
    darkTheme: Boolean = false,
    content: @Composable () -> Unit,
) {
    val context = LocalContext.current
    val owner = LocalLifecycleOwner.current
    val preferences = remember { context.getSharedPreferences("schooldb_brand_colors", 0) }
    val normalizedSlug = schoolSlug.trim().lowercase(java.util.Locale.US)
    val cacheKey = apiBaseUrl.trimEnd('/') + "/" + normalizedSlug
    var branding by remember(cacheKey) { mutableStateOf(runCatching {
        val json = JSONObject(preferences.getString(cacheKey, "") ?: "")
        val primary = json.getString("primary")
        val accent = json.getString("accent")
        val logoUrl = json.optString("logoUrl").takeIf { it.isNotBlank() && it != "null" }
        if (HEX.matches(primary) && HEX.matches(accent)) Branding(primary, accent, logoUrl) else null
    }.getOrNull()) }
    var revision by remember { mutableIntStateOf(0) }
    DisposableEffect(owner) {
        val observer = LifecycleEventObserver { _, event -> if (event == Lifecycle.Event.ON_RESUME) revision++ }
        owner.lifecycle.addObserver(observer)
        onDispose { owner.lifecycle.removeObserver(observer) }
    }
    LaunchedEffect(cacheKey, revision) {
        if (!Regex("^[a-z0-9]+(?:-[a-z0-9]+)*$").matches(normalizedSlug)) return@LaunchedEffect
        try {
            val fresh = withContext(Dispatchers.IO) { loadBranding(apiBaseUrl, normalizedSlug) }
            branding = fresh
            val saved = JSONObject().put("primary", fresh.primary).put("accent", fresh.accent)
            if (!fresh.logoUrl.isNullOrBlank()) saved.put("logoUrl", fresh.logoUrl)
            preferences.edit().putString(cacheKey, saved.toString()).apply()
        } catch (cancelled: CancellationException) { throw cancelled }
        catch (_: Exception) { /* Keep this school's cached palette when offline. */ }
    }
    val primary = branding?.primary?.let(::brandColor)?.let { readableBrand(it, darkTheme) }
    val accent = branding?.accent?.let(::brandColor)?.let { readableBrand(it, darkTheme) }
    val defaultAccent = readableBrand(brandColor(DEFAULT_ACCENT) ?: Color(0xFF0F766E), darkTheme)
    CompositionLocalProvider(
        LocalSchoolDocumentPrimary provides readableBrand(brandColor(branding?.primary) ?: Color(0xFF2345C8), false),
        LocalSchoolAccentColor provides (accent ?: defaultAccent),
        LocalSchoolLogoUrl provides branding?.logoUrl,
    ) {
        SchoolDbTheme(darkTheme = darkTheme, primaryColor = primary, accentColor = accent, content = content)
    }
}

private fun loadBranding(apiBaseUrl: String, slug: String): Branding {
    val base = URL(apiBaseUrl.trimEnd('/') + "/")
    fun read(url: URL, limit: Int): ByteArray {
        require(url.protocol == base.protocol && url.host == base.host && url.port == base.port && url.userInfo == null)
        val connection = url.openConnection() as HttpURLConnection
        try {
            connection.connectTimeout = 5_000
            connection.readTimeout = 5_000
            connection.instanceFollowRedirects = false
            check(connection.responseCode == 200)
            return connection.inputStream.use { input ->
                val output = java.io.ByteArrayOutputStream()
                val buffer = ByteArray(8192)
                while (true) {
                    val count = input.read(buffer)
                    if (count < 0) break
                    check(output.size() + count <= limit)
                    output.write(buffer, 0, count)
                }
                output.toByteArray()
            }
        } finally { connection.disconnect() }
    }
    val encoded = URLEncoder.encode(slug, "UTF-8")
    val school = JSONObject(String(read(URL(base, "api/v1/public/schools/$encoded/branding"), 64 * 1024), Charsets.UTF_8))
        .getJSONObject("data").getJSONObject("school")
    val logoPath = school.optString("logo").takeIf { it.isNotBlank() && it != "null" }
    val resolvedLogoUrl = logoPath?.let { path ->
        runCatching {
            val candidate = URL(base, path)
            if (candidate.protocol == base.protocol && candidate.host == base.host && candidate.port == base.port && candidate.userInfo == null) candidate.toString() else null
        }.getOrNull()
    }
    val explicit = school.optString("primaryColor").takeIf { HEX.matches(it) }
    val primary = explicit ?: runCatching {
        val path = logoPath ?: return@runCatching DEFAULT_BRAND
        val bytes = read(URL(base, path), 5 * 1024 * 1024)
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
        var sample = 1
        while (bounds.outWidth / sample > 72 || bounds.outHeight / sample > 72) sample *= 2
        val bitmap = checkNotNull(BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = sample }))
        try { dominantLogoColor(bitmap) } finally { bitmap.recycle() }
    }.getOrDefault(DEFAULT_BRAND)
    val defaultAccent = if (primary.equals(DEFAULT_BRAND, ignoreCase = true)) DEFAULT_ACCENT else primary
    return Branding(primary, school.optString("accentColor").takeIf { HEX.matches(it) } ?: defaultAccent, resolvedLogoUrl)
}

private fun dominantLogoColor(bitmap: Bitmap): String {
    val buckets = mutableMapOf<Int, DoubleArray>()
    var opaquePixels = 0
    var chromaticPixels = 0
    for (y in 0 until bitmap.height) for (x in 0 until bitmap.width) {
        val pixel = bitmap.getPixel(x, y)
        val alpha = android.graphics.Color.alpha(pixel) / 255.0
        if (alpha < .65) continue
        opaquePixels++
        val r = android.graphics.Color.red(pixel)
        val g = android.graphics.Color.green(pixel)
        val b = android.graphics.Color.blue(pixel)
        val high = max(r, max(g, b)) / 255.0
        val low = min(r, min(g, b)) / 255.0
        val saturation = if (high == 0.0) 0.0 else (high - low) / high
        val luminance = (.2126 * r + .7152 * g + .0722 * b) / 255
        if (saturation < .30 || luminance > .90 || luminance < .10) continue
        chromaticPixels++
        val weight = alpha * (.45 + saturation * 1.7) * (1 - abs(luminance - .5) * .35)
        val key = ((r shr 5) shl 6) or ((g shr 5) shl 3) or (b shr 5)
        val bucket = buckets.getOrPut(key) { DoubleArray(4) }
        bucket[0] += r * weight; bucket[1] += g * weight; bucket[2] += b * weight; bucket[3] += weight
    }
    // Fall back to Sapphire brand color for monochrome/black-and-white school logos.
    if (opaquePixels == 0 || chromaticPixels < max(8, (opaquePixels * 0.04).roundToInt())) {
        return DEFAULT_BRAND
    }
    val best = buckets.values.maxByOrNull { it[3] } ?: return DEFAULT_BRAND
    val neutral = intArrayOf(248, 250, 252)
    return "#" + (0..2).joinToString("") { i -> ((best[i] / best[3]) * .82 + neutral[i] * .18).roundToInt().coerceIn(0, 255).toString(16).padStart(2, '0') }
}

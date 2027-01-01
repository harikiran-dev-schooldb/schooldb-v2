package com.schooldb.mobile.network

import android.content.Context
import java.io.File
import java.security.MessageDigest
import org.json.JSONObject
import org.json.JSONArray

object ApiResponseCache {
    private const val DIRECTORY_NAME = "schooldb_api_cache_v5"
    private const val MAX_CACHE_BYTES = 12L * 1024 * 1024
    private const val MAX_CACHE_ENTRIES = 96
    private lateinit var directory: File

    fun initialize(applicationContext: Context) {
        File(applicationContext.applicationContext.cacheDir, "schooldb_api_cache_v2").deleteRecursively()
        File(applicationContext.applicationContext.cacheDir, "schooldb_api_cache_v3").deleteRecursively()
        File(applicationContext.applicationContext.cacheDir, "schooldb_api_cache_v4").deleteRecursively()
        directory = File(applicationContext.applicationContext.cacheDir, DIRECTORY_NAME)
        directory.mkdirs()
    }

    fun read(key: String, maxAgeMillis: Long): JSONObject? = readEntry(key, maxAgeMillis)

    fun readStale(key: String): JSONObject? = readEntry(key, MAX_STALE_AGE_MILLIS)

    fun write(key: String, value: JSONObject) {
        if (!::directory.isInitialized) return
        val target = entryFile(key)
        if (containsContactValue(value)) { target.delete(); return }
        val temporary = File(target.parentFile, "${target.name}.tmp")
        val envelope = JSONObject()
            .put("savedAt", System.currentTimeMillis())
            .put("payload", value)
            .toString()
        runCatching {
            directory.mkdirs()
            val encrypted = CacheCipher.encrypt(envelope, key)
            temporary.writeText(encrypted, Charsets.UTF_8)
            if (!temporary.renameTo(target)) {
                target.writeText(encrypted, Charsets.UTF_8)
                temporary.delete()
            }
            target.setLastModified(System.currentTimeMillis())
            prune()
        }
    }

    fun clear() {
        if (!::directory.isInitialized) return
        directory.listFiles()?.forEach(File::delete)
    }

    private fun readEntry(key: String, maxAgeMillis: Long): JSONObject? {
        if (!::directory.isInitialized) return null
        val file = entryFile(key)
        if (!file.isFile) return null
        val envelope = runCatching { JSONObject(CacheCipher.decrypt(file.readText(Charsets.UTF_8), key)) }
            .getOrElse {
                file.delete()
                return null
            }
        val age = cacheEntryAge(envelope.optLong("savedAt"), System.currentTimeMillis(), maxAgeMillis)
        if (age == CacheEntryAge.EXPIRED) {
            file.delete()
        }
        if (age != CacheEntryAge.FRESH) return null
        file.setLastModified(System.currentTimeMillis())
        val payload = envelope.optJSONObject("payload") ?: return null
        if (containsContactValue(payload)) { file.delete(); return null }
        return payload
    }

    private fun entryFile(key: String) = File(directory, "${digest(key)}.json")

    private fun prune() {
        val files = directory.listFiles()
            ?.filter { it.isFile && it.extension == "json" }
            ?.sortedByDescending(File::lastModified)
            ?: return
        var retainedBytes = 0L
        var retainedEntries = 0
        files.forEach { file ->
            val canKeep = retainedEntries < MAX_CACHE_ENTRIES &&
                retainedBytes + file.length() <= MAX_CACHE_BYTES
            if (canKeep) {
                retainedEntries += 1
                retainedBytes += file.length()
            } else {
                file.delete()
            }
        }
    }

    private fun digest(value: String): String = MessageDigest.getInstance("SHA-256")
        .digest(value.toByteArray())
        .joinToString("") { "%02x".format(it) }
}

private const val MAX_STALE_AGE_MILLIS = 24 * 60 * 60 * 1000L

internal enum class CacheEntryAge { FRESH, STALE, EXPIRED }

internal fun cacheEntryAge(savedAt: Long, now: Long, freshForMillis: Long): CacheEntryAge {
    if (savedAt <= 0L || savedAt > now || now - savedAt > MAX_STALE_AGE_MILLIS) {
        return CacheEntryAge.EXPIRED
    }
    return if (now - savedAt <= freshForMillis) CacheEntryAge.FRESH else CacheEntryAge.STALE
}

// Reject structured phone/contact data even when a caller accidentally opts
// into caching. This does not claim to detect every possible free-text number.
internal fun containsContactValue(value: Any?): Boolean = when (value) {
    is JSONObject -> value.keys().asSequence().any { key ->
        val normalized = key.lowercase().filter { it.isLetterOrDigit() }
        val contactKey = normalized.endsWith("phone") || normalized.endsWith("phonenumber") ||
            normalized.endsWith("mobile") || normalized.endsWith("mobilenumber") ||
            normalized.endsWith("email") || normalized.endsWith("emailaddress") ||
            normalized.endsWith("address") || normalized.startsWith("addressline") ||
            normalized in setOf("replyto", "city", "district", "pincode", "country", "postalcode", "emergencycontact", "guardiancontact", "parentcontact", "contactnumber")
        val child = value.opt(key)
        (contactKey && child != null && child != JSONObject.NULL && child.toString().isNotBlank()) ||
            containsContactValue(child)
    }
    is JSONArray -> (0 until value.length()).any { containsContactValue(value.opt(it)) }
    else -> false
}

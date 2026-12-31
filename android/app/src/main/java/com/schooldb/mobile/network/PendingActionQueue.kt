package com.schooldb.mobile.network

import android.content.Context
import androidx.core.content.edit
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.clerk.api.Clerk
import java.io.IOException
import kotlinx.coroutines.CancellationException
import java.util.UUID
import java.util.concurrent.TimeUnit
import org.json.JSONArray
import org.json.JSONObject

/** Persistent, account-scoped queue for safe teacher writes made during a connection failure. */
object PendingActionQueue {
    private const val PREFERENCES = "schooldb_pending_actions"
    private const val ACTIONS = "actions"
    private const val CIPHER_SCOPE = "schooldb_pending_actions_v1"
    private const val WORK_NAME = "schooldb-pending-actions-v1"
    private val lock = Any()
    private var applicationContext: Context? = null

    fun initialize(context: Context) {
        applicationContext = context.applicationContext
        enqueueSync()
    }

    internal fun enqueue(method: String, path: String, body: JSONObject, userId: String, schoolSlug: String): Boolean {
        val context = applicationContext ?: return false
        if (isPrivateContactPath(path)) return false
        if (Clerk.activeUser?.id != userId || runCatching { SchoolContext.schoolSlug() }.getOrNull() != schoolSlug) return false
        val persisted = synchronized(lock) {
            val actions = read(context)
            actions.put(
                JSONObject()
                    .put("id", UUID.randomUUID().toString())
                    .put("method", method)
                    .put("path", path)
                    .put("body", body)
                    .put("userId", userId)
                    .put("schoolSlug", schoolSlug)
                    .put("createdAt", System.currentTimeMillis()),
            )
            write(context, actions)
        }
        if (!persisted) return false
        enqueueSync()
        return true
    }

    internal fun next(context: Context, userId: String, schoolSlug: String): JSONObject? = synchronized(lock) {
        val actions = read(context)
        (0 until actions.length())
            .map(actions::getJSONObject)
            .firstOrNull {
                it.optString("userId") == userId && it.optString("schoolSlug") == schoolSlug && !it.optBoolean("needsReview")
            }
    }

    internal fun remove(context: Context, id: String) = synchronized(lock) {
        val source = read(context)
        val kept = JSONArray()
        repeat(source.length()) { index ->
            source.getJSONObject(index).takeIf { it.optString("id") != id }?.let(kept::put)
        }
        write(context, kept)
    }

    internal fun markForReview(context: Context, id: String, statusCode: Int?) = synchronized(lock) {
        val actions = read(context)
        repeat(actions.length()) { index ->
            val action = actions.getJSONObject(index)
            if (action.optString("id") == id) { action.put("needsReview", true); if (statusCode != null) action.put("reviewStatus", statusCode) }
        }
        write(context, actions)
    }

    @ConsistentCopyVisibility
    data class ReviewItem internal constructor(
        val id: String, val operation: String, val createdAt: Long, val reason: String,
        internal val userId: String, internal val schoolSlug: String,
    )

    private fun currentScope(): Pair<String, String>? {
        val userId = Clerk.activeUser?.id?.takeIf(String::isNotBlank) ?: return null
        val schoolSlug = runCatching { SchoolContext.schoolSlug() }.getOrNull() ?: return null
        return userId to schoolSlug
    }

    fun reviewSnapshot(): List<ReviewItem> {
        val context = applicationContext ?: return emptyList()
        val (userId, schoolSlug) = currentScope() ?: return emptyList()
        return synchronized(lock) {
            val actions = read(context)
            (0 until actions.length()).mapNotNull { index ->
                val action = actions.getJSONObject(index)
                if (action.optString("userId") != userId || action.optString("schoolSlug") != schoolSlug || !action.optBoolean("needsReview")) return@mapNotNull null
                val path = action.optString("path").lowercase()
                val operation = when {
                    path.contains("/attendance/") -> "Attendance change"
                    path.contains("/homework") -> "Homework change"
                    path.contains("/marks") -> "Marks change"
                    path.contains("/leave") -> "Leave change"
                    else -> "School workspace change"
                }
                val reason = when (action.optInt("reviewStatus")) {
                    403 -> "Permission denied"
                    404 -> "Record unavailable"
                    409 -> "Record conflict"
                    400, 422 -> "Validation rejected"
                    else -> "Server rejected change"
                }
                ReviewItem(action.optString("id"), operation, action.optLong("createdAt"), reason, userId, schoolSlug)
            }
        }
    }

    fun discardReviewed(item: ReviewItem): Boolean {
        val context = applicationContext ?: return false
        return synchronized(lock) {
            if (currentScope() != (item.userId to item.schoolSlug)) return@synchronized false
            val source = read(context)
            val kept = JSONArray()
            var removed = false
            repeat(source.length()) { index ->
                val action = source.getJSONObject(index)
                if (action.optString("id") == item.id && action.optString("userId") == item.userId && action.optString("schoolSlug") == item.schoolSlug && action.optBoolean("needsReview")) removed = true
                else kept.put(action)
            }
            if (removed) write(context, kept)
            removed
        }
    }

    fun pendingCount(): Int = scopedCount(false)
    fun reviewCount(): Int = scopedCount(true)

    private fun scopedCount(needsReview: Boolean): Int {
        val context = applicationContext ?: return 0
        val userId = Clerk.activeUser?.id?.takeIf(String::isNotBlank) ?: return 0
        val schoolSlug = runCatching { SchoolContext.schoolSlug() }.getOrNull() ?: return 0
        return synchronized(lock) {
            val actions = read(context)
            (0 until actions.length()).count { index ->
                val action = actions.getJSONObject(index)
                action.optString("userId") == userId && action.optString("schoolSlug") == schoolSlug && action.optBoolean("needsReview") == needsReview
            }
        }
    }

    fun retryNow() = enqueueSync(replace = true)

    private fun read(context: Context): JSONArray {
        val raw = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
            .getString(ACTIONS, null)
            ?.trim()
            ?: return JSONArray()
        if (raw.isEmpty() || raw == "[]") return JSONArray()
        val decrypted = runCatching { CacheCipher.decrypt(raw, CIPHER_SCOPE) }.getOrNull()
        if (decrypted != null) {
            return runCatching { JSONArray(decrypted) }.getOrDefault(JSONArray())
        }
        // One-time migration from legacy plaintext queue entries.
        if (raw.startsWith("[")) {
            val legacy = runCatching { JSONArray(raw) }.getOrNull() ?: return JSONArray()
            write(context, legacy)
            return legacy
        }
        return JSONArray()
    }

    private fun write(context: Context, actions: JSONArray): Boolean {
        val prefs = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
        if (actions.length() == 0) {
            prefs.edit { remove(ACTIONS) }
            return true
        }
        val encrypted = runCatching { CacheCipher.encrypt(actions.toString(), CIPHER_SCOPE) }.getOrNull()
            ?: return false
        prefs.edit { putString(ACTIONS, encrypted) }
        return true
    }

    private fun enqueueSync(replace: Boolean = false) {
        val context = applicationContext ?: return
        val request = OneTimeWorkRequestBuilder<PendingActionWorker>()
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
            .build()
        WorkManager.getInstance(context).enqueueUniqueWork(
            WORK_NAME,
            if (replace) ExistingWorkPolicy.REPLACE else ExistingWorkPolicy.KEEP,
            request,
        )
    }
}

class PendingActionWorker(context: Context, parameters: WorkerParameters) :
    CoroutineWorker(context, parameters) {
    override suspend fun doWork(): Result {
        val userId = Clerk.activeUser?.id?.takeIf(String::isNotBlank) ?: return Result.success()
        val schoolSlug = runCatching { SchoolContext.schoolSlug() }.getOrNull() ?: return Result.success()
        val api = AuthenticatedApiClient()
        repeat(50) {
            if (Clerk.activeUser?.id != userId || runCatching { SchoolContext.schoolSlug() }.getOrNull() != schoolSlug) return Result.success()
            val action = PendingActionQueue.next(applicationContext, userId, schoolSlug)
                ?: return Result.success()
            try {
                api.replay(
                    method = action.getString("method"),
                    path = action.getString("path"),
                    body = action.getJSONObject("body"),
                    expectedUserId = userId,
                    expectedSchoolSlug = schoolSlug,
                )
                PendingActionQueue.remove(applicationContext, action.getString("id"))
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                if (Clerk.activeUser?.id != userId || runCatching { SchoolContext.schoolSlug() }.getOrNull() != schoolSlug) return Result.success()
                if (error is ApiException && (error.statusCode == null || error.statusCode == 401)) return Result.success()
                val retryable = error is IOException || (error is ApiException && error.isRetryable)
                if (retryable) return Result.retry()
                PendingActionQueue.markForReview(applicationContext, action.getString("id"), (error as? ApiException)?.statusCode)
            }
        }
        return if (PendingActionQueue.next(applicationContext, userId, schoolSlug) != null) Result.retry() else Result.success()
    }
}

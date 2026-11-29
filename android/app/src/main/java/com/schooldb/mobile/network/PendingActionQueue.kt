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
    private const val WORK_NAME = "schooldb-pending-actions-v1"
    private val lock = Any()
    private var applicationContext: Context? = null

    fun initialize(context: Context) {
        applicationContext = context.applicationContext
        enqueueSync()
    }

    fun enqueue(method: String, path: String, body: JSONObject) {
        val context = applicationContext ?: return
        val userId = Clerk.activeUser?.id?.takeIf(String::isNotBlank) ?: return
        val schoolSlug = runCatching { SchoolContext.schoolSlug() }.getOrNull() ?: return
        synchronized(lock) {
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
        enqueueSync()
    }

    internal fun next(context: Context, userId: String, schoolSlug: String): JSONObject? = synchronized(lock) {
        val actions = read(context)
        (0 until actions.length())
            .map(actions::getJSONObject)
            .firstOrNull {
                it.optString("userId") == userId && it.optString("schoolSlug") == schoolSlug && !it.optBoolean("failed")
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

    data class SyncItem(val id: String, val operation: String, val failed: Boolean, val createdAt: Long)

    internal fun markFailed(context: Context, id: String) = synchronized(lock) {
        val actions = read(context)
        repeat(actions.length()) { index ->
            val action = actions.getJSONObject(index)
            if (action.optString("id") == id) action.put("failed", true)
        }
        write(context, actions)
    }

    private fun currentScope(): Pair<String,String>? {
        val userId = Clerk.activeUser?.id?.takeIf(String::isNotBlank) ?: return null
        val schoolSlug = runCatching { SchoolContext.schoolSlug() }.getOrNull() ?: return null
        return userId to schoolSlug
    }

    private fun matches(action: JSONObject, owner: Pair<String,String>) =
        action.optString("userId") == owner.first && action.optString("schoolSlug") == owner.second

    fun syncItems(): List<SyncItem> {
        val context = applicationContext ?: return emptyList()
        val owner = currentScope() ?: return emptyList()
        return synchronized(lock) {
            val actions = read(context)
            (0 until actions.length()).map(actions::getJSONObject).filter { matches(it, owner) }.map {
                val operation = when {
                    it.optString("path").contains("attendance", true) -> "Attendance"
                    it.optString("path").contains("homework", true) -> "Homework"
                    it.optString("path").contains("marks", true) || it.optString("path").contains("exam", true) -> "Marks"
                    else -> "Saved change"
                }
                SyncItem(it.optString("id"), operation, it.optBoolean("failed"), it.optLong("createdAt"))
            }
        }
    }

    fun pendingCount() = syncItems().count { !it.failed }
    fun failedCount() = syncItems().count { it.failed }

    fun retryFailed(id: String) {
        val context = applicationContext ?: return
        val owner = currentScope() ?: return
        synchronized(lock) {
            val actions = read(context)
            repeat(actions.length()) { index ->
                val action = actions.getJSONObject(index)
                if (matches(action, owner) && action.optString("id") == id && action.optBoolean("failed")) action.remove("failed")
            }
            write(context, actions)
        }
        enqueueSync()
    }

    fun discardFailed(id: String) {
        val context = applicationContext ?: return
        val owner = currentScope() ?: return
        synchronized(lock) {
            val actions = read(context)
            val kept = JSONArray()
            repeat(actions.length()) { index ->
                val action = actions.getJSONObject(index)
                if (!(matches(action, owner) && action.optString("id") == id && action.optBoolean("failed"))) kept.put(action)
            }
            write(context, kept)
        }
    }

    fun retryNow() = enqueueSync()

    private fun read(context: Context): JSONArray {
        val raw = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
            .getString(ACTIONS, "[]") ?: "[]"
        return runCatching { JSONArray(raw) }.getOrDefault(JSONArray())
    }

    private fun write(context: Context, actions: JSONArray) {
        context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE).edit {
            putString(ACTIONS, actions.toString())
        }
    }

    private fun enqueueSync() {
        val context = applicationContext ?: return
        val request = OneTimeWorkRequestBuilder<PendingActionWorker>()
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
            .build()
        WorkManager.getInstance(context).enqueueUniqueWork(
            WORK_NAME,
            ExistingWorkPolicy.KEEP,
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
            val action = PendingActionQueue.next(applicationContext, userId, schoolSlug)
                ?: return Result.success()
            try {
                if (Clerk.activeUser?.id != userId || runCatching { SchoolContext.schoolSlug() }.getOrNull() != schoolSlug) return Result.success()
                api.replay(
                    method = action.getString("method"),
                    path = action.getString("path"),
                    body = action.getJSONObject("body"),
                )
                PendingActionQueue.remove(applicationContext, action.getString("id"))
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (error: Exception) {
                val retryable = error is IOException || (error is ApiException && error.isRetryable)
                if (retryable) return Result.retry()
                PendingActionQueue.markFailed(applicationContext, action.getString("id"))
            }
        }
        return if (PendingActionQueue.next(applicationContext, userId, schoolSlug) != null) Result.retry() else Result.success()
    }
}

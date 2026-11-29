package com.schooldb.support.tickets

import android.content.Context
import androidx.work.*
import com.clerk.api.Clerk
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withTimeout
import java.util.concurrent.TimeUnit

/** Queue ownership is checked against the restored Clerk account and signed request token. */
class SupportReplySync(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        val user = inputData.getString("user") ?: return Result.failure()
        val school = inputData.getString("school") ?: return Result.failure()
        val session = applicationContext.getSharedPreferences("support_session", 0)
        val queue = SupportReplyOutbox(applicationContext)
        val api = SupportRepository()
        fun ownsQueue() = session.getString("school", null) == school &&
            Clerk.activeUser?.id == user && Clerk.activeSession != null
        try {
            withTimeout(15_000) { Clerk.isInitialized.first { it } }
            if (!ownsQueue()) return Result.success() // Retain replies for the original account.
            for (pending in queue.pending().filter { it.userId == user && it.school == school && !it.failed }) {
                if (!ownsQueue()) return Result.success()
                try {
                    api.reply(school, pending.ticketId, pending.body, pending.isInternal,
                        pending.key.substringAfterLast(':'), pending.replyToId, expectedUserId = user)
                    queue.remove(pending.key)
                } catch (_: SupportSessionExpiredException) {
                    return Result.success()
                } catch (_: SupportNetworkException) {
                    return Result.retry()
                } catch (e: SupportApiException) {
                    if (e.statusCode >= 500 || e.statusCode == 429) return Result.retry()
                    queue.setFailed(pending.key, true)
                }
            }
            return Result.success()
        } catch (_: TimeoutCancellationException) {
            return Result.retry()
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
            return Result.retry()
        }
    }

    companion object {
        fun workName(user: String, school: String) = "support-reply-sync:${supportReplyOwnerKey(user, school)}"
        fun enqueue(context: Context, user: String, school: String) {
            if (user.isBlank() || school.isBlank()) return
            val request = OneTimeWorkRequestBuilder<SupportReplySync>()
                .setInputData(workDataOf("user" to user, "school" to school))
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
                .build()
            WorkManager.getInstance(context).enqueueUniqueWork(workName(user, school), ExistingWorkPolicy.APPEND_OR_REPLACE, request)
        }
    }
}

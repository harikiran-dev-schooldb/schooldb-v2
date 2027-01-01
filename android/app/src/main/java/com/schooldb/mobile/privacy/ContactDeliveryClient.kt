package com.schooldb.mobile.privacy

import com.schooldb.mobile.network.ApiException
import com.schooldb.mobile.network.AuthenticatedApiClient
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.ensureActive
import org.json.JSONObject
import java.time.Instant

/** Online, single-field delivery. Scope grants and one-time consumption remain server-enforced. */
internal suspend fun requestContactReveal(api: AuthenticatedApiClient, studentId: String, field: String, reason: String, onWaiting: suspend () -> Unit): ContactReveal {
    val recipient = ContactRecipient.create()
    val input = recipient.identity().put("studentId", studentId).put("field", field).put("reason", reason)
    val request = try {
        api.post("api/v1/contact-delivery", JSONObject().put("action", "request").put("input", input))
    } catch (error: ApiException) {
        // Only an explicit absent school-held Vault record permits the authorized
        // server reveal. Its stored contact can itself be server-encrypted.
        // Other authorization, network and validation errors never trigger a fallback.
        if (error.statusCode != 404) throw error
        val started = android.os.SystemClock.elapsedRealtime()
        val data = try {
            api.post("api/v1/contact-access", JSONObject().put("action", "reveal").put("input", JSONObject().put("studentId", studentId).put("field", field).put("reason", reason)))
        } catch (legacyError: ApiException) {
            if (legacyError.statusCode == 404) throw MissingContactValueException(field)
            throw legacyError
        }
        val seconds = data.optInt("hideAfterSeconds", 0)
        val remaining = if (seconds in 1..30) seconds * 1000L - (android.os.SystemClock.elapsedRealtime() - started) else 0L
        if (remaining <= 0) throw ApiException("Contact reveal expired. Try again.")
        return ContactReveal(data.getString("phone"), System.currentTimeMillis() + remaining)
    }
    val requestId = request.getString("requestId")
    val schoolId = request.optString("schoolId").takeIf { it.isNotBlank() }
        ?: throw ApiException("Encrypted contact delivery needs the updated SchoolDB server. Ask your administrator.")
    val deadline = Instant.parse(request.getString("expiresAt")).toEpochMilli()
    onWaiting()
    while (System.currentTimeMillis() < deadline) {
        delay(1_000)
        currentCoroutineContext().ensureActive()
        val delivery = try {
            api.get("api/v1/contact-delivery?id=$requestId", cacheTtlMillis = 0L, forceRefresh = true, useStaleCacheOnFailure = false)
        } catch (error: ApiException) {
            if (error.statusCode == 404) continue
            throw error
        }
        return recipient.decrypt(delivery, requestId, schoolId, studentId, field)
    }
    throw ApiException("The Principal did not deliver this contact before the request expired. Try again.")
}

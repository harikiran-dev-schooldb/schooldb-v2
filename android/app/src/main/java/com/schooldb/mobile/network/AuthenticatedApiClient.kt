package com.schooldb.mobile.network

import com.clerk.api.Clerk
import com.clerk.api.network.serialization.errorMessage
import com.clerk.api.network.serialization.onFailure
import com.clerk.api.network.serialization.onSuccess
import com.schooldb.mobile.BuildConfig
import java.net.HttpURLConnection
import java.net.URL
import java.io.IOException
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ensureActive
import kotlin.coroutines.coroutineContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.delay
import org.json.JSONObject

data class DownloadedFile(
    val bytes: ByteArray,
    val contentType: String,
)

class AuthenticatedApiClient(
    private val baseUrl: String = BuildConfig.API_BASE_URL,
) {
    companion object {
        private const val CONNECT_TIMEOUT_MILLIS = 10_000
        private const val READ_TIMEOUT_MILLIS = 25_000
        private const val GET_ATTEMPTS = 2
        private const val RETRY_DELAY_MILLIS = 250L
        private const val TOKEN_CACHE_TTL_MILLIS = 20_000L

        @Volatile private var cachedTokenUserId: String? = null
        @Volatile private var cachedTokenValue: String? = null
        @Volatile private var cachedTokenFetchedAt: Long = 0L

        private val inFlightGets = ConcurrentHashMap<String, CompletableDeferred<JSONObject>>()

        fun invalidateTokenCache() {
            cachedTokenUserId = null
            cachedTokenValue = null
            cachedTokenFetchedAt = 0L
        }
    }

    suspend fun get(
        path: String,
        cacheTtlMillis: Long = 0L,
        forceRefresh: Boolean = false,
        useStaleCacheOnFailure: Boolean = cacheTtlMillis > 0L,
        onOfflineCopy: () -> Unit = {},
    ): JSONObject = withContext(Dispatchers.IO) {
        val userId = Clerk.activeUser?.id
        val schoolSlug = SchoolContext.schoolSlug()
        if (isContactSensitivePath(path) || (cacheTtlMillis <= 0L && !useStaleCacheOnFailure)) {
            return@withContext deduplicatedGet(userId, schoolSlug, path) { request("GET", path) }
        }
        val resolvedUserId = userId
            ?: throw ApiException("Your session expired. Please sign in again.")
        val cacheKey = apiCacheKey(resolvedUserId, schoolSlug, path)
        if (!forceRefresh && cacheTtlMillis > 0L) {
            ApiResponseCache.read(cacheKey, cacheTtlMillis)?.let { return@withContext it }
        }
        try {
            deduplicatedGet(resolvedUserId, schoolSlug, path) { retryingGet(path) }
                .also { ApiResponseCache.write(cacheKey, it) }
        } catch (error: Exception) {
            val canUseOfflineCopy = error is IOException ||
                (error is ApiException && error.isRetryable)
            if (useStaleCacheOnFailure && canUseOfflineCopy) {
                val cached = ApiResponseCache.readStale(cacheKey) ?: throw error
                onOfflineCopy()
                cached
            } else {
                throw error
            }
        }
    }

    private suspend fun deduplicatedGet(
        userId: String?,
        schoolSlug: String,
        path: String,
        block: suspend () -> JSONObject,
    ): JSONObject {
        if (userId == null) return block()
        val key = apiCacheKey(userId, schoolSlug, path)
        val existing = inFlightGets[key]
        if (existing != null) {
            return existing.await()
        }
        val deferred = CompletableDeferred<JSONObject>()
        val raced = inFlightGets.putIfAbsent(key, deferred)
        if (raced != null) {
            return raced.await()
        }
        return try {
            val result = block()
            deferred.complete(result)
            result
        } catch (error: Throwable) {
            deferred.completeExceptionally(error)
            throw error
        } finally {
            inFlightGets.remove(key, deferred)
        }
    }

    suspend fun post(path: String, body: JSONObject): JSONObject = request("POST", path, body)

    suspend fun put(path: String, body: JSONObject): JSONObject = request("PUT", path, body)

    suspend fun patch(path: String, body: JSONObject): JSONObject = request("PATCH", path, body)

    suspend fun delete(path: String, body: JSONObject): JSONObject = request("DELETE", path, body)

    suspend fun postOrQueue(path: String, body: JSONObject): Boolean = requestOrQueue("POST", path, body)

    suspend fun putOrQueue(path: String, body: JSONObject): Boolean = requestOrQueue("PUT", path, body)

    private suspend fun requestOrQueue(method: String, path: String, body: JSONObject): Boolean {
        if (isPrivateContactPath(path) || path.trimStart('/').startsWith("api/v1/admissions/")) { request(method, path, body); return true }
        val userId = Clerk.activeUser?.id ?: throw ApiException("Your session expired. Please sign in again.", 401)
        val schoolSlug = SchoolContext.schoolSlug()
        return try {
            request(method, path, body, userId, schoolSlug)
            true
        } catch (error: Exception) {
            val canQueue = error is IOException || (error is ApiException && error.isRetryable)
            if (!canQueue || !PendingActionQueue.enqueue(method, path, body, userId, schoolSlug)) throw error
            false
        }
    }

    internal suspend fun replay(method: String, path: String, body: JSONObject, expectedUserId: String, expectedSchoolSlug: String) {
        request(method, path, body, expectedUserId, expectedSchoolSlug)
    }

    suspend fun download(path: String): DownloadedFile = withContext(Dispatchers.IO) {
        val token = sessionToken()
        val connection = URL(baseUrl + path.trimStart('/')).openConnection() as HttpURLConnection
        try {
            connection.requestMethod = "GET"
            connection.instanceFollowRedirects = false
            connection.connectTimeout = CONNECT_TIMEOUT_MILLIS
            connection.readTimeout = READ_TIMEOUT_MILLIS
            connection.useCaches = false
            connection.setRequestProperty("Authorization", "Bearer $token")
            connection.setRequestProperty("x-school-slug", SchoolContext.schoolSlug())
            connection.setRequestProperty("X-Request-Id", UUID.randomUUID().toString())
            connection.setRequestProperty("X-SchoolDB-Client", "android/${BuildConfig.VERSION_NAME}")
            val status = connection.responseCode
            if (status !in 200..299) {
                val payload = connection.errorStream?.bufferedReader()?.use { it.readText() }.orEmpty()
                ApiResponseParser.parse(payload, status, connection.contentType)
                throw ApiException("Unable to open this document.", status)
            }
            if (connection.contentLengthLong > MAX_MOBILE_DOWNLOAD_BYTES) {
                throw DownloadTooLargeException()
            }
            DownloadedFile(
                bytes = connection.inputStream.use { it.readBytesWithLimit() },
                contentType = connection.contentType?.substringBefore(';') ?: "application/octet-stream",
            )
        } finally {
            connection.disconnect()
        }
    }

    private suspend fun retryingGet(path: String): JSONObject {
        var lastFailure: Exception? = null
        repeat(GET_ATTEMPTS) { attempt ->
            try {
                return request("GET", path)
            } catch (error: Exception) {
                val retryable = error is IOException ||
                    (error is ApiException && error.isRetryable)
                if (!retryable || attempt == GET_ATTEMPTS - 1) throw error
                lastFailure = error
                delay(RETRY_DELAY_MILLIS * (attempt + 1))
            }
        }
        throw lastFailure ?: IOException("SchoolDB request failed.")
    }

    private suspend fun request(method: String, path: String, body: JSONObject? = null, expectedUserId: String? = Clerk.activeUser?.id, expectedSchoolSlug: String? = SchoolContext.schoolSlug()): JSONObject = withContext(Dispatchers.IO) {
        fun verifyScope() {
            if (expectedUserId != null && (Clerk.activeUser?.id != expectedUserId || SchoolContext.schoolSlug() != expectedSchoolSlug)) throw ApiException("Account or school changed. Reopen the workspace.", 401)
        }
        verifyScope()
        val token = sessionToken()
        verifyScope()
        val requestSchool = expectedSchoolSlug ?: SchoolContext.schoolSlug()
        val connection = URL(baseUrl + path.trimStart('/')).openConnection() as HttpURLConnection
        try {
            connection.requestMethod = method
            connection.instanceFollowRedirects = false
            connection.connectTimeout = CONNECT_TIMEOUT_MILLIS
            connection.readTimeout = READ_TIMEOUT_MILLIS
            connection.useCaches = false
            connection.setRequestProperty("Accept", "application/json")
            connection.setRequestProperty("Authorization", "Bearer $token")
            connection.setRequestProperty("x-school-slug", requestSchool)
            connection.setRequestProperty("X-Request-Id", UUID.randomUUID().toString())
            connection.setRequestProperty("X-SchoolDB-Client", "android/${BuildConfig.VERSION_NAME}")
            verifyScope()
            if (body != null) {
                val bytes = body.toString().toByteArray(Charsets.UTF_8)
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json")
                connection.setFixedLengthStreamingMode(bytes.size)
                connection.outputStream.use { it.write(bytes) }
            }

            val status = connection.responseCode
            if (status == 401 || (status in 300..399 && connection.getHeaderField("Location")?.contains("/login") == true)) {
                invalidateTokenCache()
                if (status != 401) {
                    throw ApiException("Your session expired. Please sign in again.", 401)
                }
            }
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            val payload = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
            ApiResponseParser.parse(
                payload = payload,
                status = status,
                contentType = connection.contentType,
            ).also { coroutineContext.ensureActive(); verifyScope() }
        } finally {
            connection.disconnect()
        }
    }

    suspend fun authHeaders(): Map<String, String> = withContext(Dispatchers.IO) {
        val token = sessionToken()
        mapOf(
            "Authorization" to "Bearer $token",
            "x-school-slug" to SchoolContext.schoolSlug(),
            "X-SchoolDB-Client" to "android/${BuildConfig.VERSION_NAME}",
        )
    }

    private suspend fun sessionToken(): String {
        val currentUserId = Clerk.activeUser?.id
        val now = System.currentTimeMillis()
        val cached = cachedTokenValue
        if (currentUserId != null && cached != null && cachedTokenUserId == currentUserId && now - cachedTokenFetchedAt < TOKEN_CACHE_TTL_MILLIS) {
            return cached
        }
        var token: String? = null
        var failure: String? = null
        Clerk.auth
            .getToken()
            .onSuccess { token = it }
            .onFailure { failure = it.errorMessage }
        val resolved = token?.takeIf(String::isNotBlank)
            ?: throw ApiException(failure ?: "Your session expired. Please sign in again.")
        if (currentUserId != null) {
            cachedTokenUserId = currentUserId
            cachedTokenValue = resolved
            cachedTokenFetchedAt = now
        }
        return resolved
    }
}

class ApiException(
    message: String,
    val statusCode: Int? = null,
) : Exception(message) {
    val isRetryable: Boolean
        get() = statusCode == 408 || statusCode == 429 || statusCode in 500..599
}

internal fun apiCacheKey(userId: String, schoolSlug: String, path: String): String =
    "$userId|$schoolSlug|${path.trimStart('/')}"


// Contact privacy state and student detail must never fall back to a stale copy.
internal fun isContactAccessPath(path: String): Boolean {
    val clean = path.trimStart('/').substringBefore('?').trimEnd('/')
    return clean == "api/v1/contact-access" || clean.startsWith("api/v1/contact-access/")
}

internal fun isContactSensitivePath(path: String): Boolean {
    val clean = path.trimStart('/').substringBefore('?').trimEnd('/')
    return isPrivateContactPath(path) || clean == "api/v1/student-follow-ups" || clean.startsWith("api/v1/student-follow-ups/") || clean.startsWith("api/v1/admissions/") || clean == "api/v1/search" || clean == "api/v1/mobile/admin/students" ||
        clean.startsWith("api/v1/mobile/admin/students/") ||
        clean.startsWith("api/v1/mobile/teacher/students") ||
        clean == "api/v1/mobile/teacher/dashboard" ||
        clean.startsWith("api/v1/students/")
}

// These operations are live only, including encrypted envelopes and device/recovery state.
internal fun isPrivateContactPath(path: String): Boolean {
    val clean = path.trimStart('/').substringBefore('?').trimEnd('/')
    return isContactAccessPath(path) || clean == "api/v1/vault" || clean.startsWith("api/v1/vault/") ||
        clean == "api/v1/contact-delivery" || clean == "api/v1/contact-changes"
}

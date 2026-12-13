package com.schooldb.mobile.auth

import com.schooldb.mobile.BuildConfig
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import org.json.JSONObject

internal data class SignInSchool(val slug: String, val name: String, val logoUrl: String? = null)

internal class SchoolDirectory(private val baseUrl: String = BuildConfig.API_BASE_URL) {
    fun search(name: String): List<SignInSchool> {
        val query = URLEncoder.encode(name, Charsets.UTF_8.name())
        val connection = URL("${baseUrl}api/v1/public/schools/search?q=$query").openConnection() as HttpURLConnection
        return try {
            connection.instanceFollowRedirects = false
            connection.connectTimeout = 8_000
            connection.readTimeout = 8_000
            if (connection.responseCode == 429) throw AuthException("Too many searches. Please wait and try again.")
            if (connection.responseCode != 200) throw AuthException("School search is unavailable. Try again shortly.")
            val body = connection.inputStream.bufferedReader().use { it.readText() }
            val schools = JSONObject(body).getJSONObject("data").getJSONArray("schools")
            (0 until schools.length()).map { index ->
                val school = schools.getJSONObject(index)
                SignInSchool(
                    slug = school.getString("slug"),
                    name = school.getString("name"),
                    logoUrl = school.optString("logo").takeIf { it.startsWith("/api/v1/public/schools/") }
                        ?.let { baseUrl.trimEnd('/') + it },
                )
            }
        } finally {
            connection.disconnect()
        }
    }
}

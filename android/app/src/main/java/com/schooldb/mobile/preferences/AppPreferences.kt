package com.schooldb.mobile.preferences

import android.content.Context
import android.content.SharedPreferences
import androidx.core.content.edit
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

enum class StartTabPreference {
    HOME,
    ATTENDANCE,
}

enum class ThemeModePreference {
    SYSTEM,
    LIGHT,
    DARK,
}

data class AppPreferenceState(
    val showNoticeBadges: Boolean = true,
    val startTab: StartTabPreference = StartTabPreference.HOME,
    val themeMode: ThemeModePreference = ThemeModePreference.SYSTEM,
    val secureReentry: Boolean = false,
    val lastSchoolCode: String = "",
    val lastSchoolName: String = "",
)

object AppPreferences {
    private const val FILE_NAME = "schooldb_preferences"
    private const val KEY_NOTICE_BADGES = "show_notice_badges"
    private const val KEY_START_TAB = "start_tab"
    private const val KEY_THEME_MODE = "theme_mode"
    private const val KEY_SECURE_REENTRY = "secure_reentry"
    private const val KEY_LAST_SCHOOL_CODE = "last_school_code"
    private const val KEY_LAST_SCHOOL_NAME = "last_school_name"
    private val SCHOOL_CODE = Regex("^[a-z0-9]+(?:-[a-z0-9]+)*$")

    private lateinit var sharedPreferences: SharedPreferences
    private val mutableState = MutableStateFlow(AppPreferenceState())
    val state: StateFlow<AppPreferenceState> = mutableState.asStateFlow()

    fun initialize(applicationContext: Context) {
        sharedPreferences = applicationContext.applicationContext
            .getSharedPreferences(FILE_NAME, Context.MODE_PRIVATE)
        // Retain the previously selected school and privacy preference when the
        // unified app replaces an installed School Support release.
        if (!sharedPreferences.getBoolean("support_upgrade_preferences_v1", false)) {
            val legacy = applicationContext.getSharedPreferences("support_session", Context.MODE_PRIVATE)
            val school = legacy.getString("school", "").orEmpty()
            sharedPreferences.edit {
                if (!sharedPreferences.contains(KEY_LAST_SCHOOL_CODE) && school.length <= 100 && SCHOOL_CODE.matches(school)) {
                    putString(KEY_LAST_SCHOOL_CODE, school)
                }
                if (!sharedPreferences.contains(KEY_SECURE_REENTRY) && legacy.getBoolean("secure_reentry", false)) {
                    putBoolean(KEY_SECURE_REENTRY, true)
                }
                putBoolean("support_upgrade_preferences_v1", true)
            }
        }
        mutableState.value = read()
    }

    fun setNoticeBadges(value: Boolean) {
        preferences().edit { putBoolean(KEY_NOTICE_BADGES, value) }
        mutableState.value = mutableState.value.copy(showNoticeBadges = value)
    }

    fun setStartTab(value: StartTabPreference) {
        preferences().edit { putString(KEY_START_TAB, value.name) }
        mutableState.value = mutableState.value.copy(startTab = value)
    }

    fun setThemeMode(value: ThemeModePreference) {
        preferences().edit { putString(KEY_THEME_MODE, value.name) }
        mutableState.value = mutableState.value.copy(themeMode = value)
    }

    fun setSecureReentry(value: Boolean) {
        preferences().edit { putBoolean(KEY_SECURE_REENTRY, value) }
        mutableState.value = mutableState.value.copy(secureReentry = value)
    }

    fun rememberSchoolCode(code: String, name: String? = null) {
        if (code.length > 100 || !SCHOOL_CODE.matches(code)) return
        val previous = mutableState.value
        val displayName = name?.trim()?.takeIf(String::isNotBlank)
            ?: previous.lastSchoolName.takeIf { previous.lastSchoolCode == code }.orEmpty()
        if (previous.lastSchoolCode == code && previous.lastSchoolName == displayName) return
        preferences().edit {
            putString(KEY_LAST_SCHOOL_CODE, code)
            putString(KEY_LAST_SCHOOL_NAME, displayName)
        }
        mutableState.update { it.copy(lastSchoolCode = code, lastSchoolName = displayName) }
    }

    fun reset() {
        preferences().edit {
            remove(KEY_NOTICE_BADGES)
            remove(KEY_START_TAB)
            remove(KEY_THEME_MODE)
            remove(KEY_SECURE_REENTRY)
        }
        mutableState.update { AppPreferenceState(lastSchoolCode = it.lastSchoolCode, lastSchoolName = it.lastSchoolName) }
    }

    private fun read(): AppPreferenceState {
        val values = preferences()
        return AppPreferenceState(
            showNoticeBadges = values.getBoolean(KEY_NOTICE_BADGES, true),
            startTab = values.getString(KEY_START_TAB, null)
                ?.let { runCatching { StartTabPreference.valueOf(it) }.getOrNull() }
                ?: StartTabPreference.HOME,
            themeMode = values.getString(KEY_THEME_MODE, null)
                ?.let { runCatching { ThemeModePreference.valueOf(it) }.getOrNull() }
                ?: ThemeModePreference.SYSTEM,
            secureReentry = values.getBoolean(KEY_SECURE_REENTRY, false),
            lastSchoolCode = values.getString(KEY_LAST_SCHOOL_CODE, "").orEmpty(),
            lastSchoolName = values.getString(KEY_LAST_SCHOOL_NAME, "").orEmpty(),
        )
    }

    private fun preferences() = sharedPreferences
}

package com.schooldb.mobile.privacy

import org.json.JSONArray
import org.json.JSONObject

internal data class ContactScopeDescription(val lines: List<String>, val valid: Boolean)

/** Resolve only against the server's current-school directory; never trust request prose. */
internal fun describeContactScope(selection: JSONObject, classes: JSONArray?): ContactScopeDescription {
    when (selection.optString("scope")) {
        "SCHOOL_WIDE" -> return ContactScopeDescription(listOf("Entire school"), true)
        "ASSIGNED_CLASSES" -> return ContactScopeDescription(listOf("Current assigned classes and sections only"), true)
        "SELECTED" -> Unit
        else -> return ContactScopeDescription(listOf("Scope unavailable — refresh before approval"), false)
    }
    fun ids(key: String): Set<String>? {
        val array = selection.optJSONArray(key) ?: return null
        val values = (0 until array.length()).map { array.opt(it) as? String ?: return null }
        return values.takeIf { rows -> rows.none(String::isBlank) }?.toSet()
    }
    val classIds = ids("classIds")
    val sectionIds = ids("sectionIds")
    val unavailable = ContactScopeDescription(listOf("Selected scope unavailable — refresh before approval"), false)
    if (classIds == null || sectionIds == null || classIds.isEmpty() && sectionIds.isEmpty()) return unavailable
    val resolvedClasses = mutableSetOf<String>()
    val resolvedSections = mutableSetOf<String>()
    val lines = mutableListOf<String>()
    for (index in 0 until (classes?.length() ?: 0)) {
        val klass = classes?.optJSONObject(index) ?: continue
        val classId = klass.optString("id")
        val className = klass.optString("name")
        if (className.isBlank()) continue
        if (classId in classIds) {
            resolvedClasses += classId
            lines += "$className · All sections"
        }
        val sections = klass.optJSONArray("sections") ?: continue
        for (sectionIndex in 0 until sections.length()) {
            val section = sections.optJSONObject(sectionIndex) ?: continue
            val sectionId = section.optString("id")
            val sectionName = section.optString("name")
            if (sectionId in sectionIds && sectionName.isNotBlank()) {
                resolvedSections += sectionId
                if (classId !in classIds) lines += "$className · Section $sectionName"
            }
        }
    }
    if (resolvedClasses != classIds || resolvedSections != sectionIds) return unavailable
    return ContactScopeDescription(lines.distinct(), true)
}

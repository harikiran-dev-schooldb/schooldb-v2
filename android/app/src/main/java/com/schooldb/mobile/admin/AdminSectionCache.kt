package com.schooldb.mobile.admin

/**
 * Bounded in-memory LRU cache for section query snapshots so revisiting an already-viewed
 * calendar date, filter chip, or page renders instantaneously (0 ms) without spinner flicker.
 */
internal class AdminSectionSnapshotCache(private val maxEntries: Int = 32) {
    private val entries = object : LinkedHashMap<String, AdminSectionState>(maxEntries, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, AdminSectionState>?): Boolean =
            size > maxEntries
    }

    @Synchronized
    fun get(key: String): AdminSectionState? = entries[key]

    @Synchronized
    fun put(key: String, state: AdminSectionState) {
        entries[key] = state
    }

    @Synchronized
    fun clear() {
        entries.clear()
    }

    @Synchronized
    fun clearSection(section: String) {
        val prefix = "$section|"
        entries.keys.removeAll { it.startsWith(prefix) }
    }

    companion object {
        fun buildKey(
            section: String,
            page: Int,
            query: String,
            period: String,
            classId: String,
            sectionId: String,
            gender: String,
            isRte: String,
            status: String,
            academicYearId: String,
            fromDate: String,
            toDate: String,
            calendarMonth: String,
        ): String = listOf(
            section,
            page.toString(),
            query.trim().lowercase(),
            period,
            classId,
            sectionId,
            gender,
            isRte,
            status,
            academicYearId,
            fromDate,
            toDate,
            calendarMonth,
        ).joinToString("|")
    }
}

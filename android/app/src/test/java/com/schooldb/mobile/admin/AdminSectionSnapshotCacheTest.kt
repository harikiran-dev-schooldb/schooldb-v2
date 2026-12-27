package com.schooldb.mobile.admin

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class AdminSectionSnapshotCacheTest {
    private fun snapshot(total: Int, section: String = "attendance") =
        AdminSectionState(total = total, loadedSection = section, loading = false)

    @Test
    fun returnsCachedSnapshotAndNormalizesQueryCase() {
        val cache = AdminSectionSnapshotCache(maxEntries = 4)
        val keyA = AdminSectionSnapshotCache.buildKey(
            section = "attendance", page = 1, query = "  PRE KG ", period = "",
            classId = "", sectionId = "", gender = "", isRte = "", status = "RANGE",
            academicYearId = "y1", fromDate = "2026-12-15", toDate = "2026-12-15", calendarMonth = "2026-12",
        )
        val keyB = AdminSectionSnapshotCache.buildKey(
            section = "attendance", page = 1, query = "pre kg", period = "",
            classId = "", sectionId = "", gender = "", isRte = "", status = "RANGE",
            academicYearId = "y1", fromDate = "2026-12-15", toDate = "2026-12-15", calendarMonth = "2026-12",
        )
        assertEquals(keyA, keyB)
        cache.put(keyA, snapshot(45))
        assertEquals(45, cache.get(keyB)?.total)
    }

    @Test
    fun evictsLeastRecentlyUsedEntriesWhenOverCapacity() {
        val cache = AdminSectionSnapshotCache(maxEntries = 2)
        cache.put("attendance|1", snapshot(1))
        cache.put("attendance|2", snapshot(2))
        // Touch entry 1 so entry 2 becomes least recently used.
        assertNotNull(cache.get("attendance|1"))
        cache.put("attendance|3", snapshot(3))

        assertNotNull(cache.get("attendance|1"))
        assertNull(cache.get("attendance|2"))
        assertNotNull(cache.get("attendance|3"))
    }

    @Test
    fun clearSectionRemovesOnlyMatchingSectionEntries() {
        val cache = AdminSectionSnapshotCache(maxEntries = 8)
        cache.put("attendance|1", snapshot(10, "attendance"))
        cache.put("leave|1", snapshot(2, "leave"))

        cache.clearSection("attendance")
        assertNull(cache.get("attendance|1"))
        assertEquals(2, cache.get("leave|1")?.total)
    }
}

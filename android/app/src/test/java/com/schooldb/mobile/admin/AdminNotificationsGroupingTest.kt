package com.schooldb.mobile.admin

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class AdminNotificationsGroupingTest {
    private fun notice(
        id: String,
        title: String,
        body: String,
        category: String,
        publishedAt: String = "2026-12-30T05:30:00.000Z",
        read: Boolean = false,
    ) = AdminNotification(
        id = id,
        title = title,
        body = body,
        category = category,
        priority = "NORMAL",
        target = "",
        publishedAt = publishedAt,
        read = read,
    )

    @Test
    fun filtersOutStudentOnlyAbsenceAlerts() {
        val rows = groupAdminNotificationsForDisplay(
            listOf(
                notice("a1", "Attendance alert", "You were marked absent today in PRE KG - A.", "ATTENDANCE"),
                notice("a2", "Attendance alert", "You were marked absent today in I - D.", "ATTENDANCE"),
                notice("n1", "Holiday notice", "School closed tomorrow.", "GENERAL"),
            ),
        )
        assertEquals(1, rows.size)
        assertTrue(rows.first() is AdminNotificationRow.Single)
        assertEquals("n1", rows.first().key)
    }

    @Test
    fun groupsClassAttendanceSummariesDayWiseWithTotals() {
        val rows = groupAdminNotificationsForDisplay(
            listOf(
                notice("s1", "X - C attendance completed", "48 students · 46 present · 1 absent · 1 late · 0 leave.", "ATTENDANCE_SUMMARY", "2026-12-30T06:00:00.000Z"),
                notice("s2", "X - A attendance completed", "52 students · 50 present · 0 absent · 0 late · 2 leave.", "ATTENDANCE_SUMMARY", "2026-12-30T05:00:00.000Z"),
                notice("s3", "IX - D attendance completed", "36 students · 36 present · 0 absent · 0 late · 0 leave.", "ATTENDANCE_SUMMARY", "2026-12-29T06:00:00.000Z"),
            ),
        )
        assertEquals(2, rows.size)
        val day1 = rows[0] as AdminNotificationRow.DailyAttendanceSummary
        assertEquals(2, day1.classesCount)
        assertEquals(100, day1.totalStudents)
        assertEquals(96, day1.present)
        assertEquals(1, day1.absent)
        assertEquals(1, day1.late)
        assertEquals(2, day1.leave)

        val day2 = rows[1] as AdminNotificationRow.DailyAttendanceSummary
        assertEquals(1, day2.classesCount)
        assertEquals(36, day2.totalStudents)
        assertEquals(36, day2.present)
    }
}

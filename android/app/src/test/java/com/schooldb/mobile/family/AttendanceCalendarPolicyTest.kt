package com.schooldb.mobile.family

import java.time.LocalDate
import java.time.YearMonth
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AttendanceCalendarPolicyTest {
    private fun record(id: String, date: String, status: String) =
        FamilyAttendanceRecord(id, date, "DAILY", null, status, null)

    @Test
    fun sundayFirstCalendarIncludesEveryDateAndHandlesLeapYears() {
        val weeks = attendanceCalendarWeeks(YearMonth.of(2024, 2), emptyList())
        assertTrue(weeks.all { it.size == 7 })
        assertTrue(weeks.first().take(4).all { it == null })
        val dates = weeks.flatten().filterNotNull()
        assertEquals(29, dates.size)
        assertEquals(LocalDate.of(2024, 2, 29), dates.last().date)
        assertTrue(dates.all { it.primary == AttendanceDayStatus.UNRECORDED })
        assertNull(weeks.last().last())
    }

    @Test
    fun statusColorsUseRecordedAttendanceOnlyAndPreserveEverySession() {
        val records = listOf(
            record("p", "2026-12-01", "PRESENT"),
            record("l", "2026-12-02T00:00:00.000Z", "LATE"),
            record("v", "2026-12-03", "LEAVE"),
            record("a", "2026-12-04", "ABSENT"),
            record("p2", "2026-12-04", "PRESENT"),
            record("other-month", "2026-11-30", "ABSENT"),
            record("invalid", "not a date", "ABSENT"),
            record("unknown", "2026-12-06", "OTHER"),
        )
        val days = attendanceCalendarWeeks(YearMonth.of(2026, 12), records).flatten().filterNotNull()
        assertEquals(AttendanceDayStatus.PRESENT, days[0].primary)
        assertEquals(AttendanceDayStatus.LATE, days[1].primary)
        assertEquals(AttendanceDayStatus.LEAVE, days[2].primary)
        assertEquals(AttendanceDayStatus.ABSENT, days[3].primary)
        assertEquals(listOf("a", "p2"), days[3].records.map { it.id })
        assertEquals(2, days[3].statuses.size)
        assertEquals(AttendanceDayStatus.UNRECORDED, days[4].primary)
        assertEquals(AttendanceDayStatus.UNKNOWN, days[5].primary)
        assertEquals(6, days.sumOf { it.records.size })
    }
}

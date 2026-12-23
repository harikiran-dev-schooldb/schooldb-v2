package com.schooldb.mobile.teacher

import org.junit.Assert.*
import org.junit.Test

class AttendanceFilterTest {
    private val rows = listOf(
        StudentAttendance("a", 1, "001", "Asha Rao", AttendanceStatus.PRESENT),
        StudentAttendance("b", 2, "002", "Ravi Kumar", AttendanceStatus.ABSENT),
    )
    @Test fun filtersByNameAndStatus() {
        assertEquals(listOf(rows[1]), filterAttendanceStudents(rows, "ravi", "ABSENT"))
        assertEquals(listOf(rows[1]), filterAttendanceStudents(rows, "", "EXCEPTIONS"))
        assertTrue(filterAttendanceStudents(rows, "ravi", "PRESENT").isEmpty())
    }
    @Test fun rollAndAdmissionSearchDoNotModifyRoster() {
        assertEquals(listOf(rows[1]), filterAttendanceStudents(rows, "2", "ALL"))
        assertEquals(listOf(rows[0]), filterAttendanceStudents(rows, "001", "ALL"))
        assertEquals(rows, filterAttendanceStudents(rows, "", "ALL"))
    }
}

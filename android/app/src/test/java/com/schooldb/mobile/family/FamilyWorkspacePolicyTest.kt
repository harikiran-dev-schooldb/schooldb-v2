package com.schooldb.mobile.family

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class FamilyWorkspacePolicyTest {
    @Test
    fun onlyInYearAttendanceMonthChangesCanKeepTheVisibleCalendar() {
        val attendance = FamilyWorkspaceQuery(view = "ATTENDANCE", year = "year", month = "2026-12")
        assertTrue(attendance.changesOnlyAttendanceMonth(attendance.withFilter("month", "2026-11")))
        assertFalse(attendance.changesOnlyAttendanceMonth(attendance))
        assertFalse(attendance.changesOnlyAttendanceMonth(attendance.forYear("another-year")))
        assertFalse(attendance.changesOnlyAttendanceMonth(attendance.forView("RESULTS")))
    }

    @Test
    fun sectionChangesDoNotCarryAnotherSectionsFilters() {
        val query = FamilyWorkspaceQuery(view = "ATTENDANCE", year = "year", month = "2026-12", page = 4)
        val results = query.forView("RESULTS")
        assertEquals("RESULTS", results.view)
        assertNull(results.year)
        assertNull(results.month)
        assertNull(results.exam)
        assertEquals(1, results.page)
        assertEquals(query, query.forView("ATTENDANCE"))
        assertEquals("BORROWED", results.forView("LIBRARY").status)
    }

    @Test
    fun yearAndPeriodChangesResetDependentFiltersAndPage() {
        val query = FamilyWorkspaceQuery(view = "EXAMS", year = "old", exam = "fa1", month = "2026-07", subject = "math", page = 3)
        val changed = query.forYear("new")
        assertEquals("new", changed.year)
        assertNull(changed.exam)
        assertNull(changed.month)
        assertNull(changed.subject)
        assertEquals(1, changed.page)
        val calendar = FamilyWorkspaceQuery(view = "CALENDAR", category = "HOLIDAY", page = 2).withFilter("period", "PAST")
        assertEquals("PAST", calendar.period)
        assertNull(calendar.category)
        assertEquals(1, calendar.page)
        assertNull(query.withFilter("subject", "ALL").subject)
    }

    @Test
    fun examsAndReportCardsHaveTheirOwnDestinations() {
        assertEquals("EXAMS", familyWorkspaceView("MORE", "EXAMS"))
        assertEquals("REPORT_CARD", familyWorkspaceView("MORE", "REPORT_CARD"))
        assertEquals("ATTENDANCE", familyWorkspaceView("ATTENDANCE", "MENU"))
        assertEquals("FEES", familyWorkspaceView("FEES", "MENU"))
        assertEquals("HOME", familyWorkspaceView("MORE", "MENU"))
    }

    @Test
    fun learningTabMapsSubsectionsToScopedBackendViews() {
        assertEquals("HOMEWORK", familyWorkspaceView("LEARNING", "MENU", "HOMEWORK"))
        assertEquals("RESULTS", familyWorkspaceView("LEARNING", "MENU", "RESULTS"))
        assertEquals("TIMETABLE", familyWorkspaceView("LEARNING", "MENU", "TIMETABLE"))
        assertEquals("EXAMS", familyWorkspaceView("LEARNING", "MENU", "EXAMS"))
        assertEquals("HOME", familyWorkspaceView("LEARNING", "MENU", "COURSES"))
    }

    @Test
    fun formatLastUpdatedHandlesMissingRecentAndOlderTimestamps() {
        val base = 1_767_160_800_000L // fixed epoch millis
        assertNull(formatLastUpdated(null, base))
        assertNull(formatLastUpdated(0L, base))
        assertEquals("Updated just now", formatLastUpdated(base - 10_000L, base))
        assertEquals("Updated 5 min ago", formatLastUpdated(base - 5 * 60_000L, base))
        assertTrue(formatLastUpdated(base - 120 * 60_000L, base)?.startsWith("Updated ") == true)
    }

    @Test
    fun familyDetailsForStudentPreventsStaleChildDataLeakage() {
        val dummyDetails = FamilyStudentDetails(
            attendanceAcademicYears = emptyList(),
            selectedAttendanceAcademicYearId = null,
            attendance = null,
            homework = emptyList(),
            fees = FamilyFeeDetails(0.0, 0.0, 0.0, emptyList(), emptyList()),
            results = emptyList(),
            yearlyPerformance = null,
            timetable = emptyList(),
            leaveRequests = emptyList(),
            calendarEvents = emptyList(),
            transport = null,
            libraryLoans = emptyList(),
            documents = emptyList(),
        )
        assertNull(familyDetailsForStudent("child-b", "child-a", dummyDetails))
        assertNull(familyDetailsForStudent(null, "child-a", dummyDetails))
        assertEquals(dummyDetails, familyDetailsForStudent("child-a", "child-a", dummyDetails))
    }

    @Test
    fun invalidatedRequestsCannotReplaceCurrentAccountDetails() {
        val tracker = DetailsRequestTracker()
        val old = tracker.next()
        val current = tracker.next()
        assertFalse(tracker.isCurrent(old))
        assertTrue(tracker.isCurrent(current))
    }
}

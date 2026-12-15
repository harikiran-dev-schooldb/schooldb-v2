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
        assertEquals("HOME", familyWorkspaceView("MORE", "MENU"))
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

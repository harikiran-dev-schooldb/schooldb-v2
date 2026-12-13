package com.schooldb.mobile.family

import java.time.LocalDate
import org.junit.Assert.*
import org.junit.Test

class StudentWebDashboardTest {
    private val today = LocalDate.parse("2026-12-13")

    @Test fun greetingFollowsSchoolTimeBoundaries() {
        assertEquals("Good morning", studentDayGreeting(11))
        assertEquals("Good afternoon", studentDayGreeting(12))
        assertEquals("Good afternoon", studentDayGreeting(16))
        assertEquals("Good evening", studentDayGreeting(17))
    }

    @Test fun agendaShowsOnlyCurrentStudentItems() {
        val agenda = FamilyAgenda("2026-12-13", "2026-12-19", 5, listOf(
            FamilyAgendaItem("exam", "Math", "2026-12-13", "EXAM"),
            FamilyAgendaItem("homework", "English", "2026-12-19", "HOMEWORK"),
            FamilyAgendaItem("event", "School event", "2026-12-14", "EVENT"),
            FamilyAgendaItem("fee", "Fees", "2026-12-14", "FEE"),
            FamilyAgendaItem("later", "Later exam", "2026-12-20", "EXAM"),
        ))
        assertEquals(listOf("exam", "homework", "event"), studentCurrentAgenda(agenda, today)?.map { it.id })
        assertNull(studentCurrentAgenda(agenda, today.plusDays(1)))
        assertNull(studentCurrentAgenda(null, today))
    }

    @Test fun nextExamUsesCalendarNotPublishedResultDates() {
        fun event(id: String, category: String, day: String) =
            FamilyCalendarEvent(id, id, null, category, day, day, "")
        val rows = listOf(event("later", "EXAM", "2026-12-20"),
            event("holiday", "HOLIDAY", "2026-12-13"),
            event("past", "EXAM", "2026-12-12"),
            event("next", "EXAM", "2026-12-14"))
        assertEquals("next", studentNextExam(rows, today)?.id)
        assertNull(studentNextExam(rows, today.plusDays(8)))
    }
}

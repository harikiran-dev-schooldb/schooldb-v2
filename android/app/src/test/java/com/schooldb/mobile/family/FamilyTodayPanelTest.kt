package com.schooldb.mobile.family

import java.time.LocalDate
import org.junit.Assert.*
import org.junit.Test

class FamilyTodayPanelTest {
    @Test fun homeworkUsesActualDueDate() {
        val day = LocalDate.parse("2026-11-30")
        val items = listOf(
            FamilyHomeworkDetails("1", "Math", null, "Math", "2026-11-29", "2026-11-30T00:00:00Z"),
            FamilyHomeworkDetails("2", "English", null, "English", "2026-11-29", null)
        )
        assertEquals(listOf("1"), homeworkDueOn(items, day).map { it.id })
    }
    @Test fun timetableIsSortedForSelectedDay() {
        val day = LocalDate.parse("2026-11-30")
        fun entry(id:String, weekday:String, order:Int) = FamilyTimetableEntry(id,weekday,"Period",order,"09:00","09:40","Math","Teacher")
        val rows = listOf(entry("2","MONDAY",2),entry("1","monday",1),entry("3","TUESDAY",1))
        assertEquals(listOf("1","2"), classesOn(rows,day).map { it.id })
    }
}

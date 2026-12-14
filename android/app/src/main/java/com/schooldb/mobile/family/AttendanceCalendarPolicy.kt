package com.schooldb.mobile.family

import java.time.LocalDate
import java.time.YearMonth
import java.util.Locale

internal enum class AttendanceDayStatus(val label: String, val marker: String) {
    PRESENT("Present", "P"),
    ABSENT("Absent", "A"),
    LEAVE("Leave", "LV"),
    LATE("Late", "LT"),
    UNKNOWN("Other status", "?"),
    UNRECORDED("Not recorded", "–"),
}

internal data class AttendanceCalendarDay(
    val date: LocalDate,
    val records: List<FamilyAttendanceRecord>,
) {
    val statuses: List<AttendanceDayStatus> get() = records.map { record ->
        when (record.status.uppercase(Locale.ROOT)) {
            "PRESENT" -> AttendanceDayStatus.PRESENT
            "ABSENT" -> AttendanceDayStatus.ABSENT
            "LEAVE" -> AttendanceDayStatus.LEAVE
            "LATE" -> AttendanceDayStatus.LATE
            else -> AttendanceDayStatus.UNKNOWN
        }
    }.distinct()

    // Highlight the most important exception, while the detail view retains
    // every session and the cell indicates when the day has mixed statuses.
    val primary: AttendanceDayStatus get() =
        listOf(AttendanceDayStatus.ABSENT, AttendanceDayStatus.LATE, AttendanceDayStatus.LEAVE,
            AttendanceDayStatus.UNKNOWN, AttendanceDayStatus.PRESENT)
            .firstOrNull { it in statuses } ?: AttendanceDayStatus.UNRECORDED
}

internal fun attendanceCalendarWeeks(month: YearMonth, records: List<FamilyAttendanceRecord>): List<List<AttendanceCalendarDay?>> {
    val byDate = records.mapNotNull { record ->
        runCatching { LocalDate.parse(record.date.take(10)) }.getOrNull()
            ?.takeIf { YearMonth.from(it) == month }?.let { it to record }
    }.groupBy({ it.first }, { it.second })
    val first = month.atDay(1)
    val leading = first.dayOfWeek.value % 7 // Sunday-first
    val cells = MutableList<AttendanceCalendarDay?>(leading) { null }
    for (number in 1..month.lengthOfMonth()) {
        val date = month.atDay(number)
        cells.add(AttendanceCalendarDay(date, byDate[date].orEmpty()))
    }
    while (cells.size % 7 != 0) cells.add(null)
    return cells.chunked(7)
}

package com.schooldb.mobile.family

import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId

internal data class FamilyWorkspaceQuery(
    val view: String = "HOME",
    val year: String? = null,
    val month: String? = null,
    val exam: String? = null,
    val status: String = "ALL",
    val subject: String? = null,
    val type: String? = null,
    val category: String? = null,
    val period: String = "UPCOMING",
    val page: Int = 1,
    val homework: String? = null,
) {
    fun changesOnlyAttendanceMonth(next: FamilyWorkspaceQuery): Boolean =
        view == "ATTENDANCE" && month != next.month && copy(month = next.month) == next

    fun forView(next: String) = if (view == next) this else FamilyWorkspaceQuery(
        view = next, status = if (next == "LIBRARY") "BORROWED" else "ALL",
    )
    fun forYear(value: String) = copy(year = value, month = null, exam = null, subject = null, page = 1)
    fun withFilter(name: String, value: String) = when (name) {
        "homework" -> copy(homework = value.takeIf(String::isNotBlank), status = "ALL", subject = null, page = 1)
        "month" -> copy(month = value, page = 1)
        "exam" -> copy(exam = value, page = 1)
        "status" -> copy(status = value, page = 1)
        "subject" -> copy(subject = value.takeUnless { it == "ALL" }, page = 1)
        "type" -> copy(type = value.takeUnless { it == "ALL" }, page = 1)
        "category" -> copy(category = value.takeUnless { it == "ALL" }, page = 1)
        "period" -> copy(period = value, category = null, page = 1)
        else -> this
    }
}

internal fun familyWorkspaceView(tab: String, more: String, learning: String = "HOMEWORK"): String = when (tab) {
    "ATTENDANCE", "HOMEWORK", "RESULTS", "FEES" -> tab
    "LEARNING" -> when (learning) {
        "HOMEWORK", "RESULTS", "TIMETABLE", "EXAMS", "REPORT_CARD" -> learning
        "COURSES" -> "HOME"
        else -> "HOMEWORK"
    }
    "MORE" -> when (more) {
        "EXAMS", "REPORT_CARD", "TIMETABLE", "FEES", "LEAVE", "CALENDAR", "TRANSPORT", "LIBRARY", "DOCUMENTS" -> more
        else -> "HOME"
    }
    else -> "HOME"
}

internal fun familySchoolMonth() = YearMonth.from(LocalDate.now(ZoneId.of("Asia/Kolkata")))

/** Friendly relative update string in IST; returns null when no fetch timestamp exists. */
internal fun formatLastUpdated(updatedAtMillis: Long?, nowMillis: Long = System.currentTimeMillis()): String? {
    if (updatedAtMillis == null || updatedAtMillis <= 0L) return null
    val elapsedMinutes = ((nowMillis - updatedAtMillis).coerceAtLeast(0L)) / 60_000L
    return when {
        elapsedMinutes < 1L -> "Updated just now"
        elapsedMinutes < 60L -> "Updated $elapsedMinutes min ago"
        else -> {
            val time = java.time.Instant.ofEpochMilli(updatedAtMillis)
                .atZone(ZoneId.of("Asia/Kolkata"))
                .format(java.time.format.DateTimeFormatter.ofPattern("h:mm a", java.util.Locale.ENGLISH))
            "Updated $time"
        }
    }
}

/** Pure scoping check ensuring cached details belong strictly to the currently selected child. */
internal fun familyDetailsForStudent(
    selectedStudentId: String?,
    detailsStudentId: String?,
    details: FamilyStudentDetails?,
): FamilyStudentDetails? =
    if (selectedStudentId != null && selectedStudentId == detailsStudentId) details else null

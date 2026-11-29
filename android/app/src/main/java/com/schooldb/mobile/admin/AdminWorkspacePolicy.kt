package com.schooldb.mobile.admin

internal fun adminToolModule(destination: String): String = when(destination) {
    "admissions" -> "ADMISSIONS"
    "queries", "workflows" -> "SUPPORT"
    "students" -> "STUDENTS"
    "teachers", "classes" -> "ACADEMICS"
    "attendance" -> "ATTENDANCE"
    "homework", "exams" -> "LEARNING"
    "fees", "fee-collection" -> "FEES"
    "leave", "calendar" -> "CALENDAR"
    "timetable" -> "TIMETABLE"
    "announcements" -> "COMMUNICATION"
    "library" -> "LIBRARY"
    "transport" -> "TRANSPORT"
    "inventory" -> "INVENTORY"
    "birthdays" -> "STUDENT_RECORDS"
    else -> ""
}


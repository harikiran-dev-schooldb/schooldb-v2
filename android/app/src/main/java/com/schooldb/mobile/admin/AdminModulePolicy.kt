package com.schooldb.mobile.admin

internal fun adminSectionModule(section: String): String? = when (section) {
    "students" -> "STUDENTS"
    "teachers", "classes" -> "ACADEMICS"
    "attendance" -> "ATTENDANCE"
    "fees", "fee-collection" -> "FEES"
    "leave", "calendar" -> "CALENDAR"
    "queries", "workflows" -> "SUPPORT"
    "timetable" -> "TIMETABLE"
    "exams", "homework" -> "LEARNING"
    "announcements" -> "COMMUNICATION"
    "admissions" -> "ADMISSIONS"
    "library" -> "LIBRARY"
    "transport" -> "TRANSPORT"
    "inventory" -> "INVENTORY"
    "birthdays" -> "STUDENT_RECORDS"
    "staff" -> "STAFF"
    "visitors", "health", "pickup", "maintenance" -> "FRONT_OFFICE"
    else -> null
}

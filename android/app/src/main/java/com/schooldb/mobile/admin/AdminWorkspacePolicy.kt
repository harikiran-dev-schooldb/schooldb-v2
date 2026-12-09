package com.schooldb.mobile.admin

internal fun adminToolAllowed(destination: String, modules: Collection<String>, administrator: Boolean): Boolean {
    val required = when (destination) {
        "admissions" -> setOf("ADMISSIONS")
        "queries", "workflows" -> setOf("SUPPORT")
        "students" -> setOf("STUDENTS")
        "teachers" -> setOf("ACADEMICS", "STAFF")
        "classes" -> setOf("ACADEMICS", "ACADEMIC_SETUP")
        "attendance" -> setOf("ATTENDANCE")
        "homework", "exams" -> setOf("LEARNING")
        "fees", "fee-collection" -> setOf("FEES")
        "leave", "calendar" -> setOf("CALENDAR")
        "timetable" -> setOf("TIMETABLE")
        "announcements" -> setOf("COMMUNICATION")
        "library" -> setOf("LIBRARY")
        "transport" -> setOf("TRANSPORT")
        "inventory" -> setOf("INVENTORY")
        "birthdays" -> setOf("STUDENT_RECORDS")
        "staff" -> setOf("STAFF")
        "visitors", "health", "pickup", "maintenance" -> setOf("FRONT_OFFICE")
        "command-centre" -> if (administrator) setOf("SUPPORT", "CALENDAR", "ADMISSIONS", "COMMUNICATION") else emptySet()
        else -> emptySet()
    }
    return required.any { it in modules }
}

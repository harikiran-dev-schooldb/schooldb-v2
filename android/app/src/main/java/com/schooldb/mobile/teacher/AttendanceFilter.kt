package com.schooldb.mobile.teacher

internal fun filterAttendanceStudents(students: List<StudentAttendance>, search: String, filter: String): List<StudentAttendance> {
    val term = search.trim()
    return students.filter { student ->
        (filter == "ALL" ||
            (filter == "EXCEPTIONS" && student.status != AttendanceStatus.PRESENT) ||
            student.status.name == filter) &&
            (term.isEmpty() || student.fullName.contains(term, ignoreCase = true) ||
                student.admissionNo.contains(term, ignoreCase = true) || student.rollNo.toString() == term)
    }
}

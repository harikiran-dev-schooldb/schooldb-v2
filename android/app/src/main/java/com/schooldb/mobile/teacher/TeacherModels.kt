package com.schooldb.mobile.teacher

data class MobileContext(
    val userName: String,
    val schoolName: String,
    val schoolLogoUrl: String?,
    val schoolSlug: String,
    val role: String,
    val imageUrl: String?,
    val canUnlockAttendance: Boolean = false,
    val teacherAccess: TeacherAccess = TeacherAccess(),
    val staffModules: Set<String> = emptySet(),
    val staffManagedModules: Set<String> = emptySet(),
)

data class TeacherAccess(
    val students: Boolean = false,
    val fees: Boolean = false,
    val results: Boolean = false,
    val timetable: Boolean = false,
    val attendance: Boolean = false,
    val homework: Boolean = false,
    val exams: Boolean = false,
    val marksEntry: Boolean = false,
) {
    companion object {
        /** Preserve the pre-permission Android experience during a staged backend rollout. */
        fun legacyEnabled() = TeacherAccess(
            students = true,
            fees = true,
            results = true,
            timetable = true,
            attendance = true,
            homework = true,
            exams = true,
            marksEntry = true,
        )
    }
}

data class TeacherDashboard(
    val teacherName: String,
    val schoolName: String,
    val date: String,
    val day: String,
    val academicYearName: String?,
    val attendanceMode: String?,
    val teacherAccess: TeacherAccess? = null,
    val periods: List<TeachingPeriod>,
    val dailyTargets: List<DailyAttendanceTarget>,
    val studentGroups: List<TeacherStudentGroup>,
    val upcoming: UpcomingClasses?,
)

data class DailyAttendanceTarget(
    val academicYearId: String,
    val classId: String,
    val sectionId: String,
    val className: String,
    val sectionName: String,
    val date: String,
    val sessionType: String,
    val attendanceSessionId: String?,
    val attendanceCount: Int,
    val attendanceLocked: Boolean,
)

data class UpcomingClasses(
    val date: String,
    val day: String,
    val periods: List<TeachingPeriod>,
)

data class TeachingPeriod(
    val timetableId: String,
    val academicYearId: String,
    val classId: String,
    val sectionId: String,
    val periodName: String,
    val startTime: String,
    val endTime: String,
    val subjectName: String,
    val className: String,
    val sectionName: String,
    val date: String,
    val attendanceSessionId: String?,
    val attendanceCount: Int,
    val attendanceLocked: Boolean,
)

enum class AttendanceStatus { PRESENT, ABSENT, LATE, LEAVE }

data class StudentAttendance(
    val studentId: String,
    val rollNo: Int,
    val admissionNo: String,
    val fullName: String,
    val status: AttendanceStatus,
)

data class AttendanceUnlockRequest(
    val id: String,
    val sessionId: String,
    val makerName: String,
    val requestNote: String,
    val status: String,
    val createdAt: String,
)

data class AttendanceSheet(
    val sessionId: String,
    val title: String,
    val subtitle: String,
    val students: List<StudentAttendance>,
    val locked: Boolean = false,
    val unlockRequest: AttendanceUnlockRequest? = null,
)

data class AttendanceHistoryItem(
    val sessionId: String,
    val date: String,
    val sessionType: String,
    val classId: String,
    val className: String,
    val sectionId: String,
    val sectionName: String,
    val teacherName: String?,
    val subjectName: String?,
    val periodName: String?,
    val totalStudents: Int,
    val present: Int,
    val absent: Int,
    val late: Int,
    val leave: Int,
    val locked: Boolean,
)

data class TeacherUiState(
    val context: MobileContext? = null,
    val dashboard: TeacherDashboard? = null,
    val attendanceSheet: AttendanceSheet? = null,
    val selectedAttendanceDate: String? = null,
    val historyItems: List<AttendanceHistoryItem> = emptyList(),
    val historyLoading: Boolean = false,
    val historyError: String? = null,
    val loading: Boolean = true,
    val saving: Boolean = false,
    val message: String? = null,
    val error: String? = null,
)

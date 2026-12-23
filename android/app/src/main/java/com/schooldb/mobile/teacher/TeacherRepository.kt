package com.schooldb.mobile.teacher

import com.schooldb.mobile.network.AuthenticatedApiClient
import org.json.JSONArray
import org.json.JSONObject

class TeacherRepository(
    private val api: AuthenticatedApiClient = AuthenticatedApiClient(),
) {
    companion object {
        private const val DASHBOARD_CACHE_MILLIS = 2 * 60 * 1000L
        private const val CONTEXT_CACHE_MILLIS = 60 * 1000L
    }

    private fun JSONObject.optNullableString(key: String): String? =
        if (isNull(key)) null else optString(key).takeIf { it.isNotBlank() }

    suspend fun context(forceRefresh: Boolean = false): MobileContext {
        val data = api.get(
            "api/v1/mobile/context?access=v1",
            cacheTtlMillis = CONTEXT_CACHE_MILLIS,
            forceRefresh = forceRefresh,
            useStaleCacheOnFailure = true,
        )
        val access = data.optJSONObject("teacherAccess")
        return MobileContext(
            userName = data.optString("userName", "SchoolDB user"),
            schoolName = data.optString("schoolName", "SchoolDB"),
            schoolLogoUrl = data.optNullableString("schoolLogoUrl"),
            schoolSlug = data.optString("schoolSlug"),
            role = data.optString("role", "UNKNOWN"),
            imageUrl = data.optNullableString("imageUrl"),
            canUnlockAttendance = data.optJSONObject("permissions")
                ?.optBoolean("canUnlockAttendance") == true,
            teacherAccess = access?.toTeacherAccess() ?: TeacherAccess.legacyEnabled(),
            staffModules = data.optJSONArray("staffModules")?.let { modules ->
                buildSet {
                    repeat(modules.length()) { index -> add(modules.optString(index)) }
                }
            } ?: emptySet(),
            staffManagedModules = data.optJSONArray("staffManagedModules")?.let { modules ->
                buildSet {
                    repeat(modules.length()) { index -> add(modules.optString(index)) }
                }
            } ?: emptySet(),
        )
    }

    suspend fun dashboard(forceRefresh: Boolean = false): TeacherDashboard {
        val data = api.get(
            "api/v1/mobile/teacher/dashboard",
            cacheTtlMillis = DASHBOARD_CACHE_MILLIS,
            forceRefresh = forceRefresh,
            useStaleCacheOnFailure = true,
        )
        val periods = data.getJSONArray("periods").toTeachingPeriods()
        val upcoming = data.optJSONObject("upcoming")?.let { item ->
            UpcomingClasses(
                date = item.getString("date"),
                day = item.getString("day"),
                periods = item.getJSONArray("periods").toTeachingPeriods(),
            )
        }
        val date = data.getString("date")
        val dailyTargetsJson = data.optJSONArray("dailyTargets") ?: JSONArray()
        val dailyTargets = buildList {
            repeat(dailyTargetsJson.length()) { index ->
                val item = dailyTargetsJson.getJSONObject(index)
                add(
                    DailyAttendanceTarget(
                        academicYearId = item.getString("academicYearId"),
                        classId = item.getString("classId"),
                        sectionId = item.getString("sectionId"),
                        className = item.getString("className"),
                        sectionName = item.getString("sectionName"),
                        date = date,
                        sessionType = item.optString("attendanceSessionType", "DAILY"),
                        attendanceSessionId = item.optNullableString("attendanceSessionId"),
                        attendanceCount = item.optInt("attendanceCount"),
                        attendanceLocked = item.optBoolean("attendanceLocked"),
                    ),
                )
            }
        }

        val studentGroupsJson = data.optJSONArray("studentGroups") ?: JSONArray()
        val studentGroups = buildList {
            repeat(studentGroupsJson.length()) { groupIndex ->
                val group = studentGroupsJson.getJSONObject(groupIndex)
                val studentsJson = group.optJSONArray("students") ?: JSONArray()
                val students = buildList {
                    repeat(studentsJson.length()) { studentIndex ->
                        val item = studentsJson.getJSONObject(studentIndex)
                        add(
                            TeacherStudent(
                                studentId = item.getString("studentId"),
                                enrollmentId = item.getString("enrollmentId"),
                                admissionNo = item.optString("admissionNo"),
                                fullName = item.optString("fullName", "Student"),
                                rollNo = if (item.isNull("rollNo")) null else item.optInt("rollNo"),
                                imageUrl = item.optNullableString("imageUrl"),
                                status = item.optString("status", "ACTIVE"),
                                mobileNumber = if (item.optBoolean("contactPrivacyPreview")) null else item.optNullableString("mobileNumber"),
                                contactPrivacyPreview = item.optBoolean("contactPrivacyPreview"),
                                dateOfBirth = item.optNullableString("dateOfBirth"),
                                parentName = item.optNullableString("parentName"),
                            ),
                        )
                    }
                }

                add(
                    TeacherStudentGroup(
                        academicYearId = group.getString("academicYearId"),
                        classId = group.getString("classId"),
                        sectionId = group.getString("sectionId"),
                        className = group.getString("className"),
                        sectionName = group.getString("sectionName"),
                        students = students,
                    ),
                )
            }
        }

        return TeacherDashboard(
            teacherName = data.optString("teacherName", "Teacher"),
            schoolName = data.optString("schoolName", "SchoolDB"),
            date = date,
            day = data.getString("day"),
            academicYearName = data.optNullableString("academicYearName"),
            attendanceMode = data.optNullableString("attendanceMode"),
            teacherAccess = data.optJSONObject("teacherAccess")?.toTeacherAccess(),
            periods = periods,
            dailyTargets = dailyTargets,
            studentGroups = studentGroups,
            upcoming = upcoming,
        )
    }

    private fun JSONObject.toTeacherAccess() = TeacherAccess(
        students = optBoolean("students"),
        fees = optBoolean("fees"),
        results = optBoolean("results"),
        timetable = optBoolean("timetable"),
        attendance = optBoolean("attendance"),
        homework = optBoolean("homework"),
        exams = optBoolean("exams"),
        marksEntry = optBoolean("marksEntry"),
    )

    suspend fun openSessionById(
        sessionId: String,
        title: String,
        subtitle: String,
        fallbackLocked: Boolean = false,
    ): AttendanceSheet {
        val data = api.get("api/v1/attendance/session/$sessionId")
        val locked = data.optJSONObject("session")?.optBoolean("locked", fallbackLocked) ?: fallbackLocked
        val unlockRequest = data.optJSONObject("unlockRequest")?.takeIf { it.optString("id").isNotBlank() }?.let { req ->
            AttendanceUnlockRequest(
                id = req.getString("id"),
                sessionId = req.optString("sessionId", sessionId),
                makerName = req.optString("makerName", "Teacher"),
                requestNote = req.optNullableString("requestNote").orEmpty(),
                status = req.optString("status", "PENDING"),
                createdAt = req.optNullableString("createdAt").orEmpty(),
            )
        }
        val studentsJson = data.getJSONArray("students")
        val students = buildList {
            repeat(studentsJson.length()) { index ->
                val item = studentsJson.getJSONObject(index)
                add(
                    StudentAttendance(
                        studentId = item.getString("studentId"),
                        rollNo = item.optInt("rollNo"),
                        admissionNo = item.optString("admissionNo"),
                        fullName = item.getString("fullName"),
                        status = runCatching {
                            AttendanceStatus.valueOf(item.optString("status", "PRESENT"))
                        }.getOrDefault(AttendanceStatus.PRESENT),
                    ),
                )
            }
        }
        return AttendanceSheet(
            sessionId = sessionId,
            title = title,
            subtitle = subtitle,
            students = students,
            locked = locked,
            unlockRequest = unlockRequest,
        )
    }

    suspend fun requestUnlock(sessionId: String, note: String): AttendanceUnlockRequest {
        val data = api.post(
            "api/v1/attendance/session/$sessionId/unlock-request",
            JSONObject().put("note", note.trim()),
        )
        return AttendanceUnlockRequest(
            id = data.getString("id"),
            sessionId = data.optString("sessionId", sessionId),
            makerName = data.optString("makerName", "Teacher"),
            requestNote = data.optNullableString("requestNote").orEmpty(),
            status = data.optString("status", "PENDING"),
            createdAt = data.optNullableString("createdAt").orEmpty(),
        )
    }

    suspend fun openAttendance(period: TeachingPeriod): AttendanceSheet {
        val sessionId = period.attendanceSessionId ?: createSession(period)
        return openSessionById(
            sessionId = sessionId,
            title = period.subjectName,
            subtitle = "${period.className} · Section ${period.sectionName} · ${period.date}",
            fallbackLocked = period.attendanceLocked,
        )
    }

    suspend fun openDailyAttendance(target: DailyAttendanceTarget): AttendanceSheet {
        val sessionId = target.attendanceSessionId ?: createDailySession(target)
        return openSessionById(
            sessionId = sessionId,
            title = when (target.sessionType) {
                "MORNING" -> "Morning attendance"
                "AFTERNOON" -> "Afternoon attendance"
                else -> "Daily attendance"
            },
            subtitle = "${target.className} · Section ${target.sectionName} · ${target.date}",
            fallbackLocked = target.attendanceLocked,
        )
    }

    suspend fun historyByDate(
        date: String,
        classTeacherScopes: Set<Pair<String, String>>,
        teacherName: String,
    ): List<AttendanceHistoryItem> {
        val data = api.get("api/v1/attendance/history?date=$date&page=1&pageSize=100")
        val rows = data.optJSONArray("data") ?: JSONArray()
        return buildList {
            repeat(rows.length()) { index ->
                val item = rows.getJSONObject(index)
                val classId = item.getString("classId")
                val sectionId = item.getString("sectionId")
                val sessionType = item.optString("sessionType", "DAILY")
                val rowTeacher = item.optNullableString("teacherName")
                val allowed = if (sessionType == "PERIOD") {
                    rowTeacher != null && rowTeacher.equals(teacherName, ignoreCase = true)
                } else {
                    (classId to sectionId) in classTeacherScopes
                }
                if (!allowed) return@repeat
                add(
                    AttendanceHistoryItem(
                        sessionId = item.getString("id"),
                        date = item.optString("attendanceDate").take(10).ifBlank { date },
                        sessionType = sessionType,
                        classId = classId,
                        className = item.optString("className"),
                        sectionId = sectionId,
                        sectionName = item.optString("sectionName"),
                        teacherName = rowTeacher,
                        subjectName = item.optNullableString("subjectName"),
                        periodName = item.optNullableString("periodName"),
                        totalStudents = item.optInt("totalStudents"),
                        present = item.optInt("present"),
                        absent = item.optInt("absent"),
                        late = item.optInt("late"),
                        leave = item.optInt("leave"),
                        locked = item.optBoolean("completed"),
                    ),
                )
            }
        }
    }

    suspend fun saveAttendance(sheet: AttendanceSheet, finalize: Boolean = false): Boolean {
        val rows = JSONArray()
        sheet.students.forEach { student ->
            rows.put(
                JSONObject()
                    .put("studentId", student.studentId)
                    .put("status", student.status.name),
            )
        }
        return api.postOrQueue(
            "api/v1/attendance",
            JSONObject()
                .put("sessionId", sheet.sessionId)
                .put("finalize", finalize)
                .put("attendance", rows),
        )
    }

    suspend fun saveAndLockAttendance(sheet: AttendanceSheet): Boolean =
        saveAttendance(sheet, finalize = true)

    private suspend fun createSession(period: TeachingPeriod): String {
        val data = api.post(
            "api/v1/attendance/session",
            JSONObject()
                .put("sessionType", "PERIOD")
                .put("timetableId", period.timetableId)
                .put("academicYearId", period.academicYearId)
                .put("classId", period.classId)
                .put("sectionId", period.sectionId)
                .put("attendanceDate", period.date),
        )
        return data.getString("id")
    }

    private suspend fun createDailySession(target: DailyAttendanceTarget): String {
        val data = api.post(
            "api/v1/attendance/session",
            JSONObject()
                .put("sessionType", target.sessionType)
                .put("academicYearId", target.academicYearId)
                .put("classId", target.classId)
                .put("sectionId", target.sectionId)
                .put("attendanceDate", target.date),
        )
        return data.getString("id")
    }

    private fun JSONObject.toTeachingPeriod() = TeachingPeriod(
        timetableId = getString("timetableId"),
        academicYearId = getString("academicYearId"),
        classId = getString("classId"),
        sectionId = getString("sectionId"),
        periodName = getString("periodName"),
        startTime = getString("startTime"),
        endTime = getString("endTime"),
        subjectName = getString("subjectName"),
        className = getString("className"),
        sectionName = getString("sectionName"),
        date = getString("date"),
        attendanceSessionId = optNullableString("attendanceSessionId"),
        attendanceCount = optInt("attendanceCount"),
        attendanceLocked = optBoolean("attendanceLocked"),
    )

    private fun JSONArray.toTeachingPeriods() = buildList {
        repeat(length()) { index -> add(getJSONObject(index).toTeachingPeriod()) }
    }
}

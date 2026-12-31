package com.schooldb.mobile.family

import com.schooldb.mobile.network.AuthenticatedApiClient
import com.schooldb.mobile.network.DownloadedFile
import com.schooldb.mobile.network.SchoolContext
import java.util.UUID
import org.json.JSONArray
import org.json.JSONObject

class FamilyRepository(
    private val api: AuthenticatedApiClient = AuthenticatedApiClient(),
) {
    companion object {
        private const val DASHBOARD_CACHE_MILLIS = 2 * 60 * 1000L
        private const val DETAILS_CACHE_MILLIS = 2 * 60 * 1000L
        private const val NOTIFICATIONS_CACHE_MILLIS = 60 * 1000L
    }

    private fun JSONObject.optionalText(key: String): String? =
        if (isNull(key)) null else optString(key).takeIf(String::isNotBlank)

    suspend fun downloadDocument(studentId: String, documentId: String): DownloadedFile =
        api.download("api/v1/students/$studentId/documents/$documentId/download")

    suspend fun downloadHomeworkAttachment(studentId: String, assignmentId: String): DownloadedFile =
        api.download("api/v1/homework/$assignmentId/attachment?studentId=${android.net.Uri.encode(studentId)}")

    suspend fun createPayment(
        studentId: String,
        installmentIds: List<String>,
        gateway: String = "CASHFREE",
    ): FamilyPaymentOrder {
        val body = JSONObject()
            .put("schoolSlug", SchoolContext.schoolSlug())
            .put("studentId", studentId)
            .put("installmentIds", JSONArray(installmentIds))
            .put("idempotencyKey", UUID.randomUUID().toString())
        val path = if (gateway == "EASEBUZZ") {
            "api/v1/online-payments/easebuzz/orders"
        } else {
            "api/v1/online-payments/cashfree/orders"
        }
        return api.post(path, body).toPaymentOrder("ACTIVE", gateway)
    }

    suspend fun verifyPayment(studentId: String, order: FamilyPaymentOrder): FamilyPaymentOrder {
        val gatewayPath = if (order.gateway == "EASEBUZZ") "easebuzz" else "cashfree"
        val data = api.post(
            "api/v1/online-payments/$gatewayPath/orders/${order.orderId}/verify",
            JSONObject()
                .put("schoolSlug", SchoolContext.schoolSlug())
                .put("studentId", studentId),
        )
        return order.copy(
            status = data.optString("status", order.status),
            amount = data.optDouble("amount", order.amount),
            feePaymentId = data.optionalText("feePaymentId"),
        )
    }

    private fun JSONObject.toPaymentOrder(defaultStatus: String, gateway: String = "CASHFREE") = FamilyPaymentOrder(
        orderId = getString("orderId"),
        publicUrl = getString("publicUrl"),
        amount = optDouble("amount"),
        status = optString("status", defaultStatus),
        feePaymentId = optionalText("feePaymentId"),
        gateway = gateway,
    )

    suspend fun dashboard(forceRefresh: Boolean = false): FamilyDashboard {
        val data = api.get(
            "api/v1/mobile/family/dashboard",
            cacheTtlMillis = DASHBOARD_CACHE_MILLIS,
            forceRefresh = forceRefresh,
            useStaleCacheOnFailure = true,
        )
        val studentsJson = data.optJSONArray("students") ?: JSONArray()
        val students = buildList {
            repeat(studentsJson.length()) { index ->
                val item = studentsJson.getJSONObject(index)
                val enrollment = item.optJSONObject("enrollment")
                val attendance = item.getJSONObject("attendance")
                val homeworkJson = item.optJSONArray("recentHomework") ?: JSONArray()
                val homework = buildList {
                    repeat(homeworkJson.length()) { homeworkIndex ->
                        val row = homeworkJson.getJSONObject(homeworkIndex)
                        add(
                            FamilyHomework(
                                id = row.getString("id"),
                                title = row.optString("title", "Homework"),
                                subjectName = row.optString("subjectName", "General"),
                                dueDate = row.optString("dueDate"),
                            ),
                        )
                    }
                }

                add(
                    FamilyStudent(
                        id = item.getString("id"),
                        fullName = item.optString("fullName", "Student"),
                        admissionNo = item.optString("admissionNo"),
                        imageUrl = item.optString("imageUrl").takeIf(String::isNotBlank),
                        relationship = item.optString("relationship", "Student"),
                        className = enrollment?.optString("className")?.takeIf(String::isNotBlank),
                        sectionName = enrollment?.optString("sectionName")?.takeIf(String::isNotBlank),
                        academicYearName = enrollment?.optString("academicYearName")?.takeIf(String::isNotBlank),
                        rollNo = enrollment?.takeUnless { it.isNull("rollNo") }?.optInt("rollNo"),
                        attendanceAttended = attendance.optInt("attended"),
                        attendanceTotal = attendance.optInt("total"),
                        attendancePercentage = attendance.takeUnless { it.isNull("percentage") }
                            ?.optDouble("percentage"),
                        pendingHomeworkCount = item.optInt("pendingHomeworkCount"),
                        recentHomework = homework,
                        outstandingFee = item.optDouble("outstandingFee"),
                        completedResultCount = item.optInt("completedResultCount"),
                    ),
                )
            }
        }

        return FamilyDashboard(
            role = data.optString("role", "PARENT"),
            userName = data.optString("userName", "SchoolDB user"),
            schoolName = data.optString("schoolName", "SchoolDB"),
            schoolLogoUrl = data.optionalText("schoolLogoUrl"),
            students = students,
        )
    }

    internal suspend fun details(
        studentId: String,
        forceRefresh: Boolean = false,
        attendanceAcademicYearId: String? = null,
        workspace: FamilyWorkspaceQuery? = null,
    ): FamilyStudentDetails {
        val query = android.net.Uri.Builder()
        (workspace?.year ?: attendanceAcademicYearId)?.let { query.appendQueryParameter("academicYearId", it) }
        workspace?.let {
            query.appendQueryParameter("view", it.view)
            query.appendQueryParameter("page", it.page.toString())
            query.appendQueryParameter("status", it.status)
            query.appendQueryParameter("period", it.period)
            it.homework?.let { id -> query.appendQueryParameter("homework", id) }
            listOf("month" to it.month, "exam" to it.exam, "subject" to it.subject, "type" to it.type, "category" to it.category).forEach { (name, value) ->
                value?.let { text -> query.appendQueryParameter(name, text) }
            }
        }
        val attendanceQuery = query.build().encodedQuery?.let { "?$it" }.orEmpty()
        val data = api.get(
            "api/v1/mobile/family/student/$studentId/details$attendanceQuery",
            cacheTtlMillis = DETAILS_CACHE_MILLIS,
            forceRefresh = forceRefresh,
            useStaleCacheOnFailure = true,
        )
        val academicYearsJson = data.optJSONArray("attendanceAcademicYears") ?: JSONArray()
        val attendanceAcademicYears = buildList {
            repeat(academicYearsJson.length()) { index ->
                val item = academicYearsJson.getJSONObject(index)
                add(
                    FamilyAcademicYear(
                        id = item.getString("id"),
                        name = item.optString("name", "Academic year"),
                        startDate = item.optString("startDate"),
                        endDate = item.optString("endDate"),
                        active = item.optBoolean("active"),
                    ),
                )
            }
        }
        val attendanceJson = data.optJSONObject("attendance")
        val attendance = attendanceJson?.let {
            val summary = it.getJSONObject("summary")
            val recordsJson = it.optJSONArray("records") ?: JSONArray()
            FamilyAttendanceDetails(
                total = summary.optInt("total"),
                present = summary.optInt("present"),
                absent = summary.optInt("absent"),
                late = summary.optInt("late"),
                leave = summary.optInt("leave"),
                percentage = summary.optDouble("attendancePercentage"),
                records = buildList {
                    repeat(recordsJson.length()) { index ->
                        val item = recordsJson.getJSONObject(index)
                        add(
                            FamilyAttendanceRecord(
                                id = item.getString("id"),
                                date = item.optString("date"),
                                sessionType = item.optionalText("sessionType") ?: "DAILY",
                                subjectName = item.optionalText("subjectName"),
                                status = item.optString("status", "PRESENT"),
                                remarks = item.optionalText("remarks"),
                            ),
                        )
                    }
                },
            )
        }

        val homeworkJson = data.optJSONArray("homework") ?: JSONArray()
        val homework = buildList {
            repeat(homeworkJson.length()) { index ->
                val item = homeworkJson.getJSONObject(index)
                add(
                    FamilyHomeworkDetails(
                        id = item.getString("id"),
                        title = item.optString("title", "Homework"),
                        description = item.optionalText("description"),
                        subjectName = item.optString("subjectName", "General"),
                        assignedDate = item.optString("assignedDate"),
                        dueDate = item.optionalText("dueDate"),
                        attachmentName = item.optionalText("attachmentName"),
                        completed = if (item.has("completed") && !item.isNull("completed")) item.optBoolean("completed") else null,
                        completedAt = item.optionalText("completedAt"),
                    ),
                )
            }
        }

        val feesJson = data.getJSONObject("fees")
        val feeSummary = feesJson.getJSONObject("summary")
        val paymentGatewaysJson = feesJson.optJSONObject("paymentGateways")
        val cashfreeAvailable = paymentGatewaysJson?.optBoolean("cashfreeAvailable", true) ?: true
        val easebuzzAvailable = paymentGatewaysJson?.optBoolean("easebuzzAvailable", false) ?: false
        val installmentsJson = feesJson.optJSONArray("installments") ?: JSONArray()
        val paymentsJson = feesJson.optJSONArray("payments") ?: JSONArray()
        val fees = FamilyFeeDetails(
            payable = feeSummary.optDouble("payable"),
            paid = feeSummary.optDouble("paid"),
            outstanding = feeSummary.optDouble("outstanding"),
            cashfreeAvailable = cashfreeAvailable,
            easebuzzAvailable = easebuzzAvailable,
            installments = buildList {
                repeat(installmentsJson.length()) { index ->
                    val item = installmentsJson.getJSONObject(index)
                    add(
                        FamilyFeeInstallment(
                            id = item.getString("id"),
                            planName = item.optString("planName"),
                            categoryName = item.optString("categoryName"),
                            name = item.optString("name", "Installment"),
                            dueDate = item.optString("dueDate"),
                            payableAmount = item.optDouble("payableAmount"),
                            paidAmount = item.optDouble("paidAmount"),
                            outstanding = item.optDouble("outstanding"),
                            status = item.optString("status", "PENDING"),
                        ),
                    )
                }
            },
            payments = buildList {
                repeat(paymentsJson.length()) { index ->
                    val item = paymentsJson.getJSONObject(index)
                    add(
                        FamilyFeePayment(
                            id = item.getString("id"),
                            receiptNo = item.optionalText("receiptNo"),
                            paymentDate = item.optString("paymentDate"),
                            amount = item.optDouble("amount"),
                            paymentMode = item.optString("paymentMode"),
                        ),
                    )
                }
            },
        )

        val resultsJson = data.optJSONArray("results") ?: JSONArray()
        val results = buildList {
            repeat(resultsJson.length()) { index ->
                val item = resultsJson.getJSONObject(index)
                add(
                    FamilyResult(
                        id = item.getString("id"),
                        name = item.optString("name", "Exam"),
                        startDate = item.optString("startDate"),
                        endDate = item.optString("endDate"),
                        obtained = item.optDouble("obtained"),
                        maximum = item.optDouble("maximum"),
                        percentage = item.optDouble("percentage"),
                        status = item.optString("status", "PENDING"),
                        subjects = buildList {
                            val subjects = item.optJSONArray("subjects") ?: JSONArray()
                            repeat(subjects.length()) { subjectIndex ->
                                val subject = subjects.getJSONObject(subjectIndex)
                                add(FamilyResultSubject(
                                    id = subject.getString("id"),
                                    subjectName = subject.optString("subjectName", "Subject"),
                                    examDate = subject.optString("examDate"),
                                    marksObtained = if (subject.isNull("marksObtained")) null else subject.optDouble("marksObtained"),
                                    maxMarks = subject.optDouble("maxMarks"),
                                    passMarks = if (subject.isNull("passMarks")) null else subject.optDouble("passMarks"),
                                    status = subject.optString("status", "PENDING"),
                                    remarks = subject.optionalText("remarks"),
                                    assessmentType = subject.optString("assessmentType", "MARKS"),
                                    grade = subject.optionalText("grade"),
                                ))
                            }
                        },
                    ),
                )
            }
        }

        val yearlyPerformance = data.optJSONObject("yearlyPerformance")?.let { yearly ->
            val summary = yearly.getJSONObject("summary")
            val examsJson = yearly.optJSONArray("exams") ?: JSONArray()
            val subjectsJson = yearly.optJSONArray("subjects") ?: JSONArray()
            FamilyYearlyPerformance(
                academicYearId = yearly.getString("academicYearId"),
                academicYearName = yearly.optString("academicYearName", "Academic year"),
                className = yearly.optString("className"),
                sectionName = yearly.optString("sectionName"),
                rollNo = if (yearly.isNull("rollNo")) null else yearly.optInt("rollNo"),
                obtained = summary.optDouble("obtained"),
                maximum = summary.optDouble("maximum"),
                percentage = if (summary.isNull("percentage")) null else summary.optDouble("percentage"),
                grade = summary.optString("grade", "—"),
                status = summary.optString("status", "PENDING"),
                passedSubjects = summary.optInt("passedSubjects"),
                failedSubjects = summary.optInt("failedSubjects"),
                attendancePercentage = if (yearly.isNull("attendancePercentage")) null else yearly.optDouble("attendancePercentage"),
                observation = yearly.optString("observation"),
                calculationMethod = summary.optionalText("calculationMethod"),
                exams = buildList {
                    repeat(examsJson.length()) { index ->
                        val exam = examsJson.getJSONObject(index)
                        add(FamilyYearlyExam(
                            id = exam.getString("id"),
                            name = exam.optString("name", "Exam"),
                            percentage = if (exam.isNull("percentage")) null else exam.optDouble("percentage"),
                            status = exam.optString("status", "PENDING"),
                        ))
                    }
                },
                subjects = buildList {
                    repeat(subjectsJson.length()) { index ->
                        val subject = subjectsJson.getJSONObject(index)
                        val rows = subject.optJSONArray("results") ?: JSONArray()
                        add(FamilyYearlySubject(
                            id = subject.getString("id"),
                            name = subject.optString("name", "Subject"),
                            percentage = if (subject.isNull("percentage")) null else subject.optDouble("percentage"),
                            grade = subject.optString("grade", "—"),
                            status = subject.optString("status", "PENDING"),
                            results = buildList {
                                repeat(rows.length()) { rowIndex ->
                                    val row = rows.getJSONObject(rowIndex)
                                    add(FamilyYearlySubjectResult(
                                        examId = row.getString("examId"),
                                        assessmentType = row.optString("assessmentType", "MARKS"),
                                        marksObtained = if (row.isNull("marksObtained")) null else row.optDouble("marksObtained"),
                                        maxMarks = row.optDouble("maxMarks"),
                                        grade = row.optionalText("grade"),
                                        status = row.optString("status", "PENDING"),
                                        contributionPoints = row.optJSONObject("contribution")?.optDouble("points")?.takeIf { it.isFinite() },
                                    ))
                                }
                            },
                        ))
                    }
                },
            )
        }

        val timetableJson = data.optJSONArray("timetable") ?: JSONArray()
        val timetable = buildList {
            repeat(timetableJson.length()) { index ->
                val item = timetableJson.getJSONObject(index)
                add(
                    FamilyTimetableEntry(
                        id = item.getString("id"),
                        day = item.optString("day"),
                        periodName = item.optString("periodName", "Period"),
                        displayOrder = item.optInt("displayOrder"),
                        startTime = item.optString("startTime"),
                        endTime = item.optString("endTime"),
                        subjectName = item.optString("subjectName", "Subject"),
                        teacherName = item.optString("teacherName", "Teacher"),
                    ),
                )
            }
        }

        val leaveJson = data.optJSONArray("leaveRequests") ?: JSONArray()
        val leaveRequests = buildList {
            repeat(leaveJson.length()) { index ->
                val item = leaveJson.getJSONObject(index)
                add(
                    FamilyLeaveRequest(
                        id = item.getString("id"),
                        startDate = item.optString("startDate"),
                        endDate = item.optString("endDate"),
                        reason = item.optString("reason"),
                        status = item.optString("status", "PENDING"),
                        decisionNote = item.optionalText("decisionNote"),
                        createdAt = item.optString("createdAt"),
                    ),
                )
            }
        }

        val calendarJson = data.optJSONArray("calendarEvents") ?: JSONArray()
        val calendarEvents = buildList {
            repeat(calendarJson.length()) { index ->
                val item = calendarJson.getJSONObject(index)
                add(
                    FamilyCalendarEvent(
                        id = item.getString("id"),
                        title = item.optString("title", "School event"),
                        description = item.optionalText("description"),
                        category = item.optString("category", "EVENT"),
                        startDate = item.optString("startDate"),
                        endDate = item.optString("endDate"),
                        targetLabel = item.optString("targetLabel", "School"),
                    ),
                )
            }
        }

        val transport = data.optJSONObject("transport")?.let { item ->
            val stopJson = item.getJSONObject("stop")
            val vehicleJson = item.optJSONObject("vehicle")
            val stopsJson = item.optJSONArray("stops") ?: JSONArray()
            FamilyTransportAssignment(
                pickupEnabled = item.optBoolean("pickupEnabled"),
                dropEnabled = item.optBoolean("dropEnabled"),
                startDate = item.optString("startDate"),
                notes = item.optionalText("notes"),
                routeCode = item.optString("routeCode"),
                routeName = item.optString("routeName", "School route"),
                routePickupStart = item.optionalText("routePickupStart"),
                routeDropStart = item.optionalText("routeDropStart"),
                stop = transportStop(stopJson),
                vehicle = vehicleJson?.let {
                    FamilyTransportVehicle(
                        registrationNo = it.optString("registrationNo"),
                        name = it.optionalText("name"),
                        type = it.optString("type", "BUS"),
                        driverName = it.optString("driverName"),
                        driverPhone = it.optString("driverPhone"),
                        attendantName = it.optionalText("attendantName"),
                        attendantPhone = it.optionalText("attendantPhone"),
                    )
                },
                stops = buildList {
                    repeat(stopsJson.length()) { index -> add(transportStop(stopsJson.getJSONObject(index))) }
                },
            )
        }

        val libraryJson = data.optJSONArray("libraryLoans") ?: JSONArray()
        val libraryLoans = buildList {
            repeat(libraryJson.length()) { index ->
                val item = libraryJson.getJSONObject(index)
                add(
                    FamilyLibraryLoan(
                        id = item.getString("id"),
                        title = item.optString("title", "Library book"),
                        author = item.optString("author", "Unknown author"),
                        barcode = item.optString("barcode"),
                        shelf = item.optionalText("shelf"),
                        issuedAt = item.optString("issuedAt"),
                        dueAt = item.optString("dueAt"),
                        returnedAt = item.optionalText("returnedAt"),
                        renewedCount = item.optInt("renewedCount"),
                        fineAmount = item.optDouble("fineAmount"),
                        status = item.optString("status", "BORROWED"),
                    ),
                )
            }
        }

        val documentsJson = data.optJSONArray("documents") ?: JSONArray()
        val documents = buildList {
            repeat(documentsJson.length()) { index ->
                val item = documentsJson.getJSONObject(index)
                add(
                    FamilyDocument(
                        id = item.getString("id"),
                        type = item.optString("type", "OTHER"),
                        name = item.optString("name", "Document"),
                        originalName = item.optString("originalName"),
                        mimeType = item.optString("mimeType"),
                        sizeBytes = item.optInt("sizeBytes"),
                        notes = item.optionalText("notes"),
                        createdAt = item.optString("createdAt"),
                    ),
                )
            }
        }

        val agenda = data.optJSONObject("agenda")?.let { summary ->
            val entries = summary.optJSONArray("items") ?: JSONArray()
            FamilyAgenda(summary.optString("asOf"),summary.optString("through"),summary.optInt("total"),buildList {
                repeat(entries.length()) { i -> entries.optJSONObject(i)?.let { entry ->
                    add(FamilyAgendaItem(entry.optString("id"),entry.optString("title"),entry.optString("date"),entry.optString("kind"),entry.optionalText("examId")))
                } }
            }, if (summary.has("dueToday")) summary.optInt("dueToday") else null,
            if (summary.has("overdueFees")) summary.optInt("overdueFees") else null,
            pastDueHomework = if (summary.isNull("pastDueHomework")) null else summary.optInt("pastDueHomework"))
        }
        val metadata = data.optJSONObject("workspace")?.let { meta ->
            fun options(key: String): List<FamilyOption> = buildList {
                val rows = meta.optJSONArray(key) ?: JSONArray()
                repeat(rows.length()) { i ->
                    val option = rows.optJSONObject(i) ?: return@repeat
                    add(FamilyOption(option.getString("id"), option.optString("name"),
                        option.optionalText("status"), option.optionalText("firstExamDate")))
                }
            }
            fun strings(key: String): List<String> = buildList {
                val rows = meta.optJSONArray(key) ?: JSONArray()
                repeat(rows.length()) { i -> add(rows.getString(i)) }
            }
            FamilyWorkspaceMetadata(meta.optString("view"), meta.optionalText("month"), meta.optionalText("selectedExamId"), meta.optionalText("currentAcademicYearId"), meta.optBoolean("canPay"), meta.optInt("page", 1), meta.optBoolean("hasNext"), options("examOptions"), options("subjectOptions"), strings("documentTypes"), strings("eventCategories"))
        }
        if (workspace != null && metadata?.view != workspace.view) throw java.io.IOException("Workspace response does not match the requested view.")
        val examSchedules = buildList {
            val rows = data.optJSONArray("examSchedules") ?: JSONArray()
            repeat(rows.length()) { i -> rows.getJSONObject(i).let { row ->
                add(FamilyExamSchedule(row.getString("id"), row.optString("subjectName"), row.optString("examName"), row.optString("date"), row.optionalText("startTime"), row.optionalText("endTime"), row.optDouble("maxMarks"), row.optString("assessmentType", "MARKS"), row.optString("status")))
            } }
        }
        return FamilyStudentDetails(
            attendanceAcademicYears = attendanceAcademicYears,
            selectedAttendanceAcademicYearId = data.optionalText("selectedAttendanceAcademicYearId"),
            attendance = attendance,
            homework = homework,
            fees = fees,
            results = results,
            yearlyPerformance = yearlyPerformance,
            timetable = timetable,
            leaveRequests = leaveRequests,
            calendarEvents = calendarEvents,
            transport = transport,
            libraryLoans = libraryLoans,
            documents = documents,
            agenda = agenda,
            workspace = metadata,
            examSchedules = examSchedules,
        )
    }

    suspend fun submitLeave(studentId: String, startDate: String, endDate: String, reason: String) {
        api.post(
            "api/v1/mobile/family/student/$studentId/details",
            JSONObject()
                .put("startDate", startDate)
                .put("endDate", endDate)
                .put("reason", reason),
        )
    }

    suspend fun cancelLeave(studentId: String, requestId: String) {
        api.put(
            "api/v1/mobile/family/student/$studentId/details",
            JSONObject().put("requestId", requestId),
        )
    }

    suspend fun notifications(forceRefresh: Boolean = false, filter: String = "ALL", page: Int = 1): FamilyNotificationPage {
        val data = api.get(
            "api/v1/mobile/family/notifications?page=$page&filter=$filter",
            cacheTtlMillis = NOTIFICATIONS_CACHE_MILLIS,
            forceRefresh = forceRefresh,
            useStaleCacheOnFailure = true,
        )
        val rows = data.optJSONArray("items") ?: JSONArray()
        val items = buildList {
            repeat(rows.length()) { index ->
                val item = rows.getJSONObject(index)
                add(
                    FamilyNotification(
                        id = item.getString("id"),
                        title = item.optString("title", "School update"),
                        body = item.optString("body"),
                        category = item.optString("category", "GENERAL"),
                        priority = item.optString("priority", "NORMAL"),
                        targetLabel = item.optString("targetLabel", "School"),
                        publishedAt = item.optString("publishedAt"),
                        read = item.optBoolean("read"),
                    ),
                )
            }
        }
        return FamilyNotificationPage(data.optInt("unreadCount"), items, data.optInt("page", 1), data.optBoolean("hasNext"))
    }

    suspend fun setHomeworkCompletion(studentId: String, homeworkId: String, completed: Boolean): Pair<Boolean, String?> {
        val data = api.put(
            "api/v1/mobile/family/student/$studentId/homework/$homeworkId/completion",
            JSONObject().put("completed", completed),
        )
        return data.optBoolean("completed", completed) to data.optionalText("completedAt")
    }

    suspend fun teacherMessages(studentId: String? = null, forceRefresh: Boolean = false): FamilyTeacherMessagesPayload {
        val query = studentId?.takeIf(String::isNotBlank)?.let { "?studentId=${android.net.Uri.encode(it)}" }.orEmpty()
        val data = api.get(
            "api/v1/mobile/family/messages$query",
            cacheTtlMillis = NOTIFICATIONS_CACHE_MILLIS,
            forceRefresh = forceRefresh,
            useStaleCacheOnFailure = true,
        )
        val threadsJson = data.optJSONArray("threads") ?: JSONArray()
        val threads = buildList {
            repeat(threadsJson.length()) { index ->
                val item = threadsJson.getJSONObject(index)
                val messagesJson = item.optJSONArray("messages") ?: JSONArray()
                val messages = buildList {
                    repeat(messagesJson.length()) { messageIndex ->
                        val msg = messagesJson.getJSONObject(messageIndex)
                        add(
                            FamilyTeacherMessage(
                                id = msg.getString("id"),
                                senderName = msg.optString("senderName", "User"),
                                isMine = msg.optBoolean("isMine"),
                                body = msg.optString("body"),
                                createdAt = msg.optString("createdAt"),
                            ),
                        )
                    }
                }
                add(
                    FamilyTeacherThread(
                        id = item.getString("id"),
                        studentId = item.optString("studentId"),
                        studentName = item.optString("studentName", "Student"),
                        teacherUserId = item.optString("teacherUserId"),
                        teacherName = item.optString("teacherName", "Class teacher"),
                        subject = item.optString("subject", "Message"),
                        status = item.optString("status", "OPEN"),
                        unread = item.optBoolean("unread"),
                        lastMessageAt = item.optString("lastMessageAt"),
                        messages = messages,
                    ),
                )
            }
        }
        val optionsJson = data.optJSONArray("teacherOptions") ?: JSONArray()
        val options = buildList {
            repeat(optionsJson.length()) { index ->
                val opt = optionsJson.getJSONObject(index)
                add(
                    FamilyTeacherOption(
                        studentId = opt.getString("studentId"),
                        studentName = opt.optString("studentName", "Student"),
                        teacherUserId = opt.getString("teacherUserId"),
                        teacherName = opt.optString("teacherName", "Class teacher"),
                    ),
                )
            }
        }
        return FamilyTeacherMessagesPayload(
            canMessageTeachers = data.optBoolean("canMessageTeachers"),
            unreadCount = data.optInt("unreadCount"),
            threads = threads,
            teacherOptions = options,
        )
    }

    suspend fun createTeacherThread(studentId: String, teacherUserId: String, subject: String, body: String) {
        api.post(
            "api/v1/mobile/family/messages",
            JSONObject()
                .put("action", "CREATE")
                .put("studentId", studentId)
                .put("teacherUserId", teacherUserId)
                .put("subject", subject)
                .put("body", body),
        )
    }

    suspend fun replyTeacherThread(threadId: String, body: String) {
        api.post(
            "api/v1/mobile/family/messages",
            JSONObject()
                .put("action", "REPLY")
                .put("threadId", threadId)
                .put("body", body),
        )
    }

    suspend fun markTeacherThreadRead(threadId: String) {
        api.post(
            "api/v1/mobile/family/messages",
            JSONObject()
                .put("action", "MARK_READ")
                .put("threadId", threadId),
        )
    }

    suspend fun markNotificationRead(id: String) {
        api.post(
            "api/v1/mobile/family/notifications",
            JSONObject().put("id", id),
        )
    }

    private fun transportStop(json: JSONObject) = FamilyTransportStop(
        id = json.getString("id"),
        name = json.optString("name", "Stop"),
        sequence = if (json.has("sequence") && !json.isNull("sequence")) json.optInt("sequence") else null,
        pickupTime = json.optionalText("pickupTime"),
        dropTime = json.optionalText("dropTime"),
        monthlyFee = if (json.has("monthlyFee") && !json.isNull("monthlyFee")) json.optDouble("monthlyFee") else null,
    )
}

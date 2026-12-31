package com.schooldb.mobile.family

data class FamilyHomework(
    val id: String,
    val title: String,
    val subjectName: String,
    val dueDate: String,
)

data class FamilyStudent(
    val id: String,
    val fullName: String,
    val admissionNo: String,
    val imageUrl: String?,
    val relationship: String,
    val className: String?,
    val sectionName: String?,
    val academicYearName: String?,
    val rollNo: Int?,
    val attendanceAttended: Int,
    val attendanceTotal: Int,
    val attendancePercentage: Double?,
    val pendingHomeworkCount: Int,
    val recentHomework: List<FamilyHomework>,
    val outstandingFee: Double,
    val completedResultCount: Int,
)

data class FamilyDashboard(
    val role: String,
    val userName: String,
    val schoolName: String,
    val schoolLogoUrl: String?,
    val students: List<FamilyStudent>,
)

data class FamilyNotification(
    val id: String,
    val title: String,
    val body: String,
    val category: String,
    val priority: String,
    val targetLabel: String,
    val publishedAt: String,
    val read: Boolean,
)

data class FamilyAttendanceRecord(
    val id: String,
    val date: String,
    val sessionType: String,
    val subjectName: String?,
    val status: String,
    val remarks: String?,
)

data class FamilyAcademicYear(
    val id: String,
    val name: String,
    val startDate: String,
    val endDate: String,
    val active: Boolean,
)

data class FamilyAttendanceDetails(
    val total: Int,
    val present: Int,
    val absent: Int,
    val late: Int,
    val leave: Int,
    val percentage: Double,
    val records: List<FamilyAttendanceRecord>,
)

data class FamilyHomeworkDetails(
    val id: String,
    val title: String,
    val description: String?,
    val subjectName: String,
    val assignedDate: String,
    val dueDate: String?,
    val attachmentName: String? = null,
    val completed: Boolean? = null,
    val completedAt: String? = null,
)

data class FamilyTeacherOption(
    val studentId: String,
    val studentName: String,
    val teacherUserId: String,
    val teacherName: String,
)

data class FamilyTeacherMessage(
    val id: String,
    val senderName: String,
    val isMine: Boolean,
    val body: String,
    val createdAt: String,
)

data class FamilyTeacherThread(
    val id: String,
    val studentId: String,
    val studentName: String,
    val teacherUserId: String,
    val teacherName: String,
    val subject: String,
    val status: String,
    val unread: Boolean,
    val lastMessageAt: String,
    val messages: List<FamilyTeacherMessage>,
)

data class FamilyTeacherMessagesPayload(
    val canMessageTeachers: Boolean,
    val unreadCount: Int,
    val threads: List<FamilyTeacherThread>,
    val teacherOptions: List<FamilyTeacherOption>,
)

data class FamilyFeeInstallment(
    val id: String,
    val planName: String,
    val categoryName: String,
    val name: String,
    val dueDate: String,
    val payableAmount: Double,
    val paidAmount: Double,
    val outstanding: Double,
    val status: String,
)

data class FamilyResultSubject(
    val id: String,
    val subjectName: String,
    val examDate: String,
    val marksObtained: Double?,
    val maxMarks: Double,
    val passMarks: Double?,
    val status: String,
    val remarks: String?,
    val assessmentType: String = "MARKS",
    val grade: String? = null,
)

data class FamilyFeePayment(
    val id: String,
    val receiptNo: String?,
    val paymentDate: String,
    val amount: Double,
    val paymentMode: String,
)

data class FamilyFeeDetails(
    val payable: Double,
    val paid: Double,
    val outstanding: Double,
    val installments: List<FamilyFeeInstallment>,
    val payments: List<FamilyFeePayment>,
    val cashfreeAvailable: Boolean = true,
    val easebuzzAvailable: Boolean = false,
)

data class FamilyPaymentOrder(
    val orderId: String,
    val publicUrl: String,
    val amount: Double,
    val status: String,
    val feePaymentId: String? = null,
    val gateway: String = "CASHFREE",
)

data class FamilyResult(
    val id: String,
    val name: String,
    val startDate: String,
    val endDate: String,
    val obtained: Double,
    val maximum: Double,
    val percentage: Double,
    val status: String,
    val subjects: List<FamilyResultSubject> = emptyList(),
)

data class FamilyYearlyExam(
    val id: String,
    val name: String,
    val percentage: Double?,
    val status: String,
)

data class FamilyYearlySubjectResult(
    val examId: String,
    val assessmentType: String,
    val marksObtained: Double?,
    val maxMarks: Double,
    val grade: String?,
    val status: String,
    val contributionPoints: Double? = null,
)

data class FamilyYearlySubject(
    val id: String,
    val name: String,
    val percentage: Double?,
    val grade: String,
    val status: String,
    val results: List<FamilyYearlySubjectResult>,
)

data class FamilyYearlyPerformance(
    val academicYearId: String,
    val academicYearName: String,
    val className: String,
    val sectionName: String,
    val rollNo: Int?,
    val obtained: Double,
    val maximum: Double,
    val percentage: Double?,
    val grade: String,
    val status: String,
    val passedSubjects: Int,
    val failedSubjects: Int,
    val attendancePercentage: Double?,
    val observation: String,
    val exams: List<FamilyYearlyExam>,
    val subjects: List<FamilyYearlySubject>,
    val calculationMethod: String? = null,
)

data class FamilyTimetableEntry(
    val id: String,
    val day: String,
    val periodName: String,
    val displayOrder: Int,
    val startTime: String,
    val endTime: String,
    val subjectName: String,
    val teacherName: String,
)

data class FamilyLeaveRequest(
    val id: String,
    val startDate: String,
    val endDate: String,
    val reason: String,
    val status: String,
    val decisionNote: String?,
    val createdAt: String,
)

data class FamilyCalendarEvent(
    val id: String,
    val title: String,
    val description: String?,
    val category: String,
    val startDate: String,
    val endDate: String,
    val targetLabel: String,
)

data class FamilyTransportStop(
    val id: String,
    val name: String,
    val sequence: Int?,
    val pickupTime: String?,
    val dropTime: String?,
    val monthlyFee: Double?,
)

data class FamilyTransportVehicle(
    val registrationNo: String,
    val name: String?,
    val type: String,
    val driverName: String,
    val driverPhone: String,
    val attendantName: String?,
    val attendantPhone: String?,
)

data class FamilyTransportAssignment(
    val pickupEnabled: Boolean,
    val dropEnabled: Boolean,
    val startDate: String,
    val notes: String?,
    val routeCode: String,
    val routeName: String,
    val routePickupStart: String?,
    val routeDropStart: String?,
    val stop: FamilyTransportStop,
    val vehicle: FamilyTransportVehicle?,
    val stops: List<FamilyTransportStop>,
)

data class FamilyLibraryLoan(
    val id: String,
    val title: String,
    val author: String,
    val barcode: String,
    val shelf: String?,
    val issuedAt: String,
    val dueAt: String,
    val returnedAt: String?,
    val renewedCount: Int,
    val fineAmount: Double,
    val status: String,
)

data class FamilyDocument(
    val id: String,
    val type: String,
    val name: String,
    val originalName: String,
    val mimeType: String,
    val sizeBytes: Int,
    val notes: String?,
    val createdAt: String,
)

data class FamilyAgendaItem(val id:String,val title:String,val date:String,val kind:String,val examId: String? = null)
data class FamilyAgenda(val asOf:String,val through:String,val total:Int,val items:List<FamilyAgendaItem>,val dueToday:Int? = null,val overdueFees:Int? = null, val pastDueHomework: Int? = null)

data class FamilyOption(
    val id: String,
    val name: String,
    val status: String? = null,
    val firstExamDate: String? = null,
)

data class FamilyExamSchedule(
    val id: String, val subjectName: String, val examName: String, val date: String,
    val startTime: String?, val endTime: String?, val maxMarks: Double, val assessmentType: String, val status: String,
)

data class FamilyWorkspaceMetadata(
    val view: String,
    val month: String?,
    val selectedExamId: String?,
    val currentAcademicYearId: String?,
    val canPay: Boolean,
    val page: Int,
    val hasNext: Boolean,
    val examOptions: List<FamilyOption>,
    val subjectOptions: List<FamilyOption>,
    val documentTypes: List<String>,
    val eventCategories: List<String>,
)

data class FamilyStudentDetails(
    val attendanceAcademicYears: List<FamilyAcademicYear>,
    val selectedAttendanceAcademicYearId: String?,
    val attendance: FamilyAttendanceDetails?,
    val homework: List<FamilyHomeworkDetails>,
    val fees: FamilyFeeDetails,
    val results: List<FamilyResult>,
    val yearlyPerformance: FamilyYearlyPerformance?,
    val timetable: List<FamilyTimetableEntry>,
    val leaveRequests: List<FamilyLeaveRequest>,
    val calendarEvents: List<FamilyCalendarEvent>,
    val transport: FamilyTransportAssignment?,
    val libraryLoans: List<FamilyLibraryLoan>,
    val documents: List<FamilyDocument>,
    val agenda: FamilyAgenda? = null,
    val workspace: FamilyWorkspaceMetadata? = null,
    val examSchedules: List<FamilyExamSchedule> = emptyList(),
)

data class FamilyNotificationPage(val unreadCount: Int, val items: List<FamilyNotification>, val page: Int, val hasNext: Boolean)

data class FamilyUiState(
    val dashboard: FamilyDashboard? = null,
    val selectedStudentId: String? = null,
    val loading: Boolean = true,
    val error: String? = null,
    val lastUpdatedMillis: Long? = null,
    val details: FamilyStudentDetails? = null,
    val detailsStudentId: String? = null,
    val detailsLastUpdatedMillis: Long? = null,
    val detailsLoading: Boolean = false,
    val detailsError: String? = null,
    val requestedAttendanceMonth: String? = null,
    val attendanceAcademicYearId: String? = null,
    val workspaceView: String = "HOME",
    val workspaceStatus: String = "ALL",
    val workspaceSubject: String = "ALL",
    val workspaceType: String = "ALL",
    val workspaceCategory: String = "ALL",
    val workspacePeriod: String = "UPCOMING",
    val leaveSaving: Boolean = false,
    val leaveMessage: String? = null,
    val notifications: List<FamilyNotification> = emptyList(),
    val unreadNotificationCount: Int = 0,
    val notificationFilter: String = "ALL",
    val notificationPage: Int = 1,
    val notificationsHasNext: Boolean = false,
    val notificationsLoading: Boolean = false,
    val notificationsError: String? = null,
    val paymentOrder: FamilyPaymentOrder? = null,
    val paymentLoading: Boolean = false,
    val paymentMessage: String? = null,
    val homeworkUpdatingIds: Set<String> = emptySet(),
    val homeworkActionError: String? = null,
    val canMessageTeachers: Boolean = false,
    val teacherThreads: List<FamilyTeacherThread> = emptyList(),
    val teacherOptions: List<FamilyTeacherOption> = emptyList(),
    val unreadTeacherMessageCount: Int = 0,
    val teacherMessagesLoading: Boolean = false,
    val teacherMessagesSaving: Boolean = false,
    val teacherMessagesError: String? = null,
    val teacherMessagesNotice: String? = null,
)

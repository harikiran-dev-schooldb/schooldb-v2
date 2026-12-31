package com.schooldb.mobile.family

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.schooldb.mobile.network.ApiException
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class FamilyViewModel(
    private val repository: FamilyRepository = FamilyRepository(),
) : ViewModel() {
    private val _uiState = MutableStateFlow(FamilyUiState())
    val uiState: StateFlow<FamilyUiState> = _uiState.asStateFlow()
    private val detailsRequests = DetailsRequestTracker()
    private val dashboardRequests = DetailsRequestTracker()
    private val notificationRequests = DetailsRequestTracker()
    private var workspaceQuery = FamilyWorkspaceQuery()

    fun load() = loadDashboard(clearPrevious = false, forceRefresh = false)

    fun refresh() = loadDashboard(clearPrevious = false, forceRefresh = true)

    fun refreshForAccountChange() = loadDashboard(clearPrevious = true, forceRefresh = true)

    private fun loadDashboard(clearPrevious: Boolean, forceRefresh: Boolean) {
        val dashboardRequest = dashboardRequests.next()
        detailsRequests.next()
        if (clearPrevious) { workspaceQuery = FamilyWorkspaceQuery(); notificationRequests.next() }
        _uiState.value = if (clearPrevious) FamilyUiState(loading = true)
            else _uiState.value.copy(loading = true, error = null)
        viewModelScope.launch {
            try {
                val dashboard = withContext(Dispatchers.IO) { repository.dashboard(forceRefresh) }
                if (!dashboardRequests.isCurrent(dashboardRequest)) return@launch
                val previousSelection = _uiState.value.selectedStudentId
                val selectedId = dashboard.students
                    .firstOrNull { it.id == previousSelection }
                    ?.id
                    ?: dashboard.students.firstOrNull()?.id
                val now = System.currentTimeMillis()
                _uiState.value = FamilyUiState(
                    dashboard = dashboard,
                    selectedStudentId = selectedId,
                    loading = false,
                    lastUpdatedMillis = now,
                    detailsLoading = selectedId != null,
                    notificationsLoading = true,
                    workspaceView = workspaceQuery.view,
                    workspaceStatus = workspaceQuery.status,
                    workspaceSubject = workspaceQuery.subject ?: "ALL",
                    workspaceType = workspaceQuery.type ?: "ALL",
                    workspaceCategory = workspaceQuery.category ?: "ALL",
                    workspacePeriod = workspaceQuery.period,
                )
                if (selectedId != null) {
                    viewModelScope.launch { loadDetails(selectedId, forceRefresh) }
                    if (dashboard.role == "PARENT") {
                        viewModelScope.launch { loadTeacherMessages(selectedId, forceRefresh) }
                    }
                }
                viewModelScope.launch { loadNotifications(forceRefresh) }
            } catch (error: Exception) {
                val message = when (error) {
                    is ApiException -> error.message ?: "SchoolDB request failed."
                    is IOException -> "Cannot reach SchoolDB. Check the server and your connection."
                    else -> "Something went wrong. Please try again."
                }
                if (dashboardRequests.isCurrent(dashboardRequest)) _uiState.value = _uiState.value.copy(loading = false, error = message)
            }
        }
    }

    fun selectStudent(studentId: String) {
        if (_uiState.value.dashboard?.students?.any { it.id == studentId } == true && _uiState.value.selectedStudentId != studentId) {
            detailsRequests.next()
            workspaceQuery = FamilyWorkspaceQuery().forView(workspaceQuery.view)
            _uiState.value = _uiState.value.copy(
                selectedStudentId = studentId,
                details = null,
                detailsStudentId = null,
                detailsLastUpdatedMillis = null,
                detailsLoading = true,
                detailsError = null,
                requestedAttendanceMonth = null,
                attendanceAcademicYearId = null,
                workspaceStatus = workspaceQuery.status,
                workspaceSubject = "ALL", workspaceType = "ALL", workspaceCategory = "ALL", workspacePeriod = "UPCOMING",
                leaveSaving = false,
                leaveMessage = null,
                paymentOrder = null,
                paymentLoading = false,
                paymentMessage = null,
                homeworkUpdatingIds = emptySet(),
                homeworkActionError = null,
                teacherThreads = emptyList(),
                teacherOptions = emptyList(),
                unreadTeacherMessageCount = 0,
                teacherMessagesError = null,
                teacherMessagesNotice = null,
            )
            viewModelScope.launch { loadDetails(studentId, forceRefresh = false) }
            if (_uiState.value.dashboard?.role == "PARENT") {
                viewModelScope.launch { loadTeacherMessages(studentId, forceRefresh = false) }
            }
        }
    }

    fun refreshDetails() {
        val studentId = _uiState.value.selectedStudentId ?: return
        _uiState.value = _uiState.value.copy(detailsLoading = true, detailsError = null)
        viewModelScope.launch { loadDetails(studentId, forceRefresh = true) }
    }

    fun selectAttendanceAcademicYear(academicYearId: String) {
        if (_uiState.value.attendanceAcademicYearId == academicYearId) return
        changeWorkspace(workspaceQuery.forYear(academicYearId))
    }

    fun selectWorkspace(view: String) {
        if (workspaceQuery.view == view) return
        changeWorkspace(workspaceQuery.forView(view))
    }

    fun selectWorkspaceFilter(name: String, value: String) = changeWorkspace(workspaceQuery.withFilter(name, value))

    fun selectWorkspacePage(page: Int) = changeWorkspace(workspaceQuery.copy(page = page.coerceAtLeast(1)))

    private fun changeWorkspace(next: FamilyWorkspaceQuery) {
        if (next == workspaceQuery) return
        val previousDetails = _uiState.value.details
        val keepCalendar = workspaceQuery.changesOnlyAttendanceMonth(next) && previousDetails?.attendance != null
        workspaceQuery = next
        detailsRequests.next()
        val studentId = _uiState.value.selectedStudentId
        _uiState.value = _uiState.value.copy(
            workspaceView = next.view, workspaceStatus = next.status,
            workspaceSubject = next.subject ?: "ALL", workspaceType = next.type ?: "ALL",
            workspaceCategory = next.category ?: "ALL", workspacePeriod = next.period,
            attendanceAcademicYearId = next.year,
            details = if (keepCalendar) previousDetails else null,
            detailsStudentId = if (keepCalendar) _uiState.value.detailsStudentId else null,
            requestedAttendanceMonth = if (keepCalendar) next.month else null,
            detailsLoading = studentId != null, detailsError = null,
        )
        if (studentId != null) viewModelScope.launch { loadDetails(studentId, false) }
    }

    fun selectNotificationFilter(filter: String) {
        if (filter == _uiState.value.notificationFilter) return
        changeNotificationPage(filter, 1)
    }

    fun selectNotificationPage(page: Int) = changeNotificationPage(_uiState.value.notificationFilter, page.coerceAtLeast(1))

    private fun changeNotificationPage(filter: String, page: Int) {
        notificationRequests.next()
        _uiState.value = _uiState.value.copy(notificationFilter = filter, notificationPage = page, notifications = emptyList(), notificationsHasNext = false, notificationsLoading = true, notificationsError = null)
        viewModelScope.launch { loadNotifications(true) }
    }

    fun refreshNotifications() {
        _uiState.value = _uiState.value.copy(
            notificationsLoading = true,
            notificationsError = null,
        )
        viewModelScope.launch { loadNotifications(forceRefresh = true) }
    }

    fun markNotificationRead(id: String) {
        val item = _uiState.value.notifications.firstOrNull { it.id == id } ?: return
        if (item.read) return
        val updated = item.copy(read = true)
        _uiState.value = _uiState.value.copy(
            notifications = _uiState.value.notifications.map { if (it.id == id) updated else it },
            unreadNotificationCount = (_uiState.value.unreadNotificationCount - 1).coerceAtLeast(0),
        )
        viewModelScope.launch {
            val requestId = notificationRequests.next()
            runCatching { withContext(Dispatchers.IO) { repository.markNotificationRead(id) } }
            if (notificationRequests.isCurrent(requestId)) refreshNotifications()
        }
    }

    fun submitLeave(startDate: String, endDate: String, reason: String) {
        val studentId = _uiState.value.selectedStudentId ?: return
        _uiState.value = _uiState.value.copy(leaveSaving = true, leaveMessage = null)
        viewModelScope.launch {
            try {
                withContext(Dispatchers.IO) { repository.submitLeave(studentId, startDate, endDate, reason) }
                if (_uiState.value.selectedStudentId == studentId) {
                    _uiState.value = _uiState.value.copy(
                        leaveSaving = false,
                        leaveMessage = "Leave request submitted for review.",
                    )
                    loadDetails(studentId, forceRefresh = true)
                }
            } catch (error: Exception) {
                if (_uiState.value.selectedStudentId == studentId) {
                    _uiState.value = _uiState.value.copy(
                        leaveSaving = false,
                        leaveMessage = requestError(error, "Unable to submit the leave request."),
                    )
                }
            }
        }
    }

    fun cancelLeave(requestId: String) {
        val studentId = _uiState.value.selectedStudentId ?: return
        _uiState.value = _uiState.value.copy(leaveSaving = true, leaveMessage = null)
        viewModelScope.launch {
            try {
                withContext(Dispatchers.IO) { repository.cancelLeave(studentId, requestId) }
                if (_uiState.value.selectedStudentId == studentId) {
                    _uiState.value = _uiState.value.copy(
                        leaveSaving = false,
                        leaveMessage = "Leave request cancelled.",
                    )
                    loadDetails(studentId, forceRefresh = true)
                }
            } catch (error: Exception) {
                if (_uiState.value.selectedStudentId == studentId) {
                    _uiState.value = _uiState.value.copy(
                        leaveSaving = false,
                        leaveMessage = requestError(error, "Unable to cancel the leave request."),
                    )
                }
            }
        }
    }

    fun startPayment(installmentIds: List<String>, gateway: String = "CASHFREE") {
        val studentId = _uiState.value.selectedStudentId ?: return
        if (_uiState.value.detailsLoading || _uiState.value.details?.workspace?.canPay != true || workspaceQuery.view != "FEES") return
        if (installmentIds.isEmpty()) {
            _uiState.value = _uiState.value.copy(paymentMessage = "Select at least one outstanding installment.")
            return
        }
        if (_uiState.value.paymentLoading || _uiState.value.paymentOrder?.status == "ACTIVE") return
        val gatewayLabel = if (gateway == "EASEBUZZ") "Easebuzz" else "Cashfree"
        _uiState.value = _uiState.value.copy(
            paymentLoading = true,
            paymentMessage = null,
            paymentOrder = null,
        )
        viewModelScope.launch {
            try {
                val order = withContext(Dispatchers.IO) {
                    repository.createPayment(studentId, installmentIds.distinct(), gateway)
                }
                if (_uiState.value.selectedStudentId == studentId) {
                    _uiState.value = _uiState.value.copy(
                        paymentLoading = false,
                        paymentOrder = order,
                        paymentMessage = "Secure $gatewayLabel checkout is ready.",
                    )
                }
            } catch (error: Exception) {
                if (_uiState.value.selectedStudentId == studentId) {
                    _uiState.value = _uiState.value.copy(
                        paymentLoading = false,
                        paymentMessage = requestError(error, "Unable to prepare online payment."),
                    )
                }
            }
        }
    }

    fun verifyPayment() {
        val studentId = _uiState.value.selectedStudentId ?: return
        val order = _uiState.value.paymentOrder ?: return
        if (_uiState.value.paymentLoading || order.status == "PAID") return
        _uiState.value = _uiState.value.copy(paymentLoading = true, paymentMessage = "Checking payment status…")
        viewModelScope.launch {
            try {
                val verified = withContext(Dispatchers.IO) { repository.verifyPayment(studentId, order) }
                if (_uiState.value.selectedStudentId == studentId) {
                    val paid = verified.status == "PAID" && !verified.feePaymentId.isNullOrBlank()
                    _uiState.value = _uiState.value.copy(
                        paymentLoading = false,
                        paymentOrder = verified,
                        paymentMessage = if (paid) {
                            "Payment confirmed. Your receipt and balance are updated."
                        } else {
                            "Payment is ${verified.status.lowercase().replace('_', ' ')}. You can check again safely."
                        },
                    )
                    if (paid) loadDetails(studentId, forceRefresh = true)
                }
            } catch (error: Exception) {
                if (_uiState.value.selectedStudentId == studentId) {
                    _uiState.value = _uiState.value.copy(
                        paymentLoading = false,
                        paymentMessage = requestError(error, "Unable to verify payment yet."),
                    )
                }
            }
        }
    }

    fun clearPayment() {
        _uiState.value = _uiState.value.copy(paymentOrder = null, paymentMessage = null)
    }

    private suspend fun loadDetails(
        studentId: String,
        forceRefresh: Boolean,
    ) {
        if (_uiState.value.selectedStudentId != studentId) return
        val requestId = detailsRequests.next()
        val requested = workspaceQuery
        try {
            val details = withContext(Dispatchers.IO) {
                repository.details(studentId, forceRefresh, workspace = requested)
            }
            if (
                detailsRequests.isCurrent(requestId) &&
                _uiState.value.selectedStudentId == studentId
            ) {
                workspaceQuery = requested.copy(
                    year = details.selectedAttendanceAcademicYearId,
                    month = details.workspace?.month,
                    exam = details.workspace?.selectedExamId.takeIf { requested.view == "EXAMS" },
                )
                _uiState.value = _uiState.value.copy(
                    details = details,
                    detailsStudentId = studentId,
                    detailsLastUpdatedMillis = System.currentTimeMillis(),
                    detailsLoading = false,
                    detailsError = null,
                    requestedAttendanceMonth = null,
                    attendanceAcademicYearId = details.selectedAttendanceAcademicYearId,
                )
            }
        } catch (error: Exception) {
            if (
                detailsRequests.isCurrent(requestId) &&
                _uiState.value.selectedStudentId == studentId
            ) {
                val message = when (error) {
                    is ApiException -> error.message ?: "SchoolDB request failed."
                    is IOException -> "Cannot reach SchoolDB. Check the server and your connection."
                    else -> "Unable to load this student's details."
                }
                _uiState.value = _uiState.value.copy(
                    detailsLoading = false,
                    detailsError = message,
                )
            }
        }
    }

    private suspend fun loadNotifications(forceRefresh: Boolean) {
        val requestId = notificationRequests.next()
        try {
            val filter = _uiState.value.notificationFilter
            val page = _uiState.value.notificationPage
            val result = withContext(Dispatchers.IO) {
                repository.notifications(forceRefresh, filter, page)
            }
            if (!notificationRequests.isCurrent(requestId)) return
            _uiState.value = _uiState.value.copy(
                notifications = result.items,
                unreadNotificationCount = result.unreadCount,
                notificationPage = result.page,
                notificationsHasNext = result.hasNext,
                notificationsLoading = false,
                notificationsError = null,
            )
        } catch (error: Exception) {
            if (!notificationRequests.isCurrent(requestId)) return
            _uiState.value = _uiState.value.copy(
                notificationsLoading = false,
                notificationsError = requestError(error, "Unable to load notifications."),
            )
        }
    }

    fun toggleHomeworkCompletion(homeworkId: String, completed: Boolean) {
        val studentId = _uiState.value.selectedStudentId ?: return
        val currentDetails = _uiState.value.details ?: return
        if (_uiState.value.detailsStudentId != studentId) return
        if (homeworkId in _uiState.value.homeworkUpdatingIds) return

        val previousItem = currentDetails.homework.firstOrNull { it.id == homeworkId } ?: return
        val optimisticDetails = currentDetails.copy(
            homework = currentDetails.homework.map {
                if (it.id == homeworkId) it.copy(completed = completed) else it
            },
        )
        _uiState.value = _uiState.value.copy(
            details = optimisticDetails,
            homeworkUpdatingIds = _uiState.value.homeworkUpdatingIds + homeworkId,
            homeworkActionError = null,
        )
        viewModelScope.launch {
            try {
                val (savedCompleted, savedAt) = withContext(Dispatchers.IO) {
                    repository.setHomeworkCompletion(studentId, homeworkId, completed)
                }
                val latest = _uiState.value
                if (latest.selectedStudentId == studentId && latest.detailsStudentId == studentId) {
                    val refreshed = latest.details?.let { details ->
                        details.copy(
                            homework = details.homework.map {
                                if (it.id == homeworkId) it.copy(completed = savedCompleted, completedAt = savedAt) else it
                            },
                        )
                    }
                    _uiState.value = latest.copy(
                        details = refreshed,
                        homeworkUpdatingIds = latest.homeworkUpdatingIds - homeworkId,
                    )
                }
            } catch (error: Exception) {
                val latest = _uiState.value
                if (latest.selectedStudentId == studentId && latest.detailsStudentId == studentId) {
                    val rolledBack = latest.details?.let { details ->
                        details.copy(
                            homework = details.homework.map {
                                if (it.id == homeworkId) previousItem else it
                            },
                        )
                    }
                    _uiState.value = latest.copy(
                        details = rolledBack,
                        homeworkUpdatingIds = latest.homeworkUpdatingIds - homeworkId,
                        homeworkActionError = requestError(error, "Could not update homework status."),
                    )
                }
            }
        }
    }

    fun clearHomeworkActionError() {
        _uiState.value = _uiState.value.copy(homeworkActionError = null)
    }

    fun refreshTeacherMessages() {
        val studentId = _uiState.value.selectedStudentId ?: return
        _uiState.value = _uiState.value.copy(teacherMessagesLoading = true, teacherMessagesError = null)
        viewModelScope.launch { loadTeacherMessages(studentId, forceRefresh = true) }
    }

    fun clearTeacherMessagesNotice() {
        _uiState.value = _uiState.value.copy(teacherMessagesNotice = null, teacherMessagesError = null)
    }

    fun createTeacherThread(studentId: String, teacherUserId: String, subject: String, body: String) {
        if (_uiState.value.teacherMessagesSaving) return
        _uiState.value = _uiState.value.copy(
            teacherMessagesSaving = true,
            teacherMessagesError = null,
            teacherMessagesNotice = null,
        )
        viewModelScope.launch {
            try {
                withContext(Dispatchers.IO) {
                    repository.createTeacherThread(studentId, teacherUserId, subject.trim(), body.trim())
                }
                _uiState.value = _uiState.value.copy(
                    teacherMessagesSaving = false,
                    teacherMessagesNotice = "Message sent to class teacher.",
                )
                loadTeacherMessages(_uiState.value.selectedStudentId, forceRefresh = true)
            } catch (error: Exception) {
                _uiState.value = _uiState.value.copy(
                    teacherMessagesSaving = false,
                    teacherMessagesError = requestError(error, "Unable to send message."),
                )
            }
        }
    }

    fun replyTeacherThread(threadId: String, body: String) {
        if (_uiState.value.teacherMessagesSaving) return
        _uiState.value = _uiState.value.copy(
            teacherMessagesSaving = true,
            teacherMessagesError = null,
            teacherMessagesNotice = null,
        )
        viewModelScope.launch {
            try {
                withContext(Dispatchers.IO) {
                    repository.replyTeacherThread(threadId, body.trim())
                }
                _uiState.value = _uiState.value.copy(
                    teacherMessagesSaving = false,
                    teacherMessagesNotice = "Reply sent.",
                )
                loadTeacherMessages(_uiState.value.selectedStudentId, forceRefresh = true)
            } catch (error: Exception) {
                _uiState.value = _uiState.value.copy(
                    teacherMessagesSaving = false,
                    teacherMessagesError = requestError(error, "Unable to send reply."),
                )
            }
        }
    }

    fun markTeacherThreadRead(threadId: String) {
        val thread = _uiState.value.teacherThreads.firstOrNull { it.id == threadId } ?: return
        if (!thread.unread) return
        _uiState.value = _uiState.value.copy(
            teacherThreads = _uiState.value.teacherThreads.map {
                if (it.id == threadId) it.copy(unread = false) else it
            },
            unreadTeacherMessageCount = (_uiState.value.unreadTeacherMessageCount - 1).coerceAtLeast(0),
        )
        viewModelScope.launch {
            runCatching { withContext(Dispatchers.IO) { repository.markTeacherThreadRead(threadId) } }
        }
    }

    private suspend fun loadTeacherMessages(studentId: String?, forceRefresh: Boolean) {
        try {
            val payload = withContext(Dispatchers.IO) {
                repository.teacherMessages(studentId, forceRefresh)
            }
            if (studentId == null || _uiState.value.selectedStudentId == studentId) {
                _uiState.value = _uiState.value.copy(
                    canMessageTeachers = payload.canMessageTeachers,
                    teacherThreads = payload.threads,
                    teacherOptions = payload.teacherOptions,
                    unreadTeacherMessageCount = payload.unreadCount,
                    teacherMessagesLoading = false,
                    teacherMessagesError = null,
                )
            }
        } catch (error: Exception) {
            if (studentId == null || _uiState.value.selectedStudentId == studentId) {
                _uiState.value = _uiState.value.copy(
                    teacherMessagesLoading = false,
                    teacherMessagesError = requestError(error, "Teacher messages are unavailable right now."),
                )
            }
        }
    }

    private fun requestError(error: Exception, fallback: String) = when (error) {
        is ApiException -> error.message ?: fallback
        is IOException -> "Cannot reach SchoolDB. Check the server and your connection."
        else -> fallback
    }

}

internal class DetailsRequestTracker {
    private var latestRequestId = 0L

    fun next(): Long = ++latestRequestId

    fun isCurrent(requestId: Long): Boolean = requestId == latestRequestId
}

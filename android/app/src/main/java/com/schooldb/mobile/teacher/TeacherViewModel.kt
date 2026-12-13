package com.schooldb.mobile.teacher

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.clerk.api.Clerk
import com.clerk.api.network.serialization.errorMessage
import com.clerk.api.network.serialization.onFailure
import com.clerk.api.network.serialization.onSuccess
import com.schooldb.mobile.network.ApiException
import com.schooldb.mobile.network.ApiResponseCache
import com.schooldb.mobile.network.SchoolContext
import com.schooldb.mobile.notifications.PushNotificationManager
import com.schooldb.mobile.preferences.AppPreferences
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class TeacherViewModel(
    private val repository: TeacherRepository = TeacherRepository(),
) : ViewModel() {
    private val _uiState = MutableStateFlow(TeacherUiState())
    val uiState: StateFlow<TeacherUiState> = _uiState.asStateFlow()

    fun load() = loadDashboard(clearPrevious = false, forceRefresh = false)

    fun refresh() = loadDashboard(clearPrevious = false, forceRefresh = true)

    fun refreshForAccountChange(onFinished: () -> Unit = {}) = loadDashboard(
        clearPrevious = true,
        forceRefresh = true,
        onFinished = onFinished,
    )

    private fun loadDashboard(
        clearPrevious: Boolean,
        forceRefresh: Boolean,
        onFinished: () -> Unit = {},
    ) {
        _uiState.value = if (clearPrevious) TeacherUiState(loading = true)
            else _uiState.value.copy(loading = true, message = null, error = null)
        viewModelScope.launch {
            try {
                val userId = Clerk.activeUser?.id
                val context = withContext(Dispatchers.IO) { repository.context(forceRefresh) }
                if (userId != null && Clerk.activeUser?.id == userId &&
                    runCatching { SchoolContext.schoolSlug() }.getOrNull() == context.schoolSlug
                ) {
                    AppPreferences.rememberSchoolCode(context.schoolSlug, context.schoolName)
                }
                _uiState.value = _uiState.value.copy(context = context)
                val dashboard = if (context.role == "TEACHER") {
                    withContext(Dispatchers.IO) { repository.dashboard(forceRefresh) }
                } else {
                    null
                }
                _uiState.value = TeacherUiState(
                    context = dashboard?.teacherAccess?.let {
                        context.copy(teacherAccess = it)
                    } ?: context,
                    dashboard = dashboard,
                    loading = false,
                )
                onFinished()
            } catch (error: Exception) {
                fail(error)
                onFinished()
            }
        }
    }

    fun openAttendance(period: TeachingPeriod) {
        if (_uiState.value.context?.teacherAccess?.attendance != true) {
            return showMessage("Attendance access is disabled for this teacher account.")
        }
        if (period.attendanceLocked) return showMessage("This attendance session is locked.")
        _uiState.value = _uiState.value.copy(loading = true, message = null)
        viewModelScope.launch {
            try {
                val sheet = withContext(Dispatchers.IO) { repository.openAttendance(period) }
                _uiState.value = _uiState.value.copy(attendanceSheet = sheet, loading = false)
            } catch (error: Exception) {
                fail(error)
            }
        }
    }

    fun openDailyAttendance(target: DailyAttendanceTarget) {
        if (_uiState.value.context?.teacherAccess?.attendance != true) {
            return showMessage("Attendance access is disabled for this teacher account.")
        }
        if (target.attendanceLocked) return showMessage("This attendance session is locked.")
        _uiState.value = _uiState.value.copy(loading = true, message = null, error = null)
        viewModelScope.launch {
            try {
                val sheet = withContext(Dispatchers.IO) { repository.openDailyAttendance(target) }
                _uiState.value = _uiState.value.copy(attendanceSheet = sheet, loading = false)
            } catch (error: Exception) {
                fail(error)
            }
        }
    }

    fun setStatus(studentId: String, status: AttendanceStatus) {
        val sheet = _uiState.value.attendanceSheet ?: return
        _uiState.value = _uiState.value.copy(
            attendanceSheet = sheet.copy(
                students = sheet.students.map { student ->
                    if (student.studentId == studentId) student.copy(status = status) else student
                },
            ),
        )
    }

    fun saveAttendance() {
        val sheet = _uiState.value.attendanceSheet ?: return
        if (sheet.students.isEmpty()) return showMessage("There are no active students in this class.")
        _uiState.value = _uiState.value.copy(saving = true, message = null)
        viewModelScope.launch {
            try {
                val synced = withContext(Dispatchers.IO) { repository.saveAttendance(sheet) }
                if (synced) {
                    val dashboard = withContext(Dispatchers.IO) { repository.dashboard(forceRefresh = true) }
                    _uiState.value = TeacherUiState(
                        context = _uiState.value.context,
                        dashboard = dashboard,
                        loading = false,
                        message = "Attendance saved successfully.",
                    )
                } else {
                    _uiState.value = _uiState.value.copy(
                        attendanceSheet = null,
                        saving = false,
                        message = "Attendance saved offline and will sync automatically.",
                    )
                }
            } catch (error: Exception) {
                fail(error)
            }
        }
    }

    fun saveAndLockAttendance() {
        val sheet = _uiState.value.attendanceSheet ?: return
        if (sheet.students.isEmpty()) return showMessage("There are no active students in this class.")
        _uiState.value = _uiState.value.copy(saving = true, message = null, error = null)
        viewModelScope.launch {
            try {
                val synced = withContext(Dispatchers.IO) { repository.saveAndLockAttendance(sheet) }
                if (synced) {
                    val dashboard = withContext(Dispatchers.IO) { repository.dashboard(forceRefresh = true) }
                    _uiState.value = TeacherUiState(
                        context = _uiState.value.context,
                        dashboard = dashboard,
                        loading = false,
                        message = "Attendance saved and locked successfully.",
                    )
                } else {
                    _uiState.value = _uiState.value.copy(
                        attendanceSheet = null,
                        saving = false,
                        message = "Attendance lock is queued and will sync automatically.",
                    )
                }
            } catch (error: Exception) {
                fail(error)
            }
        }
    }

    fun closeAttendance() {
        _uiState.value = _uiState.value.copy(attendanceSheet = null, message = null)
    }

    fun signOut() {
        viewModelScope.launch {
            withContext(Dispatchers.IO) { PushNotificationManager.unregisterCurrentDevice() }
            Clerk.auth.signOut()
                .onSuccess { ApiResponseCache.clear() }
                .onFailure { showMessage(it.errorMessage) }
        }
    }

    fun clearMessage() {
        _uiState.value = _uiState.value.copy(message = null)
    }

    private fun fail(error: Exception) {
        val message = when (error) {
            is ApiException -> error.message
            is IOException -> "Cannot reach SchoolDB. Check the server and your connection."
            else -> "Something went wrong. Please try again."
        }
        _uiState.value = _uiState.value.copy(loading = false, saving = false, error = message)
    }

    private fun showMessage(message: String) {
        _uiState.value = _uiState.value.copy(loading = false, saving = false, message = message)
    }
}

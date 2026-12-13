package com.schooldb.support.tickets

import com.clerk.api.Clerk
import com.clerk.api.network.serialization.errorMessage
import com.clerk.api.network.serialization.onFailure
import com.clerk.api.network.serialization.onSuccess
import com.clerk.api.signin.SignIn
import com.clerk.api.session.GetTokenOptions
import com.schooldb.support.BuildConfig
import java.net.HttpURLConnection
import java.net.SocketTimeoutException
import java.net.UnknownHostException
import java.net.URL
import java.io.IOException
import java.io.DataOutputStream
import android.os.Build
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

data class TicketDetail(
    val id: String,
    val ticketNo: String,
    val subject: String,
    val description: String,
    val status: String,
    val priority: String,
    val type: String,
    val source: String,
    val parentName: String?,
    val parentPhone: String?,
    val studentName: String?,
    val studentSyllabusName: String?,
    val studentBranchName: String?,
    val studentClassName: String?,
    val studentSectionName: String?,
    val diagnostics: TicketDiagnostics?,
    val attachments: List<TicketAttachment>,
    val assignedToName: String?,
    val messages: List<TicketMessage>,
    val activities: List<TicketActivity>,
    val labels: List<String>,
    val duplicateOfId: String?,
    val duplicateOfTicketNo: String?,
    val responseSlaState: String,
    val resolutionSlaState: String,
    val responseDueAt: String,
    val resolutionDueAt: String,
    val parentDelivery: ParentDelivery?,
    val parentDeliveryHistory: List<ParentDelivery> = emptyList(),
    val currentUserId: String = "",
    val parentConfirmedAt: String? = null,
    val followUpAt: String? = null,
)

data class TicketMessage(val body: String, val author: String, val isInternal: Boolean, val createdAt: String, val authorId: String = "", val id: String = "", val replyToId: String? = null)
data class SupportUpdate(val id: String, val ticketNo: String, val subject: String, val status: String, val priority: String, val updatedAt: String, val unread: Boolean)
data class SupportUpdates(val unreadCount: Int, val items: List<SupportUpdate>)
data class WorkTicket(val id: String, val ticketNo: String, val subject: String, val priority: String, val status: String)
data class PersonalWorkspace(val assigned: Int, val overdue: Int, val raised: Int, val tickets: List<WorkTicket>)
data class TicketActivity(val action: String, val detail: String, val actor: String, val createdAt: String)
data class ParentDelivery(val campaignId: String, val status: String, val error: String?, val updatedAt: String)
data class StaffOption(val id: String, val name: String, val role: String, val activeTickets: Int? = null)
data class AdminAccount(val id: String, val userId: String, val fullName: String,
    val phone: String, val role: String, val designation: String, val isActive: Boolean, val email: String = "", val emailStatus: String = "NOT_REGISTERED")
data class AdminAccounts(val accounts: List<AdminAccount>, val actorUserId: String)
data class TicketList(val tickets: List<TicketSummary>, val isAdmin: Boolean,
    val canManageAdmins: Boolean,
    val open: Int, val inProgress: Int, val urgent: Int, val resolved: Int,
    val page: Int, val total: Int, val totalPages: Int, val hasMore: Boolean)

data class AttentionAnalytics(
    val open: Int, val active: Int, val urgent: Int, val unassigned: Int,
    val waitingOverTwoDays: Int, val newToday: Int,
)
data class MonthAnalytics(
    val total: Int, val resolved: Int, val pending: Int,
    val resolutionRate: Double, val averageResolutionHours: Double?, val averageResponseHours: Double?,
)
data class CategoryAnalytics(val type: String, val count: Int)
data class StaffWorkload(val userId: String, val name: String, val active: Int, val averageResponseHours: Double? = null, val averageResolutionHours: Double? = null, val responseSamples: Int = 0, val resolutionSamples: Int = 0)
data class DailySupportTrend(val date: String, val created: Int, val resolved: Int)
data class SupportAnalytics(
    val attention: AttentionAnalytics,
    val month: MonthAnalytics,
    val byType: List<CategoryAnalytics>,
    val staffWorkload: List<StaffWorkload>,
    val dailyTrend: List<DailySupportTrend>,
)

class SupportApiException(
    val statusCode: Int,
    override val message: String,
) : Exception(message)

class SupportSessionExpiredException :
    Exception("Your session has expired. Please sign in again.")

class SupportNetworkException(
    override val message: String,
    cause: Throwable? = null,
) : Exception(message, cause)

class SupportRepository {
    private val embeddedIdentity = com.schooldb.support.EmbeddedSupportSession.current

    private fun checkEmbeddedIdentity(school: String?) {
        if (!BuildConfig.EMBEDDED_WORKSPACE) return
        val identity = embeddedIdentity ?: throw SupportSessionExpiredException()
        if (school != identity.school || !identity.isCurrent()) throw SupportSessionExpiredException()
    }
    suspend fun registeredEmail(school: String, userId: String): JSONObject = withContext(Dispatchers.IO) {
        request("GET", "api/v1/profile/login-email", school, expectedUserId = userId).getJSONObject("data")
    }


    suspend fun sharedReplyTemplate(school: String): String = withContext(Dispatchers.IO) {
        request("GET", "api/v1/support/templates", school).getJSONObject("data").optString("body")
    }

    suspend fun saveSharedReplyTemplate(school: String, body: String): String = withContext(Dispatchers.IO) {
        request("PUT", "api/v1/support/templates", school, JSONObject().put("body", body)).getJSONObject("data").optString("body")
    }

    suspend fun sendCode(school: String, phone: String) = withContext(Dispatchers.IO) {
        request("POST", "api/v1/public/auth/send-otp", null,
            JSONObject().put("schoolSlug", school).put("phone", phone))
    }

    suspend fun sendEmailCode(school: String, email: String) = withContext(Dispatchers.IO) {
        request("POST", "api/v1/public/auth/send-otp", null,
            JSONObject().put("channel", "EMAIL").put("schoolSlug", school).put("email", email))
    }

    suspend fun verifyCode(school: String, phone: String, code: String): JSONObject = withContext(Dispatchers.IO) {
        request("POST", "api/v1/public/auth/verify-otp", null,
            JSONObject().put("action", "VERIFY").put("schoolSlug", school).put("phone", phone).put("otp", code))
    }

    suspend fun verifyEmailCode(school: String, email: String, code: String): JSONObject = withContext(Dispatchers.IO) {
        request("POST", "api/v1/public/auth/verify-otp", null,
            JSONObject().put("action", "VERIFY").put("channel", "EMAIL")
                .put("schoolSlug", school).put("email", email).put("otp", code))
    }

    suspend fun selectAccount(school: String, challengeId: String, accountId: String): JSONObject = withContext(Dispatchers.IO) {
        request("POST", "api/v1/public/auth/verify-otp", null,
            JSONObject().put("action", "SELECT").put("schoolSlug", school).put("challengeId", challengeId).put("accountId", accountId))
    }

    suspend fun activate(ticket: String) {
        if (BuildConfig.CLERK_PUBLISHABLE_KEY.isBlank()) error("Configure CLERK_PUBLISHABLE_KEY before signing in.")
        Clerk.isInitialized.first { it }
        if (Clerk.activeSession != null) signOut()
        var sessionId: String? = null
        var failure: String? = null
        Clerk.auth.signInWithTicket(ticket).onSuccess { signIn ->
            if (signIn.status == SignIn.Status.COMPLETE) sessionId = signIn.createdSessionId
        }.onFailure { failure = it.errorMessage }
        val id = sessionId ?: error(failure ?: "Sign-in could not be completed.")
        var active = false
        Clerk.auth.setActive(sessionId = id).onSuccess { active = true }.onFailure { failure = it.errorMessage }
        if (!active) error(failure ?: "Could not activate the session.")
    }

    suspend fun registerPushDevice(
        school: String,
        installationId: String,
        fcmToken: String,
        appVersion: String = BuildConfig.VERSION_NAME,
    ) = withContext(Dispatchers.IO) {
        request(
            "POST",
            "api/v1/support/devices",
            school,
            JSONObject()
                .put("installationId", installationId)
                .put("fcmToken", fcmToken)
                .put("appVersion", appVersion),
        )
    }

    suspend fun unregisterPushDevice(school: String, installationId: String) = withContext(Dispatchers.IO) {
        val encoded = java.net.URLEncoder.encode(installationId, "UTF-8")
        request("DELETE", "api/v1/support/devices?installationId=$encoded", school)
    }

    suspend fun profile(school: String): SupportAccountProfile = withContext(Dispatchers.IO) {
        val data = request("GET", "api/v1/mobile/context", school).getJSONObject("data")
        SupportAccountProfile(
            userName = data.optString("userName", "SchoolDB user"),
            schoolName = data.optString("schoolName", "SchoolDB"),
            schoolSlug = data.optString("schoolSlug", school),
            role = data.optString("role", "STAFF"),
            designation = data.optString("designation").takeUnless { it.isBlank() || it == "null" },
            phone = data.optString("phone").takeUnless { it.isBlank() || it == "null" },
            email = data.optString("email").takeUnless { it.isBlank() || it == "null" },
        )
    }

    suspend fun signOut() {
        var succeeded = false
        var failure: String? = null
        Clerk.auth.signOut().onSuccess { succeeded = true }.onFailure { failure = it.errorMessage }
        if (!succeeded) error(failure ?: "Could not sign out.")
    }

    suspend fun tickets(
        school: String,
        filter: String? = null,
        query: String = "",
        page: Int = 1,
        priority: String = "ALL",
        type: String = "ALL",
        source: String = "ALL",
    ): TicketList = withContext(Dispatchers.IO) {
        val params = mutableListOf<String>()
        if (!filter.isNullOrBlank() && filter != "ALL") params += "filter=" + java.net.URLEncoder.encode(filter, "UTF-8")
        if (query.isNotBlank()) params += "q=" + java.net.URLEncoder.encode(query.trim(), "UTF-8")
        if (priority != "ALL") params += "priority=" + java.net.URLEncoder.encode(priority, "UTF-8")
        if (type != "ALL") params += "type=" + java.net.URLEncoder.encode(type, "UTF-8")
        if (source != "ALL") params += "source=" + java.net.URLEncoder.encode(source, "UTF-8")
        params += "page=" + page
        params += "pageSize=25"
        val path = "api/v1/support/tickets?" + params.joinToString("&")
        val data = request("GET", path, school).getJSONObject("data")
        val items = data.getJSONArray("tickets")
        TicketList((0 until items.length()).map { index ->
            val item = items.getJSONObject(index)
            TicketSummary(
                id = item.getString("id"), ticketNo = item.getString("ticketNo"),
                subject = item.getString("subject"), type = ticketTypeOrDefault(item.getString("type")),
                priority = ticketPriorityOrDefault(item.getString("priority")),
                status = ticketStatusOrDefault(item.getString("status")),
                source = item.optString("source", "STAFF"),
                studentName = item.optJSONObject("student")?.optString("fullName")?.takeIf(String::isNotBlank),
                assignedToName = item.optJSONObject("assignedTo")?.let { person ->
                    listOf(person.optString("firstName"), person.optString("lastName"))
                        .filter(String::isNotBlank).joinToString(" ")
                }?.takeIf(String::isNotBlank),
                createdAt = item.optString("createdAt"),
                updatedAt = item.optString("updatedAt"),
                labels = item.optJSONArray("labels")?.let { labels ->
                    (0 until labels.length()).map { labels.getString(it) }
                }.orEmpty(),
                responseSlaState = item.optJSONObject("sla")?.optString("responseState", "DUE") ?: "DUE",
                resolutionSlaState = item.optJSONObject("sla")?.optString("resolutionState", "DUE") ?: "DUE",
                resolutionDueAt = item.optJSONObject("sla")?.optString("resolutionDueAt").orEmpty(),
            )
        }, data.optBoolean("isAdmin"), data.optBoolean("canManageAdmins"), data.getJSONObject("summary").optInt("open"),
            data.getJSONObject("summary").optInt("inProgress"),
            data.getJSONObject("summary").optInt("urgent"),
            data.getJSONObject("summary").optInt("resolved"),
            data.getJSONObject("pagination").optInt("page", 1),
            data.getJSONObject("pagination").optInt("total"),
            data.getJSONObject("pagination").optInt("totalPages", 1),
            data.getJSONObject("pagination").optBoolean("hasMore"))
    }

    suspend fun workspace(school: String): PersonalWorkspace = withContext(Dispatchers.IO) {
        val data = request("GET", "api/v1/support/tickets/workspace", school).getJSONObject("data")
        val items = data.getJSONArray("tickets")
        PersonalWorkspace(data.getInt("assigned"), data.getInt("overdue"), data.getInt("raised"),
            (0 until items.length()).map { index ->
                val item = items.getJSONObject(index)
                WorkTicket(item.getString("id"), item.getString("ticketNo"), item.getString("subject"),
                    item.getString("priority"), item.getString("status"))
            })
    }

    suspend fun updates(school: String): SupportUpdates = withContext(Dispatchers.IO) {
        val data = request("GET", "api/v1/support/tickets/updates", school).getJSONObject("data")
        val items = data.getJSONArray("items")
        SupportUpdates(data.getInt("unreadCount"), (0 until items.length()).map { index ->
            val item = items.getJSONObject(index)
            SupportUpdate(item.getString("id"), item.getString("ticketNo"), item.getString("subject"),
                item.getString("status"), item.getString("priority"), item.getString("updatedAt"), item.getBoolean("unread"))
        })
    }

    suspend fun detail(school: String, id: String): TicketDetail = withContext(Dispatchers.IO) {
        val item = request("GET", "api/v1/support/tickets/$id?markRead=1", school).getJSONObject("data")
        val messages = item.getJSONArray("messages")
        val activities = item.optJSONArray("activities") ?: JSONArray()
        val attachments = item.optJSONArray("attachments") ?: JSONArray()
        val diagnostics = item.optJSONObject("diagnostics")
        val sla = item.optJSONObject("sla")
        val delivery = item.optJSONObject("parentDelivery")
        TicketDetail(
            id = item.getString("id"), ticketNo = item.getString("ticketNo"),
            subject = item.getString("subject"), description = item.getString("description"),
            status = item.getString("status"), priority = item.getString("priority"),
            type = item.getString("type"),
            source = item.optString("source", "STAFF"),
            parentName = item.optString("parentName").takeIf(String::isNotBlank),
            parentPhone = item.optString("parentPhone").takeIf(String::isNotBlank),
            studentName = item.optJSONObject("student")?.optString("fullName")?.takeIf(String::isNotBlank),
            studentSyllabusName = item.optJSONObject("student")?.optJSONArray("enrollments")
                ?.optJSONObject(0)?.optJSONObject("class")?.optJSONObject("branch")
                ?.optJSONObject("syllabus")?.optString("name")?.takeIf(String::isNotBlank),
            studentBranchName = item.optJSONObject("student")?.optJSONArray("enrollments")
                ?.optJSONObject(0)?.optJSONObject("class")?.optJSONObject("branch")
                ?.optString("name")?.takeIf(String::isNotBlank),
            studentClassName = item.optJSONObject("student")?.optJSONArray("enrollments")
                ?.optJSONObject(0)?.optJSONObject("class")?.optString("name")?.takeIf(String::isNotBlank),
            studentSectionName = item.optJSONObject("student")?.optJSONArray("enrollments")
                ?.optJSONObject(0)?.optJSONObject("section")?.optString("name")?.takeIf(String::isNotBlank),
            diagnostics = diagnostics?.let {
                TicketDiagnostics(
                    appVersion = it.optString("appVersion").takeIf(String::isNotBlank),
                    appBuild = it.optString("appBuild").takeIf(String::isNotBlank),
                    deviceModel = it.optString("deviceModel").takeIf(String::isNotBlank),
                    manufacturer = it.optString("manufacturer").takeIf(String::isNotBlank),
                    androidVersion = it.optString("androidVersion").takeIf(String::isNotBlank),
                )
            },
            attachments = (0 until attachments.length()).map { index ->
                val attachment = attachments.getJSONObject(index)
                TicketAttachment(
                    id = attachment.getString("id"),
                    name = attachment.getString("originalName"),
                    mimeType = attachment.getString("mimeType"),
                    sizeBytes = attachment.getInt("sizeBytes"),
                )
            },
            assignedToName = item.optJSONObject("assignedTo")?.let { person ->
                listOf(person.optString("firstName"), person.optString("lastName"))
                    .filter { it.isNotBlank() }.joinToString(" ")
            }?.takeIf(String::isNotBlank),
            messages = (0 until messages.length()).map { index ->
                val message = messages.getJSONObject(index)
                val author = message.getJSONObject("author")
                TicketMessage(
                    body = message.getString("body"),
                    author = listOf(author.optString("firstName"), author.optString("lastName"))
                        .filter { it.isNotBlank() }
                        .joinToString(" ")
                        .ifBlank { "Staff" },
                    authorId = author.optString("id"),
                    id = message.optString("id"),
                    replyToId = message.optString("replyToId").takeUnless { it.isBlank() || it == "null" },
                    isInternal = message.optBoolean("isInternal", false),
                    createdAt = message.optString("createdAt"),
                )
            },
            activities = (0 until activities.length()).map { index ->
                val activity = activities.getJSONObject(index)
                val actor = activity.getJSONObject("actor")
                TicketActivity(
                    action = activity.optString("action"),
                    detail = activity.optString("detail"),
                    actor = listOf(actor.optString("firstName"), actor.optString("lastName"))
                        .filter { it.isNotBlank() }.joinToString(" ").ifBlank { "Staff" },
                    createdAt = activity.optString("createdAt"),
                )
            },
            labels = item.optJSONArray("labels")?.let { labels ->
                (0 until labels.length()).map { labels.getString(it) }
            }.orEmpty(),
            duplicateOfId = item.optJSONObject("duplicateOf")?.optString("id")?.takeIf(String::isNotBlank),
            duplicateOfTicketNo = item.optJSONObject("duplicateOf")?.optString("ticketNo")?.takeIf(String::isNotBlank),
            responseSlaState = sla?.optString("responseState", "DUE") ?: "DUE",
            resolutionSlaState = sla?.optString("resolutionState", "DUE") ?: "DUE",
            responseDueAt = sla?.optString("responseDueAt").orEmpty(),
            resolutionDueAt = sla?.optString("resolutionDueAt").orEmpty(),
            currentUserId = item.optString("currentUserId"),
            parentConfirmedAt = item.optString("parentConfirmedAt").takeUnless { it.isBlank() || it == "null" },
            followUpAt = item.optString("followUpAt").takeUnless { it.isBlank() || it == "null" },
            parentDeliveryHistory = item.optJSONArray("parentDeliveryHistory")?.let { history -> (0 until history.length()).mapNotNull { index -> history.optJSONObject(index)?.let { d -> ParentDelivery(d.optString("campaignId"),d.optString("status"),d.optString("error").takeUnless { it.isBlank() || it == "null" },d.optString("updatedAt")) } } }.orEmpty(),
            parentDelivery = delivery?.let {
                ParentDelivery(
                    campaignId = it.optString("campaignId"),
                    status = it.optString("status", "QUEUED"),
                    error = it.optString("error").takeUnless(String::isBlank),
                    updatedAt = it.optString("updatedAt"),
                )
            },
        )
    }

    suspend fun searchStudents(
        school: String,
        query: String,
        classId: String = "",
        sectionId: String = "",
        gender: String = "",
        isRte: String = "",
    ): StudentSearchResult = withContext(Dispatchers.IO) {
        val encoded = java.net.URLEncoder.encode(query, "UTF-8")
        val encodedClassId = java.net.URLEncoder.encode(classId, "UTF-8")
        val encodedSectionId = java.net.URLEncoder.encode(sectionId, "UTF-8")
        val data = request(
            "GET",
            "api/v1/support/students?q=$encoded&classId=$encodedClassId&sectionId=$encodedSectionId&gender=$gender&isRte=$isRte",
            school,
        ).getJSONObject("data")
        val items = data.getJSONArray("students")
        val students = (0 until items.length()).map { index ->
            val item = items.getJSONObject(index)
            StudentOption(item.getString("id"), item.getString("admissionNo"), item.getString("fullName"),
                item.optString("academicYearName").takeUnless { it.isBlank() || it == "null" },
                item.optString("syllabusName").takeUnless { it.isBlank() || it == "null" },
                item.optString("branchName").takeUnless { it.isBlank() || it == "null" },
                item.optString("className").takeUnless { it.isBlank() || it == "null" },
                item.optString("sectionName").takeUnless { it.isBlank() || it == "null" })
        }
        val classItems = data.getJSONArray("classes")
        val sectionItems = data.getJSONArray("sections")
        StudentSearchResult(
            students = students,
            classes = (0 until classItems.length()).map { index ->
                val item = classItems.getJSONObject(index)
                StudentClassOption(item.getString("id"), item.getString("name"))
            },
            sections = (0 until sectionItems.length()).map { index ->
                val item = sectionItems.getJSONObject(index)
                StudentSectionOption(
                    item.getString("id"),
                    item.getString("name"),
                    item.getString("classId"),
                )
            },
        )
    }

    suspend fun create(school: String, subject: String, description: String, type: TicketType,
        priority: TicketPriority, studentId: String?): String = withContext(Dispatchers.IO) {
        val diagnostics = JSONObject()
            .put("appVersion", BuildConfig.VERSION_NAME)
            .put("appBuild", BuildConfig.VERSION_CODE.toString())
            .put("deviceModel", Build.MODEL)
            .put("manufacturer", Build.MANUFACTURER)
            .put("androidVersion", Build.VERSION.RELEASE)
        val body = JSONObject().put("subject", subject).put("description", description)
            .put("type", type.name).put("priority", priority.name).put("studentId", studentId)
            .put("diagnostics", diagnostics)
        request("POST", "api/v1/support/tickets", school, body).getJSONObject("data").getString("id")
    }

    suspend fun uploadAttachment(school: String, ticketId: String, attachment: PendingAttachment) =
        withContext(Dispatchers.IO) {
            multipartRequest(
                path = "api/v1/support/tickets/$ticketId/attachments",
                school = school,
                attachment = attachment,
            )
        }

    suspend fun downloadAttachment(
        school: String,
        ticketId: String,
        attachment: TicketAttachment,
    ): ByteArray = withContext(Dispatchers.IO) {
        downloadRequest(
            path = "api/v1/support/tickets/$ticketId/attachments/${attachment.id}",
            school = school,
        )
    }

    suspend fun reply(school: String, id: String, body: String, isInternal: Boolean = false, clientRequestId: String? = null, replyToId: String? = null, expectedUserId: String? = null) =
        withContext(Dispatchers.IO) {
            request(
                "POST",
                "api/v1/support/tickets/$id/messages",
                school,
                JSONObject()
                    .put("body", body)
                    .put("isInternal", isInternal)
                    .apply { if (clientRequestId != null) put("clientRequestId", clientRequestId); if (replyToId != null) put("replyToId", replyToId) },
                expectedUserId = expectedUserId,
            )
        }

    suspend fun updateStatus(school: String, id: String, status: TicketStatus) = withContext(Dispatchers.IO) {
        request("POST", "api/v1/support/tickets/$id", school, JSONObject().put("status", status.name))
    }

    suspend fun aiDraft(school: String, id: String): String = withContext(Dispatchers.IO) {
        request("POST", "api/v1/support/tickets/$id/draft", school, JSONObject()).getJSONObject("data").getString("draft")
    }

    suspend fun scheduleFollowUp(school: String, id: String, due: String?) = withContext(Dispatchers.IO) {
        request("POST", "api/v1/support/tickets/$id", school, JSONObject().put("followUpAt", due ?: JSONObject.NULL))
    }

    suspend fun updatePriority(school: String, id: String, priority: TicketPriority) = withContext(Dispatchers.IO) {
        request("POST", "api/v1/support/tickets/$id", school, JSONObject().put("priority", priority.name))
    }

    suspend fun assign(school: String, id: String, userId: String?) = withContext(Dispatchers.IO) {
        request(
            "POST",
            "api/v1/support/tickets/$id",
            school,
            JSONObject().put("assignedToId", userId ?: JSONObject.NULL),
        )
    }

    suspend fun updateLabels(school: String, id: String, labels: List<String>) = withContext(Dispatchers.IO) {
        request("POST", "api/v1/support/tickets/$id", school, JSONObject().put("labels", JSONArray(labels)))
    }

    suspend fun linkDuplicate(school: String, id: String, duplicateOfId: String?) = withContext(Dispatchers.IO) {
        request(
            "POST",
            "api/v1/support/tickets/$id",
            school,
            JSONObject().put("duplicateOfId", duplicateOfId ?: JSONObject.NULL),
        )
    }

    suspend fun retryParentDelivery(school: String, id: String) = withContext(Dispatchers.IO) {
        request("POST", "api/v1/support/tickets/$id/delivery/retry", school, JSONObject())
    }

    suspend fun bulkUpdate(
        school: String,
        ticketIds: List<String>,
        status: TicketStatus? = null,
        priority: TicketPriority? = null,
        assignedToId: String? = null,
        updateAssignment: Boolean = false,
    ) = withContext(Dispatchers.IO) {
        val body = JSONObject().put("ticketIds", JSONArray(ticketIds))
        status?.let { body.put("status", it.name) }
        priority?.let { body.put("priority", it.name) }
        if (updateAssignment) body.put("assignedToId", assignedToId ?: JSONObject.NULL)
        request("POST", "api/v1/support/tickets/bulk", school, body)
    }

    suspend fun analytics(school: String): SupportAnalytics = withContext(Dispatchers.IO) {
        val data = request("GET", "api/v1/support/analytics", school).getJSONObject("data")
        val attention = data.getJSONObject("attention")
        val month = data.getJSONObject("month")
        val categories = data.getJSONArray("byType")
        val workload = data.getJSONArray("staffWorkload")
        val dailyTrend = data.optJSONArray("dailyTrend") ?: JSONArray()
        SupportAnalytics(
            attention = AttentionAnalytics(
                open = attention.optInt("open"),
                active = attention.optInt("active"),
                urgent = attention.optInt("urgent"),
                unassigned = attention.optInt("unassigned"),
                waitingOverTwoDays = attention.optInt("waitingOverTwoDays"),
                newToday = attention.optInt("newToday"),
            ),
            month = MonthAnalytics(
                total = month.optInt("total"),
                resolved = month.optInt("resolved"),
                pending = month.optInt("pending"),
                resolutionRate = month.optDouble("resolutionRate"),
                averageResolutionHours = if (month.isNull("averageResolutionHours")) null
                    else month.optDouble("averageResolutionHours"),
                averageResponseHours = if (month.isNull("averageResponseHours")) null
                    else month.optDouble("averageResponseHours"),
            ),
            byType = (0 until categories.length()).map { index ->
                val item = categories.getJSONObject(index)
                CategoryAnalytics(item.getString("type"), item.optInt("count"))
            },
            staffWorkload = (0 until workload.length()).map { index ->
                val item = workload.getJSONObject(index)
                StaffWorkload(item.getString("userId"), item.getString("name"), item.optInt("active"), item.optDouble("averageResponseHours").takeIf { it.isFinite() }, item.optDouble("averageResolutionHours").takeIf { it.isFinite() },item.optInt("responseSamples"),item.optInt("resolutionSamples"))
            },
            dailyTrend = (0 until dailyTrend.length()).map { index ->
                val item = dailyTrend.getJSONObject(index)
                DailySupportTrend(item.getString("date"), item.optInt("created"), item.optInt("resolved"))
            },
        )
    }

    suspend fun staff(school: String): List<StaffOption> = withContext(Dispatchers.IO) {
        val items = request("GET", "api/v1/support/staff", school).getJSONArray("data")
        (0 until items.length()).map { index ->
            val item = items.getJSONObject(index)
            StaffOption(item.getString("id"), item.getString("name"), item.getString("role"), item.optInt("activeTickets", -1).takeIf { it >= 0 })
        }
    }

    suspend fun adminAccounts(school: String): AdminAccounts = withContext(Dispatchers.IO) {
        val data = request("GET", "api/v1/support/admin-accounts", school).getJSONObject("data")
        val items = data.getJSONArray("accounts")
        AdminAccounts((0 until items.length()).map { index ->
            val item = items.getJSONObject(index)
            AdminAccount(item.getString("id"), item.getString("userId"), item.getString("fullName"),
                item.optString("phone"), item.getString("role"), item.optString("designation"),
                item.getBoolean("isActive"), item.optString("email"), item.optString("emailStatus", "NOT_REGISTERED"))
        }, data.getString("actorUserId"))
    }

    suspend fun saveAdminAccount(school: String, accountId: String?, fullName: String,
        phone: String, role: String, designation: String?, isActive: Boolean, email: String? = null) = withContext(Dispatchers.IO) {
        val body = JSONObject().put("fullName", fullName).put("phone", phone)
            .put("role", role).put("isActive", isActive)
        if (designation != null) body.put("designation", designation)
        if (email != null) body.put("email", email)
        if (accountId == null) request("POST", "api/v1/support/admin-accounts", school, body)
        else request("POST", "api/v1/support/admin-accounts/$accountId", school, body)
    }

    suspend fun switchAccounts(school: String): List<AccountSwitchChoice> = withContext(Dispatchers.IO) {
        val items = request("GET", "api/v1/account-switch", school)
            .getJSONObject("data").optJSONArray("accounts") ?: JSONArray()
        (0 until items.length()).map { index ->
            val item = items.getJSONObject(index)
            AccountSwitchChoice(
                id = item.getString("id"),
                name = item.optString("name", "SchoolDB user"),
                role = item.optString("role", "Member"),
                detail = item.optString("detail"),
                current = item.optBoolean("current"),
            )
        }
    }

    suspend fun switchAccount(school: String, accountId: String): String? = withContext(Dispatchers.IO) {
        val data = request(
            "POST",
            "api/v1/account-switch",
            school,
            JSONObject().put("accountId", accountId),
        ).getJSONObject("data")
        data.optString("token").takeIf(String::isNotBlank)
    }

    private suspend fun token(school: String?, forceRefresh: Boolean = false): String {
        checkEmbeddedIdentity(school)
        Clerk.isInitialized.first { it }
        if (Clerk.activeSession == null) throw SupportSessionExpiredException()
        var value: String? = null
        Clerk.auth.getToken(GetTokenOptions(skipCache = forceRefresh))
            .onSuccess { value = it }
        value?.takeIf(String::isNotBlank)?.let {
            checkEmbeddedIdentity(school)
            if (BuildConfig.EMBEDDED_WORKSPACE) {
                val subject = runCatching {
                    JSONObject(String(android.util.Base64.decode(it.split(".")[1], android.util.Base64.URL_SAFE or android.util.Base64.NO_PADDING or android.util.Base64.NO_WRAP), Charsets.UTF_8)).optString("sub")
                }.getOrNull()
                if (subject != embeddedIdentity?.userId) throw SupportSessionExpiredException()
            }
            return it
        }
        if (Clerk.activeSession == null) throw SupportSessionExpiredException()
        // Token minting can fail offline while the restored session remains valid.
        // Only a missing session or a confirmed server 401 should clear local state.
        throw SupportNetworkException("Could not verify your session. Check your connection and retry.")
    }

    private suspend fun request(
        method: String,
        path: String,
        school: String?,
        body: JSONObject? = null,
        retryOnUnauthorized: Boolean = true,
        expectedUserId: String? = null,
    ): JSONObject {
        // Clerk session JWTs are intentionally short-lived. Normally the SDK refreshes them,
        // but a restored/backgrounded Android session can briefly hand us a stale cached token.
        // On the first 401, force-mint a fresh token and retry the API request exactly once.
        checkEmbeddedIdentity(school)
        val authToken = if (school != null) token(school, forceRefresh = !retryOnUnauthorized) else null
        if (expectedUserId != null) {
            val subject = runCatching {
                val payload = authToken.orEmpty().split(".")[1]
                JSONObject(String(android.util.Base64.decode(payload, android.util.Base64.URL_SAFE or android.util.Base64.NO_PADDING or android.util.Base64.NO_WRAP), Charsets.UTF_8)).optString("sub")
            }.getOrNull()
            if (subject != expectedUserId || Clerk.activeUser?.id != expectedUserId) throw SupportSessionExpiredException()
        }
        val connection = URL(BuildConfig.API_BASE_URL + path).openConnection() as HttpURLConnection
        return try {
            connection.requestMethod = method
            connection.connectTimeout = 15_000
            connection.readTimeout = 30_000
            connection.instanceFollowRedirects = false
            connection.setRequestProperty("Accept", "application/json")
            if (school != null) connection.setRequestProperty("x-school-slug", school)
            if (authToken != null) connection.setRequestProperty("Authorization", "Bearer $authToken")
            if (body != null) {
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json")
                connection.outputStream.bufferedWriter().use { it.write(body.toString()) }
            }
            val status = connection.responseCode
            val payload = (if (status in 200..299) connection.inputStream else connection.errorStream)
                ?.bufferedReader()?.use { it.readText() }.orEmpty()
            val json = try {
                if (payload.isBlank()) JSONObject() else JSONObject(payload)
            } catch (_: Exception) {
                if (status !in 200..299) {
                    throw SupportApiException(status, "Request failed (HTTP $status).")
                }
                throw SupportApiException(status, "The server returned an invalid response.")
            }
            val message = json.optString("message").ifBlank { json.optString("error") }
                .ifBlank { "Request failed (HTTP $status)." }
            if (status == HttpURLConnection.HTTP_UNAUTHORIZED) {
                if (school != null && retryOnUnauthorized) {
                    return request(
                        method = method,
                        path = path,
                        school = school,
                        body = body,
                        retryOnUnauthorized = false,
                        expectedUserId = expectedUserId,
                    )
                }
                throw SupportSessionExpiredException()
            }
            if (status !in 200..299) {
                throw SupportApiException(status, message)
            }
            json
        } catch (error: SupportSessionExpiredException) {
            throw error
        } catch (error: SupportApiException) {
            throw error
        } catch (error: UnknownHostException) {
            throw SupportNetworkException("No internet connection. Check your network and try again.", error)
        } catch (error: SocketTimeoutException) {
            throw SupportNetworkException("The request timed out. Please try again.", error)
        } catch (error: IOException) {
            throw SupportNetworkException("Could not reach SchoolDB. Check your connection and try again.", error)
        } finally {
            connection.disconnect()
        }
    }

    private suspend fun multipartRequest(
        path: String,
        school: String,
        attachment: PendingAttachment,
        retryOnUnauthorized: Boolean = true,
    ): JSONObject {
        val authToken = token(school, forceRefresh = !retryOnUnauthorized)
        val boundary = "SchoolDB-${System.currentTimeMillis()}"
        val connection = URL(BuildConfig.API_BASE_URL + path).openConnection() as HttpURLConnection
        return try {
            connection.requestMethod = "POST"
            connection.connectTimeout = 15_000
            connection.readTimeout = 60_000
            connection.doOutput = true
            connection.setRequestProperty("Accept", "application/json")
            connection.setRequestProperty("x-school-slug", school)
            connection.setRequestProperty("Authorization", "Bearer $authToken")
            connection.setRequestProperty("Content-Type", "multipart/form-data; boundary=$boundary")
            DataOutputStream(connection.outputStream).use { output ->
                val safeName = attachment.name.replace('"', '_')
                output.writeBytes("--$boundary\r\n")
                output.writeBytes("Content-Disposition: form-data; name=\"file\"; filename=\"$safeName\"\r\n")
                output.writeBytes("Content-Type: ${attachment.mimeType}\r\n\r\n")
                output.write(attachment.bytes)
                output.writeBytes("\r\n--$boundary--\r\n")
            }
            val status = connection.responseCode
            val payload = (if (status in 200..299) connection.inputStream else connection.errorStream)
                ?.bufferedReader()?.use { it.readText() }.orEmpty()
            if (status == HttpURLConnection.HTTP_UNAUTHORIZED && retryOnUnauthorized) {
                return multipartRequest(path, school, attachment, false)
            }
            val json = runCatching { if (payload.isBlank()) JSONObject() else JSONObject(payload) }
                .getOrElse { JSONObject() }
            if (status == HttpURLConnection.HTTP_UNAUTHORIZED) throw SupportSessionExpiredException()
            if (status !in 200..299) {
                throw SupportApiException(
                    status,
                    json.optString("message").ifBlank { "Attachment upload failed (HTTP $status)." },
                )
            }
            json
        } catch (error: SupportSessionExpiredException) {
            throw error
        } catch (error: SupportApiException) {
            throw error
        } catch (error: UnknownHostException) {
            throw SupportNetworkException("No internet connection. Check your network and try again.", error)
        } catch (error: SocketTimeoutException) {
            throw SupportNetworkException("The attachment upload timed out. Please try again.", error)
        } catch (error: IOException) {
            throw SupportNetworkException("Could not upload the attachment. Check your connection and try again.", error)
        } finally {
            connection.disconnect()
        }
    }

    private suspend fun downloadRequest(
        path: String,
        school: String,
        retryOnUnauthorized: Boolean = true,
    ): ByteArray {
        val authToken = token(school, forceRefresh = !retryOnUnauthorized)
        val connection = URL(BuildConfig.API_BASE_URL + path).openConnection() as HttpURLConnection
        return try {
            connection.requestMethod = "GET"
            connection.connectTimeout = 15_000
            connection.readTimeout = 60_000
            connection.instanceFollowRedirects = false
            connection.setRequestProperty("x-school-slug", school)
            connection.setRequestProperty("Authorization", "Bearer $authToken")
            val status = connection.responseCode
            if (status == HttpURLConnection.HTTP_UNAUTHORIZED && retryOnUnauthorized) {
                return downloadRequest(path, school, false)
            }
            if (status == HttpURLConnection.HTTP_UNAUTHORIZED) throw SupportSessionExpiredException()
            if (status !in 200..299) {
                val message = connection.errorStream?.bufferedReader()?.use { it.readText() }.orEmpty()
                val parsed = runCatching { JSONObject(message).optString("message") }.getOrNull()
                throw SupportApiException(status, parsed?.ifBlank { null } ?: "Attachment download failed (HTTP $status).")
            }
            connection.inputStream.use { input -> input.readBytesWithLimit() }
        } catch (error: SupportSessionExpiredException) {
            throw error
        } catch (error: SupportApiException) {
            throw error
        } catch (error: UnknownHostException) {
            throw SupportNetworkException("No internet connection. Check your network and try again.", error)
        } catch (error: SocketTimeoutException) {
            throw SupportNetworkException("The attachment download timed out. Please try again.", error)
        } catch (error: IOException) {
            throw SupportNetworkException("Could not download the attachment. Check your connection and try again.", error)
        } finally {
            connection.disconnect()
        }
    }
}

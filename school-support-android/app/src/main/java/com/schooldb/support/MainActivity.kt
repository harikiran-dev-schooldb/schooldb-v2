package com.schooldb.support

import android.Manifest
import android.app.Activity
import android.app.KeyguardManager
import android.os.Build
import android.os.Bundle
import android.content.Intent
import android.net.Uri
import android.content.pm.PackageManager
import android.util.Log
import android.view.WindowManager
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.content.edit
import com.google.firebase.messaging.FirebaseMessaging
import java.util.UUID
import java.io.File
import java.net.HttpURLConnection
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.ChevronRight
import androidx.compose.material.icons.outlined.Dashboard
import androidx.compose.material.icons.outlined.Email
import androidx.compose.material.icons.outlined.ConfirmationNumber
import androidx.compose.material.icons.outlined.BarChart
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.QrCode2
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Security
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.clerk.api.Clerk
import com.schooldb.support.tickets.*
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.delay
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import androidx.activity.compose.BackHandler
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel

class MainActivity : ComponentActivity() {
    private val notificationTicketId = mutableStateOf<String?>(null)
    private val notificationSchool = mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        notificationTicketId.value = intent.getStringExtra("ticketId")
        notificationSchool.value = intent.getStringExtra("schoolSlug")
        setContent { SupportTheme { SupportApp(notificationTicketId.value, notificationSchool.value) { notificationTicketId.value = null } } }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        notificationTicketId.value = intent.getStringExtra("ticketId")
        notificationSchool.value = intent.getStringExtra("schoolSlug")
    }
}

private fun maskEmail(email: String): String {
    val local = email.substringBefore('@')
    val domain = email.substringAfter('@', "")
    val maskedLocal = when {
        local.length <= 2 -> local.take(1) + "•"
        else -> local.take(2) + "•".repeat((local.length - 2).coerceAtMost(6))
    }
    return "$maskedLocal@$domain"
}

@Composable
internal fun SupportApp(
    notificationTicketId: String?, notificationSchool: String?,
    embeddedSchool: String? = null, onExitWorkspace: () -> Unit = {},
    onNotificationConsumed: () -> Unit,
) {
    val context = LocalContext.current
    val authViewModel: SupportAuthViewModel = viewModel()
    val authState by authViewModel.state.collectAsStateWithLifecycle()
    val school = embeddedSchool ?: authState.school.ifBlank { context.getSharedPreferences("support_session", 0).getString("school", "").orEmpty() }
    val dark = MaterialTheme.colorScheme.background.red < .3f
    com.schooldb.mobile.ui.theme.SchoolBrandingTheme(school, BuildConfig.API_BASE_URL, dark) {
        SupportAppContent(notificationTicketId, notificationSchool, embeddedSchool, onExitWorkspace, onNotificationConsumed)
    }
}

@Composable
private fun SupportAppContent(
    notificationTicketId: String?, notificationSchool: String?,
    embeddedSchool: String? = null, onExitWorkspace: () -> Unit = {},
    onNotificationConsumed: () -> Unit,
) {
    val context = LocalContext.current
    val preferences = context.getSharedPreferences("support_session", 0)
    val api = remember { SupportRepository() }
    val ticketCache = remember { SupportTicketCache(context) }
    val replyOutbox = remember { SupportReplyOutbox(context) }
    val ticketViewModel: SupportTicketViewModel = viewModel()
    val ticketState by ticketViewModel.state.collectAsStateWithLifecycle()
    val authViewModel: SupportAuthViewModel = viewModel()
    val authState by authViewModel.state.collectAsStateWithLifecycle()
    val adminViewModel: SupportAdminViewModel = viewModel()
    val adminState by adminViewModel.state.collectAsStateWithLifecycle()
    val scope = rememberCoroutineScope()
    val savedSchool = remember {
        embeddedSchool ?: preferences.getString("school", "").orEmpty()
    }
    LaunchedEffect(savedSchool) {
        authViewModel.initializeSchool(savedSchool)
    }
    val clerkInitialized by Clerk.isInitialized.collectAsStateWithLifecycle()
    val clerkUser by Clerk.userFlow.collectAsStateWithLifecycle()
    val clerkSession by Clerk.sessionFlow.collectAsStateWithLifecycle()
    val sessionReady = clerkInitialized && clerkSession?.status == com.clerk.api.session.Session.SessionStatus.ACTIVE
    val cacheUserId = clerkUser?.id.orEmpty()
    var startupLoadFinished by remember(authState.school, clerkSession?.id) { mutableStateOf(false) }
    val school = authState.school
    val phone = authState.phone
    val email = authState.email
    val code = authState.code
    var page by remember { mutableStateOf(SupportPage.LOADING) }
    var accountVerificationPage by remember { mutableStateOf(SupportPage.OTP) }
    var busy by remember { mutableStateOf(false) }
    var busyAction by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf("") }
    var notice by remember { mutableStateOf("") }
    var dashboardTab by remember { mutableStateOf(DashboardTab.OVERVIEW) }
    var requestedTicketFilter by remember { mutableStateOf<String?>(null) }
    var signingOut by remember { mutableStateOf(false) }
    var showSignOutConfirmation by remember { mutableStateOf(false) }
    var accountProfile by remember(school) { mutableStateOf<SupportAccountProfile?>(null) }
    var profileLoading by remember(school) { mutableStateOf(false) }
    var profileError by remember(school) { mutableStateOf<String?>(null) }
    var switchAccounts by remember(school) { mutableStateOf<List<AccountSwitchChoice>>(emptyList()) }
    var switchAccountsLoading by remember(school) { mutableStateOf(false) }
    var switchAccountsError by remember(school) { mutableStateOf<String?>(null) }
    var switchingAccountId by remember(school) { mutableStateOf<String?>(null) }
    var accountSwitchInProgress by remember(school) { mutableStateOf(false) }
    var ticketDraft by remember(school) { mutableStateOf(TicketDraft()) }
    val replyDrafts = remember(school, cacheUserId) { mutableStateMapOf<String, String>() }
    var resendSeconds by remember { mutableIntStateOf(0) }
    var resumeVersion by remember { mutableIntStateOf(0) }
    var secureReentry by remember {
        mutableStateOf(preferences.getBoolean("secure_reentry", false))
    }
    var overdueRemindersEnabled by remember {
        mutableStateOf(preferences.getBoolean("overdue_reminders", true))
    }
    var lastOverdueReminderCount by remember(school) { mutableIntStateOf(0) }
    var appLocked by rememberSaveable { mutableStateOf(false) }
    var hasBackgrounded by rememberSaveable { mutableStateOf(false) }
    var unlockAttempt by rememberSaveable { mutableIntStateOf(0) }
    val identitySchool = school.ifBlank { savedSchool }
    val identityCache = remember { SchoolIdentityCache(context) }
    var identity by remember(identitySchool) { mutableStateOf<SchoolIdentity?>(null) }
    var identityCacheLoaded by remember(identitySchool) { mutableStateOf(false) }
    var manualRefreshing by remember(school) { mutableStateOf(false) }
    LaunchedEffect(identitySchool) {
        identity = if (identitySchool.isNotBlank()) identityCache.read(identitySchool) else null
        identityCacheLoaded = true
    }
    var alertsEnabled by remember { mutableStateOf(true) }
    val lifecycleOwner = androidx.lifecycle.compose.LocalLifecycleOwner.current
    val unlockLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.StartActivityForResult(),
    ) { result -> appLocked = result.resultCode != Activity.RESULT_OK }
    val isAuthenticated = school.isNotBlank() && sessionReady
    LaunchedEffect(isAuthenticated, school, cacheUserId) {
        preferences.edit { if (isAuthenticated && cacheUserId.isNotBlank()) putString("notification_owner", cacheUserId) else remove("notification_owner") }
    }
    DisposableEffect(lifecycleOwner, isAuthenticated, secureReentry) {
        val observer = androidx.lifecycle.LifecycleEventObserver { _, event ->
            if (event == androidx.lifecycle.Lifecycle.Event.ON_RESUME) resumeVersion++
            if (
                event == androidx.lifecycle.Lifecycle.Event.ON_STOP &&
                shouldLockSupportApp(isAuthenticated, secureReentry)
            ) {
                hasBackgrounded = true
                appLocked = true
            }
            if (!isAuthenticated) {
                appLocked = false
                hasBackgrounded = false
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }
    LaunchedEffect(appLocked, unlockAttempt, isAuthenticated, secureReentry) {
        if (!appLocked || !hasBackgrounded || !shouldLockSupportApp(isAuthenticated, secureReentry)) {
            return@LaunchedEffect
        }
        val intent = context.supportUnlockIntent()
        if (intent == null) {
            preferences.edit { putBoolean("secure_reentry", false) }
            secureReentry = false
            appLocked = false
        } else {
            unlockLauncher.launch(intent)
        }
    }
    LaunchedEffect(school, clerkUser, resumeVersion, identityCacheLoaded) {
        val notificationManager = context.getSystemService(android.app.NotificationManager::class.java)
        val supportChannelsEnabled = listOf("support_updates_v2", "support_urgent_v2").any { channelId ->
            notificationManager.getNotificationChannel(channelId)?.importance != android.app.NotificationManager.IMPORTANCE_NONE
        }
        alertsEnabled = androidx.core.app.NotificationManagerCompat.from(context).areNotificationsEnabled() &&
            supportChannelsEnabled
        if (school.isNotBlank() && clerkUser != null && identityCacheLoaded) {
            try {
                val fresh = loadSchoolIdentity(school)
                identity = fresh
                identityCache.write(school, fresh)
            }
            catch (cancelled: CancellationException) { throw cancelled }
            catch (_: Exception) { /* Keep the last successfully loaded school identity. */ }
        }
    }

    LaunchedEffect(resendSeconds) {
        if (resendSeconds > 0) {
            delay(1_000)
            resendSeconds -= 1
        }
    }

    val notificationPermission = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted -> alertsEnabled = granted }
    LaunchedEffect(page, school, clerkSession?.id, sessionReady, resumeVersion) {
        if (page == SupportPage.DASHBOARD && school.isNotBlank() && sessionReady &&
            BuildConfig.FIREBASE_CONFIGURED) {
            val pushPreferences = context.getSharedPreferences("support_push", 0)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                !pushPreferences.getBoolean("permission_requested", false) &&
                ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
            ) {
                pushPreferences.edit { putBoolean("permission_requested", true) }
                notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
            // A startup worker may have completed before login or may still be backing off
            // while Clerk restores its session. Replace it once the authenticated school is
            // known so this account is registered immediately, independent of ticket loading.
            com.schooldb.support.notifications.SupportPushSync.enqueue(context, replace = true)
        }
    }

    var confirmLeaveTicket by remember(school) { mutableStateOf(false) }
    fun leaveTicketForm() {
        if (busy) return
        if (ticketDraft != TicketDraft()) confirmLeaveTicket = true
        else page = SupportPage.DASHBOARD
    }
    if (confirmLeaveTicket && page == SupportPage.CREATE_TICKET) {
        AlertDialog(
            onDismissRequest = { confirmLeaveTicket = false },
            title = { Text("Leave this ticket draft?") },
            text = { Text("Your unsent draft is kept in this session. You can return to it from New ticket.") },
            confirmButton = { TextButton(onClick = { confirmLeaveTicket = false; page = SupportPage.DASHBOARD }) { Text("Keep draft and leave") } },
            dismissButton = { TextButton(onClick = { confirmLeaveTicket = false }) { Text("Keep editing") } },
        )
    }
    BackHandler(enabled = page != SupportPage.LOGIN && (page != SupportPage.DASHBOARD || dashboardTab != DashboardTab.OVERVIEW)) {
    when {
        page == SupportPage.DASHBOARD && dashboardTab != DashboardTab.OVERVIEW -> dashboardTab = DashboardTab.OVERVIEW
        else -> when (page) {
        SupportPage.OTP -> page = SupportPage.LOGIN
        SupportPage.EMAIL_LOGIN -> page = SupportPage.LOGIN
        SupportPage.EMAIL_OTP -> page = SupportPage.EMAIL_LOGIN
        SupportPage.ACCOUNTS -> page = accountVerificationPage
        SupportPage.CREATE_TICKET -> leaveTicketForm()
        SupportPage.TICKET_DETAIL, SupportPage.ADMINS -> if (!busy) page = SupportPage.DASHBOARD
        SupportPage.ADMIN_FORM -> page = SupportPage.ADMINS
        else -> page = SupportPage.DASHBOARD
    }
    }
}

    fun handleSessionExpired() {
        if (embeddedSchool != null) { onExitWorkspace(); return }
        if (cacheUserId.isNotBlank()) ticketCache.clear(cacheUserId, school)
        preferences.edit { remove("school"); remove("notification_owner") }
        ticketViewModel.reset()
        adminViewModel.reset()
        authViewModel.clearCredentials()
        page = SupportPage.LOGIN
        error = "Your session has expired. Please sign in again."
    }

    fun run(actionId: String? = null, action: suspend () -> Unit) {
        if (busy) return
        busy = true
        busyAction = actionId
        error = ""
        notice = ""
        scope.launch {
            try {
                action()
            } catch (e: CancellationException) {
                throw e
            } catch (e: SupportSessionExpiredException) {
                handleSessionExpired()
            } catch (e: Exception) {
                error = e.message ?: "Request failed."
            } finally {
                busy = false
                busyAction = null
            }
        }
    }

    fun loadProfile() {
        if (profileLoading || school.isBlank()) return
        profileLoading = true
        profileError = null
        scope.launch {
            try {
                accountProfile = api.profile(school)
            } catch (e: SupportSessionExpiredException) {
                handleSessionExpired()
            } catch (e: Exception) {
                profileError = e.message ?: "Could not load your profile."
            } finally {
                profileLoading = false
            }
        }
    }

    fun loadSwitchAccounts() {
        if (switchAccountsLoading || school.isBlank()) return
        switchAccountsLoading = true
        switchAccountsError = null
        scope.launch {
            try {
                switchAccounts = api.switchAccounts(school)
            } catch (e: SupportSessionExpiredException) {
                handleSessionExpired()
            } catch (e: Exception) {
                switchAccountsError = e.message ?: "Could not load linked accounts."
            } finally {
                switchAccountsLoading = false
            }
        }
    }

    fun signOutNow() {
        if (embeddedSchool != null) { onExitWorkspace(); return }
        if (signingOut) return
        signingOut = true
        page = SupportPage.LOGIN
        preferences.edit { remove("school"); remove("notification_owner") }
        context.getSystemService(android.app.NotificationManager::class.java).cancelAll()
        context.getSharedPreferences("support_push", 0).edit { putBoolean("delete_token", true) }
        scope.launch {
            val pushPreferences = context.getSharedPreferences("support_push", 0)
            try {
                pushPreferences.getString("installation_id", null)?.let { installationId ->
                    try {
                        api.unregisterPushDevice(school, installationId)
                        pushPreferences.edit {
                            remove("pending_unregister_school")
                            remove("pending_unregister_installation_id")
                        }
                    } catch (_: Exception) {
                        pushPreferences.edit {
                            putString("pending_unregister_school", school)
                            putString("pending_unregister_installation_id", installationId)
                        }
                    }
                }
                api.signOut()
            } catch (exception: Exception) {
                Log.w("SupportAuth", "Remote sign out cleanup failed", exception)
            } finally {
                preferences.edit { remove("school"); remove("notification_owner") }
                if (cacheUserId.isNotBlank()) ticketCache.clear(cacheUserId, school)
                ticketViewModel.reset()
                adminViewModel.reset()
                authViewModel.clearAll()
                accountProfile = null
                switchAccounts = emptyList()
                ticketDraft = TicketDraft()
                replyDrafts.clear()
                dashboardTab = DashboardTab.OVERVIEW
                requestedTicketFilter = null
                com.schooldb.support.notifications.SupportPushSync.enqueue(context, replace = true)
                signingOut = false
                page = SupportPage.LOGIN
            }
        }
    }
    suspend fun loadTickets(
        filter: String = ticketState.filter,
        query: String = ticketState.query,
        targetPage: Int = ticketState.page,
        priority: String = ticketState.priorityFilter,
        type: String = ticketState.typeFilter,
        source: String = ticketState.sourceFilter,
    ) {
        ticketViewModel.loadTickets(
            school = school,
            filter = filter,
            query = query,
            targetPage = targetPage,
            priority = priority,
            type = type,
            source = source,
            cache = if (embeddedSchool == null) ticketCache else null,
            cacheUserId = cacheUserId.takeIf(String::isNotBlank),
        )
    }

    suspend fun loadDetail(id: String) {
        ticketViewModel.loadDetail(school, id)
        replyDrafts[id] = cacheUserId.takeIf(String::isNotBlank)
            ?.let { replyOutbox.draft(it, school, id) }
            .orEmpty()
        page = SupportPage.TICKET_DETAIL
    }

    suspend fun refreshTicketAfterMutation(id: String) {
        ticketViewModel.loadDetail(school, id)
        ticketViewModel.loadTickets(
            school,
            cache = if (embeddedSchool == null) ticketCache else null,
            cacheUserId = cacheUserId.takeIf(String::isNotBlank),
        )
        ticketViewModel.invalidateAnalytics()
    }

    LaunchedEffect(page, dashboardTab, school, sessionReady) {
        if (page == SupportPage.DASHBOARD && dashboardTab == DashboardTab.PROFILE &&
            sessionReady
        ) {
            if (accountProfile == null && !profileLoading) loadProfile()
            if (embeddedSchool == null && switchAccounts.isEmpty() && !switchAccountsLoading) loadSwitchAccounts()
        }
    }

    val pushUpdate by com.schooldb.support.notifications.SupportMessagingService.updates.collectAsStateWithLifecycle()
    var supportUpdates by remember(school, cacheUserId) { mutableStateOf<SupportUpdates?>(null) }
    var updatesError by remember(school, cacheUserId) { mutableStateOf<String?>(null) }
    var updatesLoading by remember(school, cacheUserId) { mutableStateOf(false) }
    var updatesRefresh by remember(school, cacheUserId) { mutableIntStateOf(0) }
    LaunchedEffect(school, cacheUserId, sessionReady, page, resumeVersion, pushUpdate, updatesRefresh, dashboardTab) {
        if (!sessionReady || school.isBlank() || cacheUserId.isBlank() || page != SupportPage.DASHBOARD) return@LaunchedEffect
        updatesLoading = true
        updatesError = null
        try {
            supportUpdates = api.updates(school)
        } catch (e: CancellationException) {
            throw e
        } catch (e: SupportSessionExpiredException) {
            handleSessionExpired()
        } catch (e: Exception) {
            updatesError = e.message ?: "Could not load updates. Try again."
        } finally {
            updatesLoading = false
        }
    }
    var personalWork by remember(school, cacheUserId) { mutableStateOf<PersonalWorkspace?>(null) }
    var workLoading by remember(school, cacheUserId) { mutableStateOf(false) }
    var workError by remember(school, cacheUserId) { mutableStateOf<String?>(null) }
    var workRefresh by remember(school, cacheUserId) { mutableIntStateOf(0) }
    LaunchedEffect(school, cacheUserId, sessionReady, page, dashboardTab, resumeVersion, pushUpdate, workRefresh) {
        if (!sessionReady || school.isBlank() || cacheUserId.isBlank() || page != SupportPage.DASHBOARD || dashboardTab != DashboardTab.OVERVIEW) return@LaunchedEffect
        workLoading = true
        workError = null
        try {
            personalWork = api.workspace(school)
        } catch (e: CancellationException) {
            throw e
        } catch (e: SupportSessionExpiredException) {
            handleSessionExpired()
        } catch (e: Exception) {
            workError = e.message ?: "Could not load your work."
        } finally {
            workLoading = false
        }
    }
    LaunchedEffect(ticketState.ticketsLoaded, ticketState.isAdmin, dashboardTab) {
        if (ticketState.ticketsLoaded && !ticketState.isAdmin && dashboardTab == DashboardTab.ANALYTICS) {
            dashboardTab = DashboardTab.OVERVIEW
        }
    }
    var refreshedEvent by remember(school) { mutableStateOf(resumeVersion to pushUpdate.second) }
    LaunchedEffect(resumeVersion, pushUpdate, page, busy, ticketState.ticketsLoading) {
        val event = resumeVersion to pushUpdate.second
        if (event == refreshedEvent || busy || signingOut || ticketState.ticketsLoading ||
            !ticketState.ticketsLoaded || Clerk.activeSession == null ||
            page !in listOf(SupportPage.DASHBOARD, SupportPage.TICKET_DETAIL)) return@LaunchedEffect
        refreshedEvent = event
        // Launch outside this effect so loading-state updates do not cancel the request.
        run {
            loadTickets()
            if (page == SupportPage.TICKET_DETAIL) ticketState.detail?.id?.let { ticketViewModel.loadDetail(school, it) }
            ticketViewModel.invalidateAnalytics()
            if (ticketState.isAdmin && page == SupportPage.DASHBOARD && dashboardTab in listOf(DashboardTab.OVERVIEW, DashboardTab.ANALYTICS)) ticketViewModel.loadAnalytics(school)
        }
    }

    LaunchedEffect(page, school, ticketState.isAdmin, dashboardTab) {
        if (page == SupportPage.DASHBOARD && ticketState.isAdmin && school.isNotBlank() && dashboardTab in listOf(DashboardTab.OVERVIEW, DashboardTab.ANALYTICS)) {
            try {
                ticketViewModel.loadAnalytics(school)
            } catch (e: SupportSessionExpiredException) {
                handleSessionExpired()
            }
        }
    }

    LaunchedEffect(ticketState.analytics?.attention?.waitingOverTwoDays, overdueRemindersEnabled) {
        val overdue = ticketState.analytics?.attention?.waitingOverTwoDays ?: 0
        if (overdueRemindersEnabled && overdue > 0 && overdue != lastOverdueReminderCount) {
            notice = "$overdue support ${if (overdue == 1) "ticket has" else "tickets have"} been waiting over two days."
        }
        lastOverdueReminderCount = overdue
    }

    val online by rememberSupportOnline()
    var outboxRetry by remember(school, cacheUserId) { mutableIntStateOf(0) }
    var outboxCount by remember(school, cacheUserId) { mutableIntStateOf(0) }
    var outboxSyncing by remember(school, cacheUserId) { mutableStateOf(false) }
    var showOutbox by remember(school, cacheUserId) { mutableStateOf(false) }
    var discardReplyKey by remember(school, cacheUserId) { mutableStateOf<String?>(null) }
    val outboxPreferences = remember { context.getSharedPreferences("support_reply_outbox", 0) }
    var outboxVersion by remember(school, cacheUserId) { mutableIntStateOf(0) }
    DisposableEffect(outboxPreferences, school, cacheUserId) {
        val listener = android.content.SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
            if (key == "pending") outboxVersion++
        }
        outboxPreferences.registerOnSharedPreferenceChangeListener(listener)
        onDispose { outboxPreferences.unregisterOnSharedPreferenceChangeListener(listener) }
    }
    LaunchedEffect(sessionReady, school, cacheUserId, resumeVersion, outboxRetry, online) {
        if (!sessionReady || school.isBlank() || cacheUserId.isBlank()) return@LaunchedEffect
        val queued = replyOutbox.pending().filter { it.school == school && it.userId == cacheUserId }
        outboxCount = queued.size
        if (queued.any { !it.failed }) com.schooldb.support.tickets.SupportReplySync.enqueue(context, cacheUserId, school)
    }
    LaunchedEffect(outboxVersion, school, cacheUserId) {
        val previous = outboxCount
        outboxCount = replyOutbox.pending().count { it.school == school && it.userId == cacheUserId }
        if (outboxCount < previous && sessionReady) {
            ticketState.detail?.id?.let { id -> if (page == SupportPage.TICKET_DETAIL) ticketViewModel.loadDetail(school, id) }
        }
    }

    if (showOutbox) {
        val queued = replyOutbox.pending().filter { it.school == school && it.userId == cacheUserId }
        AlertDialog(onDismissRequest = { showOutbox = false }, title = { Text("Reply sync centre") }, text = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                if (queued.isEmpty()) Text("All replies are synced.")
                queued.forEach { pending ->
                    Text(if (pending.failed) "Needs review" else "Waiting to send", fontWeight = FontWeight.Bold)
                    Text(pending.body.take(160), color = Muted)
                    if (pending.failed) Row {
                        TextButton(enabled = !outboxSyncing, onClick = { replyOutbox.setFailed(pending.key, false); showOutbox = false; outboxRetry++ }) { Text("Retry") }
                        TextButton(enabled = !outboxSyncing, onClick = { discardReplyKey = pending.key }) { Text("Discard") }
                    }
                }
            }
        }, confirmButton = { TextButton(onClick = { showOutbox = false; outboxRetry++ }, enabled = !outboxSyncing) { Text("Sync now") } }, dismissButton = { TextButton(onClick = { showOutbox = false }) { Text("Close") } })
    }
    discardReplyKey?.let { key ->
        AlertDialog(onDismissRequest = { discardReplyKey = null }, title = { Text("Discard saved reply?") },
            text = { Text("This removes only the local queued reply. Verify the ticket before discarding.") },
            confirmButton = { TextButton(onClick = {
                if (!outboxSyncing && replyOutbox.pending().any { it.key == key && it.userId == cacheUserId && it.school == school && it.failed }) {
                    replyOutbox.remove(key)
                    outboxCount = replyOutbox.pending().count { it.school == school && it.userId == cacheUserId }
                }
                discardReplyKey = null; showOutbox = false
            }) { Text("Discard") } },
            dismissButton = { TextButton(onClick = { discardReplyKey = null }) { Text("Keep") } })
    }

    LaunchedEffect(page, school, ticketState.isAdmin) {
        if (page in listOf(SupportPage.DASHBOARD, SupportPage.TICKET_DETAIL) && ticketState.isAdmin && school.isNotBlank()) {
            try {
                ticketViewModel.loadStaff(school)
            } catch (e: SupportSessionExpiredException) {
                handleSessionExpired()
            } catch (e: Exception) {
                error = e.message ?: "Could not load staff options."
            }
        }
    }

    LaunchedEffect(notificationTicketId, page, school) {
        val ticketId = notificationTicketId ?: return@LaunchedEffect
        if (school.isBlank() || Clerk.activeSession == null ||
            page in listOf(
                SupportPage.LOADING,
                SupportPage.LOGIN,
                SupportPage.EMAIL_LOGIN,
                SupportPage.OTP,
                SupportPage.EMAIL_OTP,
                SupportPage.ACCOUNTS,
            )
        ) return@LaunchedEffect
        if (notificationSchool != school) {
            onNotificationConsumed()
            return@LaunchedEffect
        }

        try {
            loadDetail(ticketId)
            onNotificationConsumed()
        } catch (e: SupportSessionExpiredException) {
            // Keep the ticket id pending so it can open after the user signs in again.
            handleSessionExpired()
        } catch (e: SupportApiException) {
            error = when (e.statusCode) {
                HttpURLConnection.HTTP_FORBIDDEN ->
                    "You do not have permission to open this support ticket."
                HttpURLConnection.HTTP_NOT_FOUND ->
                    "This support ticket is no longer available."
                else -> e.message
            }
            // Consume only terminal deep-link failures. Server errors can be retried.
            if (e.statusCode == HttpURLConnection.HTTP_FORBIDDEN ||
                e.statusCode == HttpURLConnection.HTTP_NOT_FOUND
            ) {
                onNotificationConsumed()
            }
        } catch (e: SupportNetworkException) {
            // Keep the ticket id pending. Retrying or reconnecting should still open it.
            error = e.message
        } catch (e: Exception) {
            error = e.message ?: "Could not open the ticket from the notification."
        }
    }

    suspend fun finishLogin(token: String) {
        api.activate(token)
        preferences.edit { putString("school", school) }
        ticketViewModel.reset()
        page = SupportPage.DASHBOARD
    }
    // Clerk initialization is asynchronous. Observe its restored user state instead of
    // reading activeSession once during process startup; this keeps the user signed in
    // after swiping the app away or rebooting the device.
    LaunchedEffect(clerkInitialized, clerkUser, school, signingOut) {
        if (signingOut) return@LaunchedEffect
        if (accountSwitchInProgress) {
            page = SupportPage.LOADING
            return@LaunchedEffect
        }
        if (BuildConfig.CLERK_PUBLISHABLE_KEY.isBlank()) {
            error = "Configure CLERK_PUBLISHABLE_KEY before signing in."
            page = SupportPage.LOGIN
            return@LaunchedEffect
        }
        if (!clerkInitialized) {
            page = SupportPage.LOADING
            return@LaunchedEffect
        }
        if (school.isNotBlank() && clerkUser != null) {
            page = SupportPage.DASHBOARD
        } else if (page == SupportPage.LOADING) {
            page = SupportPage.LOGIN
        }
    }
    LaunchedEffect(page, school, sessionReady) {
        if (page == SupportPage.DASHBOARD && school.isNotBlank() && !startupLoadFinished && sessionReady) {
            if (embeddedSchool == null && cacheUserId.isNotBlank()) {
                ticketViewModel.restoreCachedTickets(ticketCache, cacheUserId, school)
            }
            // Draw the dashboard before starting its first network request.
            withFrameNanos { }
            try {
                // Session restoration and token availability can finish separately.
                // Retry transient startup failures without requiring a pull gesture.
                for (attempt in 0..2) {
                    try {
                        loadTickets()
                        startupLoadFinished = true
                        break
                    } catch (network: SupportNetworkException) {
                        if (attempt == 2) throw network
                        delay(1_000L * (attempt + 1))
                    }
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: SupportSessionExpiredException) {
                handleSessionExpired()
            } catch (e: Exception) {
                startupLoadFinished = true
                if (!ticketViewModel.state.value.ticketsLoaded) {
                    error = e.message ?: "Could not load tickets. Pull down to retry."
                }
            }
        }
    }

    Box(Modifier.fillMaxSize()) {
        Scaffold(
            modifier = Modifier.fillMaxSize().background(Canvas).safeDrawingPadding(),
            containerColor = Canvas,
            contentWindowInsets = WindowInsets(0, 0, 0, 0),
            bottomBar = {
                if (page == SupportPage.DASHBOARD) {
                    SupportNavigationDock(dashboardTab.label, ticketState.isAdmin, supportUpdates?.unreadCount ?: 0) { label ->
                        dashboardTab = DashboardTab.entries.first { it.label == label }
                    }
                }
            },
            topBar = {
                if (page in listOf(SupportPage.DASHBOARD, SupportPage.CREATE_TICKET, SupportPage.TICKET_DETAIL, SupportPage.ADMINS, SupportPage.ADMIN_FORM)) {
                    SupportHeaderSurface {
                        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp),
                            horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Row(Modifier.weight(1f), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                if (page == SupportPage.DASHBOARD && embeddedSchool != null) SupportHeaderAction(onClick = onExitWorkspace) {
                                    Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Return to SchoolDB", tint = Indigo)
                                } else if (page == SupportPage.DASHBOARD) SchoolIdentityMark(identity, Modifier.size(42.dp), loading = !identityCacheLoaded)
                                else SupportHeaderAction(
                                    onClick = { if (page == SupportPage.CREATE_TICKET) leaveTicketForm() else if (!busy) page = if (page == SupportPage.ADMIN_FORM) SupportPage.ADMINS else SupportPage.DASHBOARD },
                                ) {
                                    Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Back", tint = Indigo)
                                }
                                Column {
                                    Text(identity?.name ?: school, maxLines = 1, overflow = TextOverflow.Ellipsis,
                                        style = MaterialTheme.typography.labelMedium, color = Muted, fontWeight = FontWeight.Medium)
                                    Text(when (page) {
                                        SupportPage.DASHBOARD -> when (dashboardTab) {
                                            DashboardTab.OVERVIEW -> "Support Desk"
                                            DashboardTab.TICKETS -> "Ticket inbox"
                                            DashboardTab.ANALYTICS -> "Analytics"
                                            DashboardTab.PROFILE -> "My Profile"
                                            DashboardTab.UPDATES -> "Updates"
                                        }
                                        SupportPage.CREATE_TICKET -> "New ticket"
                                        SupportPage.TICKET_DETAIL -> "Ticket details"
                                        SupportPage.ADMINS -> "Administrators"
                                        else -> if (adminState.selected == null) "Add administrator" else "Edit administrator"
                                    },
                                        fontSize = 19.sp, lineHeight = 24.sp, color = Ink, fontWeight = FontWeight.Bold)
                                }
                            }
                            if (page == SupportPage.DASHBOARD) SupportHeaderAction(
                                onClick = { dashboardTab = DashboardTab.UPDATES },
                            ) {
                                val unread = supportUpdates?.unreadCount ?: 0
                                BadgedBox(badge = { if (unread > 0) Badge { Text(if (unread > 99) "99+" else unread.toString()) } }) {
                                    Icon(Icons.Outlined.Notifications, contentDescription = "Updates, $unread unread", tint = Indigo)
                                }
                            }
                        }
                    }
                }
            },
        ) { padding ->
            Column(Modifier.fillMaxSize().padding(padding)) {
            if (page == SupportPage.DASHBOARD && !alertsEnabled && embeddedSchool == null) {
                TextButton(onClick = {
                    context.startActivity(Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                        .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, context.packageName))
                }, modifier = Modifier.fillMaxWidth()) {
                    Text("Ticket alerts are off · Enable notifications")
                }
            }
            if (sessionReady && school.isNotBlank() && outboxCount > 0 && page in listOf(SupportPage.DASHBOARD, SupportPage.TICKET_DETAIL)) {
                Surface(color = Color(0xFFFFF4DB), modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 4.dp), shape = RoundedCornerShape(12.dp)) {
                    Row(Modifier.padding(horizontal = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text("$outboxCount saved replies · ${if(outboxSyncing) "Syncing" else "Pending / failed"}", modifier = Modifier.weight(1f), color = Ink, style = MaterialTheme.typography.bodySmall)
                        TextButton(onClick = { showOutbox = true }, enabled = !busy) { Text("Sync centre") }
                    }
                }
            }
            if (notice.isNotBlank()) Surface(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 8.dp),
                color = Color(0xFFE9F7EF), shape = RoundedCornerShape(14.dp)) {
                Text(notice, Modifier.padding(14.dp), color = Color(0xFF16704C),
                    style = MaterialTheme.typography.bodyMedium)
            }
            if (error.isNotBlank()) Surface(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 8.dp),
                color = Color(0xFFFFF0F0), shape = RoundedCornerShape(14.dp)) {
                Text(error, Modifier.padding(14.dp), color = MaterialTheme.colorScheme.error,
                    style = MaterialTheme.typography.bodyMedium)
            }
            if (busy && busyAction == null) LinearProgressIndicator(
                Modifier.fillMaxWidth().height(2.dp),
                color = Indigo,
                trackColor = Indigo.copy(alpha = 0.08f),
            )
            when (page) {
                SupportPage.LOADING -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        SchoolIdentityMark(identity, Modifier.size(68.dp), loading = !identityCacheLoaded)
                        Spacer(Modifier.height(18.dp))
                        CircularProgressIndicator(Modifier.size(28.dp), strokeWidth = 3.dp)
                        Spacer(Modifier.height(12.dp))
                        Text(
                            if (accountSwitchInProgress) "Switching account or role…" else "Preparing your support desk",
                            color = Muted,
                            style = MaterialTheme.typography.bodyMedium,
                        )
                    }
                }
                SupportPage.LOGIN -> AuthShell("School Support", "Enter your school code and registered mobile number.") {
                    Text("YOUR SCHOOL", style = MaterialTheme.typography.labelSmall, color = Indigo, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(12.dp))
                    SupportField(school, authViewModel::setSchool, "School code", enabled = !busy && !signingOut)
                    Spacer(Modifier.height(16.dp))
                    SupportField(phone, authViewModel::setPhone, "Mobile number", keyboardType = KeyboardType.Phone,
                        enabled = !busy && !signingOut)
                    Spacer(Modifier.height(20.dp))
                    PrimaryAction(
                        "Send WhatsApp code",
                        !busy && !signingOut && school.isNotBlank() && phone.length == 10,
                        loading = busyAction == "send-whatsapp",
                        onClick = { run("send-whatsapp") {
                            api.sendCode(school, phone)
                            resendSeconds = 60
                            page = SupportPage.OTP
                        } },
                    )
                    Spacer(Modifier.height(14.dp))
                    OutlinedButton(
                        onClick = { page = SupportPage.EMAIL_LOGIN },
                        enabled = !busy && !signingOut,
                        modifier = Modifier.fillMaxWidth().height(52.dp),
                        shape = RoundedCornerShape(18.dp),
                    ) {
                        Icon(Icons.Outlined.Email, contentDescription = null, modifier = Modifier.size(18.dp))
                        Text("Use email OTP instead", Modifier.padding(start = 9.dp), fontWeight = FontWeight.SemiBold)
                    }
                }
                SupportPage.EMAIL_LOGIN -> AuthShell(
                    "Sign in with email",
                    "Use the staff email registered with your school.",
                ) {
                    Text("YOUR SCHOOL", style = MaterialTheme.typography.labelSmall, color = Indigo, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(12.dp))
                    SupportField(school, authViewModel::setSchool, "School code", enabled = !busy && !signingOut)
                    Spacer(Modifier.height(16.dp))
                    SupportField(email, authViewModel::setEmail, "Registered email", keyboardType = KeyboardType.Email,
                        enabled = !busy && !signingOut)
                    Spacer(Modifier.height(20.dp))
                    PrimaryAction(
                        "Send email code",
                        !busy && !signingOut && school.isNotBlank() && email.contains('@'),
                        loading = busyAction == "send-email",
                        onClick = { run("send-email") {
                            api.sendEmailCode(school, email)
                            resendSeconds = 60
                            page = SupportPage.EMAIL_OTP
                        } },
                    )
                    Spacer(Modifier.height(8.dp))
                    TextButton(onClick = { page = SupportPage.LOGIN }, modifier = Modifier.align(Alignment.CenterHorizontally)) {
                        Text("Use WhatsApp instead")
                    }
                }
                SupportPage.OTP -> AuthShell("Check WhatsApp", "Enter the six-digit code sent to +91 ••••••" + phone.takeLast(4) + ".") {
                    Text("VERIFY MOBILE", style = MaterialTheme.typography.labelSmall, color = Indigo, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(12.dp))
                    SupportField(code, authViewModel::setCode, "Six-digit code", keyboardType = KeyboardType.NumberPassword,
                        enabled = !busy)
                    Spacer(Modifier.height(20.dp))
                    PrimaryAction(
                        "Verify and continue",
                        !busy && code.length == 6,
                        loading = busyAction == "verify-whatsapp",
                        onClick = { run("verify-whatsapp") {
                        val response = api.verifyCode(school, phone, code)
                        if (response.optBoolean("requiresAccountSelection")) {
                            val challenge = response.getString("challengeId")
                            val options = response.getJSONArray("accounts")
                            val accountOptions = (0 until options.length()).map { index ->
                                val item = options.getJSONObject(index)
                                item.getString("id") to (item.optString("name") + " · " + item.optString("role"))
                            }
                            authViewModel.setAccountSelection(challenge, accountOptions)
                            accountVerificationPage = SupportPage.OTP
                            page = SupportPage.ACCOUNTS
                        } else finishLogin(response.getString("token"))
                        } },
                    )
                    Spacer(Modifier.height(8.dp))
                    TextButton(
                        onClick = { run { api.sendCode(school, phone); resendSeconds = 60 } },
                        enabled = !busy && resendSeconds == 0,
                        modifier = Modifier.align(Alignment.CenterHorizontally),
                    ) { Text(if (resendSeconds > 0) "Resend code in ${resendSeconds}s" else "Resend WhatsApp code") }
                    TextButton(onClick = { resendSeconds = 0; page = SupportPage.LOGIN }, modifier = Modifier.align(Alignment.CenterHorizontally)) { Text("Change number") }
                }
                SupportPage.EMAIL_OTP -> AuthShell(
                    "Check your email",
                    "Enter the six-digit code sent to " + maskEmail(email) + ".",
                ) {
                    Text("VERIFY EMAIL", style = MaterialTheme.typography.labelSmall, color = Indigo, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(12.dp))
                    SupportField(code, authViewModel::setCode, "Six-digit code", keyboardType = KeyboardType.NumberPassword,
                        enabled = !busy)
                    Spacer(Modifier.height(20.dp))
                    PrimaryAction(
                        "Verify and continue",
                        !busy && code.length == 6,
                        loading = busyAction == "verify-email",
                        onClick = { run("verify-email") {
                        val response = api.verifyEmailCode(school, email, code)
                        if (response.optBoolean("requiresAccountSelection")) {
                            val challenge = response.getString("challengeId")
                            val options = response.getJSONArray("accounts")
                            val accountOptions = (0 until options.length()).map { index ->
                                val item = options.getJSONObject(index)
                                item.getString("id") to (item.optString("name") + " · " + item.optString("role"))
                            }
                            authViewModel.setAccountSelection(challenge, accountOptions)
                            accountVerificationPage = SupportPage.EMAIL_OTP
                            page = SupportPage.ACCOUNTS
                        } else finishLogin(response.getString("token"))
                        } },
                    )
                    Spacer(Modifier.height(8.dp))
                    TextButton(
                        onClick = { run { api.sendEmailCode(school, email); resendSeconds = 60 } },
                        enabled = !busy && resendSeconds == 0,
                        modifier = Modifier.align(Alignment.CenterHorizontally),
                    ) { Text(if (resendSeconds > 0) "Resend code in ${resendSeconds}s" else "Resend email code") }
                    TextButton(onClick = { resendSeconds = 0; page = SupportPage.EMAIL_LOGIN }, modifier = Modifier.align(Alignment.CenterHorizontally)) {
                        Text("Change email")
                    }
                }
                SupportPage.ACCOUNTS -> AuthShell("Choose an account", "Select the account you want to use for this school.") {
                    authState.accounts.forEach { (id, label) ->
                        SurfaceCard(Modifier.fillMaxWidth().padding(bottom = 10.dp).clickable { run {
                            finishLogin(api.selectAccount(school, authState.challenge, id).getString("token"))
                        } }) {
                            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                                Column(Modifier.weight(1f)) {
                                    Text(label.substringBefore(" · "), style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.SemiBold, color = Ink)
                                    Text(label.substringAfter(" · ", "School account").replace('_', ' '),
                                        style = MaterialTheme.typography.bodySmall, color = Muted)
                                }
                                Icon(Icons.Outlined.ChevronRight, contentDescription = null, tint = Muted)
                            }
                        }
                    }
                }
                SupportPage.DASHBOARD -> if (dashboardTab == DashboardTab.UPDATES) {
                    SupportUpdatesScreen(supportUpdates, updatesLoading, updatesError,
                        onRefresh = { updatesRefresh++ }, onOpen = { id -> run { loadDetail(id) } })
                } else if (dashboardTab == DashboardTab.PROFILE) {
                    SupportProfileScreen(
                        profile = accountProfile,
                        schoolIdentity = identity,
                        loading = profileLoading,
                        error = profileError,
                        alertsEnabled = alertsEnabled,
                        overdueRemindersEnabled = overdueRemindersEnabled,
                        secureReentry = secureReentry,
                        accounts = switchAccounts,
                        accountsLoading = switchAccountsLoading,
                        accountsError = switchAccountsError,
                        switchingAccountId = switchingAccountId,
                        onRetry = ::loadProfile,
                        onRefreshAccounts = ::loadSwitchAccounts,
                        onSwitchAccount = { account ->
                            if (embeddedSchool == null && !account.current && switchingAccountId == null) {
                                switchingAccountId = account.id
                                accountSwitchInProgress = true
                                page = SupportPage.LOADING
                                switchAccountsError = null
                                scope.launch {
                                    try {
                                        val previousUserId = clerkUser?.id
                                        val token = api.switchAccount(school, account.id)
                                            ?: error("The server did not return an account session.")
                                        if (!previousUserId.isNullOrBlank()) {
                                            ticketCache.clear(previousUserId, school)
                                        }
                                        api.activate(token)
                                        com.schooldb.support.notifications.SupportPushSync.enqueue(
                                            context,
                                            replace = true,
                                        )
                                        accountProfile = null
                                        switchAccounts = emptyList()
                                        ticketViewModel.reset()
                                        adminViewModel.reset()
                                        ticketDraft = TicketDraft()
                                        replyDrafts.clear()
                                        dashboardTab = DashboardTab.OVERVIEW
                                        notice = "Account switched successfully."
                                        page = SupportPage.DASHBOARD
                                    } catch (e: Exception) {
                                        switchAccountsError = e.message ?: "Account switch failed."
                                        page = SupportPage.DASHBOARD
                                    } finally {
                                        switchingAccountId = null
                                        accountSwitchInProgress = false
                                    }
                                }
                            }
                        },
                        onNotificationSettings = {
                            context.startActivity(Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                                .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, context.packageName))
                        },
                        onOverdueRemindersChange = { enabled ->
                            overdueRemindersEnabled = enabled
                            preferences.edit { putBoolean("overdue_reminders", enabled) }
                        },
                        onSecureReentryChange = { enabled ->
                            val deviceIsSecure = context.getSystemService(KeyguardManager::class.java).isDeviceSecure
                            if (enabled && !deviceIsSecure) {
                                error = "Set up a PIN, pattern, or password in Android settings before enabling app lock."
                            } else {
                                secureReentry = enabled
                                preferences.edit { putBoolean("secure_reentry", enabled) }
                            }
                        },
                        onSignOut = { if (embeddedSchool != null) onExitWorkspace() else showSignOutConfirmation = true },
                        signOutLabel = if (embeddedSchool != null) "Return to SchoolDB" else "Sign out",
                    )
                } else TicketDashboard(school, ticketState.tickets, ticketState.summary, ticketState.isAdmin, ticketState.canManageAdmins, ticketState.staff, ticketState.analytics,
                    ticketState.analyticsLoading, ticketState.analyticsError, busy, ticketState.ticketsLoading, ticketState.ticketsLoaded,
                    showingCachedData = ticketState.showingCachedData,
                    manualRefreshing = manualRefreshing,
                    personalWork = personalWork, workLoading = workLoading, workError = workError,
                    onWorkRefresh = { workRefresh++ },
                    selectedTab = dashboardTab.label,
                    query = ticketState.query,
                    queueFilter = ticketState.filter,
                    priorityFilter = ticketState.priorityFilter,
                    typeFilter = ticketState.typeFilter,
                    sourceFilter = ticketState.sourceFilter,
                    page = ticketState.page,
                    total = ticketState.total,
                    totalPages = ticketState.totalPages,
                    onQueryChange = { ticketViewModel.setQuery(it) },
                    onSearch = {
                        ticketViewModel.setPage(1)
                        run { loadTickets(ticketState.filter, ticketState.query, 1) }
                    },
                    onPage = { nextPage ->
                        ticketViewModel.setPage(nextPage)
                        run { loadTickets(ticketState.filter, ticketState.query, nextPage) }
                    },
                    onFiltersChange = { queue, priority, type, source ->
                        ticketViewModel.setInboxFilters(queue, priority, type, source)
                        run { loadTickets(queue, ticketViewModel.state.value.query, 1, priority, type, source) }
                    },
                    onBulkStatus = { ids, status -> run {
                        api.bulkUpdate(school, ids, status = status)
                        notice = "${ids.size} tickets updated."
                        loadTickets()
                        ticketViewModel.invalidateAnalytics()
                    } },
                    onBulkPriority = { ids, priority -> run {
                        api.bulkUpdate(school, ids, priority = priority)
                        notice = "${ids.size} ticket priorities updated."
                        loadTickets()
                        ticketViewModel.invalidateAnalytics()
                    } },
                    onBulkAssign = { ids, assigneeId -> run {
                        api.bulkUpdate(school, ids, assignedToId = assigneeId, updateAssignment = true)
                        notice = "${ids.size} ticket assignments updated."
                        loadTickets()
                        ticketViewModel.invalidateAnalytics()
                    } },
                    requestedFilter = requestedTicketFilter,
                    onFilterConsumed = { requestedTicketFilter = null },
                    onOpenQueue = { filter ->
                        requestedTicketFilter = filter
                        val apiFilter = when (filter) {
                            "Waiting > 2 days" -> "WAITING_OVERDUE"
                            "New today" -> "NEW_TODAY"
                            else -> filter.uppercase().replace(' ', '_')
                        }
                        ticketViewModel.setQuery("")
                        ticketViewModel.setInboxFilters(apiFilter, "ALL", "ALL", "ALL")
                        dashboardTab = DashboardTab.TICKETS
                        run { loadTickets(apiFilter, "", 1, "ALL", "ALL", "ALL") }
                    },
                    onCreate = { page = SupportPage.CREATE_TICKET },
                    onManageAdmins = { run {
                        if (!secureReentry) {
                            error = "Enable Require device unlock in Profile before managing administrator accounts."
                            dashboardTab = DashboardTab.PROFILE
                            page = SupportPage.DASHBOARD
                            return@run
                        }
                        adminViewModel.setAccounts(api.adminAccounts(school))
                        page = SupportPage.ADMINS
                    } },
                    onRefresh = {
                        if (dashboardTab == DashboardTab.OVERVIEW) workRefresh++
                        if (!ticketState.ticketsLoading && !busy) run {
                            manualRefreshing = true
                            try {
                                ticketViewModel.invalidateAnalytics()
                                loadTickets()
                                if (ticketState.isAdmin && dashboardTab in listOf(DashboardTab.OVERVIEW, DashboardTab.ANALYTICS)) ticketViewModel.loadAnalytics(school, force = true)
                            } finally {
                                manualRefreshing = false
                            }
                        }
                    },
                    onTicket = { id -> run { loadDetail(id) } })
                SupportPage.CREATE_TICKET -> CreateTicket(
                    api,
                    school,
                    busy,
                    ticketDraft,
                    { ticketDraft = it },
                ) { subject, description, type, priority, studentId, attachment -> run {
                    val createdId = api.create(school, subject, description, type, priority, studentId)
                    notice = if (attachment == null) {
                        "Ticket created successfully."
                    } else {
                        try {
                            api.uploadAttachment(school, createdId, attachment)
                            "Ticket and attachment uploaded successfully."
                        } catch (exception: Exception) {
                            "Ticket created, but the attachment could not be uploaded: ${exception.message ?: "please try again"}"
                        }
                    }
                    ticketDraft = TicketDraft()
                    try {
                        loadDetail(createdId)
                        ticketViewModel.loadTickets(
                            school,
                            cache = if (embeddedSchool == null) ticketCache else null,
                            cacheUserId = cacheUserId.takeIf(String::isNotBlank),
                        )
                        ticketViewModel.invalidateAnalytics()
                    } catch (_: Exception) {
                        page = SupportPage.DASHBOARD
                        loadTickets()
                    }
                } }
                SupportPage.TICKET_DETAIL -> ticketState.detail?.let { ticket ->
                    val muteKey = "$cacheUserId:$school:${ticket.id}"
                    val mutePreferences = remember { context.getSharedPreferences("support_muted_tickets", 0) }
                    var muted by remember(muteKey) { mutableStateOf(mutePreferences.getBoolean(muteKey, false)) }
                    TicketDetails(ticket, ticketState.isAdmin, busy, ticketState.staff,
                    duplicateCandidates = ticketState.tickets,
                    reply = replyDrafts[ticket.id].orEmpty(),
                    onReplyChange = {
                        replyDrafts[ticket.id] = it
                        replyOutbox.setDraft(cacheUserId, school, ticket.id, it)
                    },
                    onReply = { body, isInternal, replyToId -> run {
                        val requestId = java.util.UUID.randomUUID().toString()
                        try {
                            api.reply(school, ticket.id, body, isInternal, requestId, replyToId, expectedUserId = cacheUserId)
                            replyDrafts.remove(ticket.id)
                            replyOutbox.setDraft(cacheUserId, school, ticket.id, "")
                            refreshTicketAfterMutation(ticket.id)
                        } catch (network: SupportNetworkException) {
                            replyOutbox.enqueue(cacheUserId, school, ticket.id, body, isInternal, requestId, replyToId)
                            com.schooldb.support.tickets.SupportReplySync.enqueue(context, cacheUserId, school)
                            outboxCount = replyOutbox.pending().count { it.school == school && it.userId == cacheUserId }
                            replyDrafts.remove(ticket.id)
                            notice = "No connection. Reply saved and will send automatically."
                        }
                    } },
                    onStatus = { status -> run { api.updateStatus(school, ticket.id, status); refreshTicketAfterMutation(ticket.id) } },
                    onPriority = { priority -> run { api.updatePriority(school, ticket.id, priority); refreshTicketAfterMutation(ticket.id) } },
                    onAssign = { userId -> run { api.assign(school, ticket.id, userId); refreshTicketAfterMutation(ticket.id) } },
                    onScheduleFollowUp = { due -> run { api.scheduleFollowUp(school, ticket.id, due); refreshTicketAfterMutation(ticket.id) } },
                    onAiDraft = { api.aiDraft(school, ticket.id) },
                    onLoadSharedTemplate = { api.sharedReplyTemplate(school) },
                    notificationsMuted = muted,
                    onMuteChange = { value -> muted = value; mutePreferences.edit { putBoolean(muteKey, value) } },
                    onSaveSharedTemplate = { body -> api.saveSharedReplyTemplate(school, body) },
                    onLabels = { labels -> run { api.updateLabels(school, ticket.id, labels); refreshTicketAfterMutation(ticket.id) } },
                    onDuplicate = { duplicateOfId -> run { api.linkDuplicate(school, ticket.id, duplicateOfId); refreshTicketAfterMutation(ticket.id) } },
                    onRetryDelivery = { run { api.retryParentDelivery(school, ticket.id); refreshTicketAfterMutation(ticket.id) } },
                    onOpenAttachment = { attachment -> run {
                        val contents = api.downloadAttachment(school, ticket.id, attachment)
                        val directory = File(context.cacheDir, "support-attachments").apply { mkdirs() }
                        val safeName = attachment.name.replace(Regex("[^A-Za-z0-9._-]"), "_")
                            .ifBlank { "attachment" }
                        val file = File(directory, "${attachment.id}-$safeName")
                        file.writeBytes(contents)
                        val uri = FileProvider.getUriForFile(context, "${context.packageName}.files", file)
                        context.startActivity(Intent(Intent.ACTION_VIEW).apply {
                            setDataAndType(uri, attachment.mimeType)
                            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        })
                    } },
                    onAddAttachment = { attachment -> run {
                        api.uploadAttachment(school, ticket.id, attachment)
                        notice = "Attachment uploaded successfully."
                        refreshTicketAfterMutation(ticket.id)
                    } }) }
                SupportPage.ADMINS -> adminState.accounts?.let { result -> AdminAccountsScreen(result, busy,
                    onCreate = { adminViewModel.select(null); page = SupportPage.ADMIN_FORM },
                    onEdit = { adminViewModel.select(it); page = SupportPage.ADMIN_FORM },
                    onRefresh = { run { adminViewModel.setAccounts(api.adminAccounts(school)) } }) }
                SupportPage.ADMIN_FORM -> AdminAccountForm(adminState.selected, busy) { fullName, mobile, role, designation, active, email -> run {
                    val creatingAdmin = adminState.selected == null
                    api.saveAdminAccount(school, adminState.selected?.id, fullName, mobile, role, designation, active, email)
                    adminViewModel.setAccounts(api.adminAccounts(school))
                    page = SupportPage.ADMINS
                    notice = if (creatingAdmin) "Administrator account created." else "Administrator account updated."
                } }
                }
            }
        }
        if (appLocked && isAuthenticated) {
            Surface(
                modifier = Modifier.fillMaxSize(),
                color = MaterialTheme.colorScheme.background,
            ) {
                Column(
                    Modifier.fillMaxSize().padding(32.dp),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Icon(
                        Icons.Outlined.Security,
                        contentDescription = null,
                        tint = Indigo,
                        modifier = Modifier.size(54.dp),
                    )
                    Text(
                        "School Support is locked",
                        Modifier.padding(top = 18.dp),
                        fontWeight = FontWeight.Bold,
                        fontSize = 24.sp,
                    )
                    Text(
                        "Confirm your device lock to continue.",
                        Modifier.padding(top = 7.dp),
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        textAlign = TextAlign.Center,
                    )
                    Button(onClick = { unlockAttempt += 1 }, modifier = Modifier.padding(top = 22.dp)) {
                        Text("Unlock School Support")
                    }
                }
            }
        }
    }

    if (showSignOutConfirmation) {
        AlertDialog(
            onDismissRequest = { showSignOutConfirmation = false },
            title = { Text("Sign out of School Support?") },
            text = { Text("You’ll need a new WhatsApp verification code to sign in again.") },
            confirmButton = {
                Button(
                    onClick = {
                        showSignOutConfirmation = false
                        signOutNow()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = SchoolRed),
                ) { Text("Sign out") }
            },
            dismissButton = {
                TextButton(onClick = { showSignOutConfirmation = false }) { Text("Cancel") }
            },
        )
    }
}

@Suppress("DEPRECATION")
private fun android.content.Context.supportUnlockIntent(): Intent? =
    getSystemService(KeyguardManager::class.java).createConfirmDeviceCredentialIntent(
        "Unlock School Support",
        "Confirm your device lock to protect support information.",
    )

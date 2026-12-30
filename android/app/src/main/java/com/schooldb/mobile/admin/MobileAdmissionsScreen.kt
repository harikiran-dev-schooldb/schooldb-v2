package com.schooldb.mobile.admin
import com.schooldb.mobile.ui.SchoolDbPremiumDialog

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.composables.icons.lucide.ArrowRight
import com.composables.icons.lucide.Calendar
import com.composables.icons.lucide.ChevronDown
import com.composables.icons.lucide.ClipboardList
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.Plus
import com.composables.icons.lucide.RefreshCw
import com.composables.icons.lucide.Search
import com.schooldb.mobile.network.AuthenticatedApiClient
import com.schooldb.mobile.teacher.MobileContext
import com.schooldb.mobile.ui.WorkspaceFilterChip
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.URLEncoder
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneOffset
import kotlin.math.abs

private fun JSONObject.rows(key: String): List<JSONObject> = optJSONArray(key)?.let { array ->
    (0 until array.length()).mapNotNull { array.optJSONObject(it) }
}.orEmpty()
private fun JSONObject.string(key: String): String = if (isNull(key)) "" else optString(key)
private fun encoded(value: String) = URLEncoder.encode(value, "UTF-8")
private fun label(value: String) = value.replace('_', ' ').lowercase().replaceFirstChar { it.uppercase() }
private fun schoolTime(value: String): String? = runCatching {
    LocalDateTime.parse(value).atOffset(ZoneOffset.ofHoursMinutes(5, 30)).toInstant().toString()
}.getOrNull()

private val AdmissionAvatarPalette: List<Color>
    @Composable get() = listOf(MaterialTheme.colorScheme.primary, MaterialTheme.colorScheme.tertiary)

private fun admissionStageColor(stage: String): Color = when (stage.uppercase()) {
    "SUBMITTED", "OPEN" -> Color(0xFF1D4ED8)
    "UNDER_REVIEW", "NEEDS_REVIEW", "PENDING" -> Color(0xFFD97706)
    "APPROVED", "PASSED", "VERIFIED" -> Color(0xFF059669)
    "WAITLISTED", "SCHEDULED" -> Color(0xFF1D4ED8)
    "REJECTED", "FAILED", "CLOSED" -> Color(0xFFE11D48)
    "CONVERTED", "ENROLLED" -> Color(0xFF059669)
    else -> Color(0xFF64748B)
}

@Composable
internal fun MobileAdmissionsScreen(
    school: MobileContext,
    onBack: () -> Unit,
    initialQuery: String = "",
    initialStatus: String = "",
) {
    val api = remember(school.schoolSlug) { AuthenticatedApiClient() }
    val haptic = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f
    var data by remember { mutableStateOf<JSONObject?>(null) }
    val responseCache = remember(school.schoolSlug) { mutableMapOf<String, Pair<Long, JSONObject>>() }
    var alertsCache by remember(school.schoolSlug) { mutableStateOf<Pair<Long, List<JSONObject>>?>(null) }
    var year by rememberSaveable { mutableStateOf("") }
    var view by rememberSaveable(initialQuery) {
        mutableStateOf(if (initialQuery.isBlank() && initialStatus.isBlank()) "overview" else "applications")
    }
    var query by rememberSaveable(initialQuery) { mutableStateOf(initialQuery) }
    var submittedQuery by rememberSaveable(initialQuery) { mutableStateOf(initialQuery) }
    var page by rememberSaveable { mutableIntStateOf(1) }
    var applicationStatus by rememberSaveable(initialStatus) { mutableStateOf(initialStatus.ifBlank { "ALL" }) }
    var refresh by remember { mutableIntStateOf(0) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var message by remember { mutableStateOf("") }
    var editing by remember { mutableStateOf<String?>(null) }
    var selected by remember { mutableStateOf<JSONObject?>(null) }
    var yearMenuExpanded by remember { mutableStateOf(false) }

    val admin = school.role in setOf("SUPER_ADMIN", "SCHOOL_ADMIN")
    val manage = "ADMISSIONS" in school.staffManagedModules && data?.optBoolean("canManage") == true
    val years = data?.rows("years").orEmpty()
    val classes = data?.rows("classes").orEmpty()
    val staff = data?.rows("staff").orEmpty()
    val currentYear = year.ifBlank { data?.string("yearId").orEmpty() }
    val activeYear = years.find { it.string("id") == currentYear }
    val rows = data?.rows("rows").orEmpty()
    var admissionAlerts by remember { mutableStateOf<List<JSONObject>>(emptyList()) }

    LaunchedEffect(year, view, submittedQuery, applicationStatus, page, refresh) {
        val apiView = if (view in listOf("fees", "calculator", "guide", "alerts")) "overview" else view
        val path = "api/v1/admissions/mobile?view=$apiView&year=${encoded(year)}&q=${encoded(submittedQuery)}&status=${encoded(applicationStatus)}&page=$page"
        val now = System.currentTimeMillis()
        val cached = responseCache[path]?.takeIf { now - it.first < 60_000L }
        data = cached?.second
        val cachedAlerts = alertsCache?.takeIf { now - it.first < 60_000L }
        if (view == "alerts" && cachedAlerts != null) admissionAlerts = cachedAlerts.second
        if (cached != null && (view != "alerts" || cachedAlerts != null)) {
            busy = false
            error = ""
            return@LaunchedEffect
        }
        busy = true; error = ""
        try {
            if (cached == null) {
                val loaded = withContext(Dispatchers.IO) { api.get(path, forceRefresh = true) }
                responseCache[path] = System.currentTimeMillis() to loaded
                data = loaded
            }
            if (view == "alerts" && cachedAlerts == null) {
                val loadedAlerts = withContext(Dispatchers.IO) {
                    api.get("api/v1/notifications?schoolSlug=${encoded(school.schoolSlug)}", forceRefresh = true).rows("items").filter {
                    it.string("sourceType") in listOf("ADMISSION_EVENT", "ADMISSION_REMINDER", "ADMISSION_STAFF_REMINDER", "GOVERNANCE_ESCALATION")
                    }
                }
                alertsCache = System.currentTimeMillis() to loadedAlerts
                admissionAlerts = loadedAlerts
            }
        } catch (cancel: CancellationException) {
            throw cancel
        } catch (e: Exception) {
            error = e.message ?: "Unable to load admissions."
        } finally {
            busy = false
        }
    }

    fun save(path: String, body: JSONObject, patch: Boolean = false) {
        if (busy) return
        scope.launch {
            busy = true; error = ""; message = ""
            try {
                val result = withContext(Dispatchers.IO) { if (patch) api.patch(path, body) else api.post(path, body) }
                editing = null; selected = null
                message = if (result.optBoolean("approvalRequested")) "Submitted for independent approval." else "Saved successfully."
                responseCache.clear()
                alertsCache = null
                refresh++
            } catch (cancel: CancellationException) {
                throw cancel
            } catch (e: Exception) {
                error = e.message ?: "Unable to save. Review and retry."
            } finally {
                busy = false
            }
        }
    }

    Column(
        Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        AdminPremiumPageHeader(
            title = "Admissions",
            subtitle = school.schoolName,
            onBack = onBack,
            actionIcon = Lucide.RefreshCw,
            actionDescription = "Refresh admissions",
            actionEnabled = !busy,
            onAction = {
                responseCache.clear()
                alertsCache = null
                refresh++
            },
        )

        Column(
            Modifier.fillMaxSize().padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            if (busy) LinearProgressIndicator(Modifier.fillMaxWidth())
            if (error.isNotBlank()) Text(error, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
            if (message.isNotBlank()) Text(message, color = Color(0xFF059669), style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.Medium)

            // Compact top bar: inline Academic Year pill + New enquiry (when applicable)
            if (years.isNotEmpty() || (manage && view == "enquiries")) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (years.isNotEmpty()) {
                        Box {
                            Surface(
                                onClick = { yearMenuExpanded = true },
                                shape = RoundedCornerShape(12.dp),
                                color = MaterialTheme.colorScheme.surface,
                                border = BorderStroke(1.dp, AdminWebBorder),
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Icon(Lucide.Calendar, null, modifier = Modifier.size(14.dp), tint = AdminWebIndigo)
                                    Text(
                                        text = activeYear?.string("name")?.ifBlank { "Academic year" } ?: "Academic year",
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.SemiBold,
                                    )
                                    Icon(Lucide.ChevronDown, null, modifier = Modifier.size(14.dp), tint = AdminWebSlate)
                                }
                            }
                            DropdownMenu(expanded = yearMenuExpanded, onDismissRequest = { yearMenuExpanded = false }) {
                                years.forEach { y ->
                                    val yId = y.string("id")
                                    DropdownMenuItem(
                                        text = {
                                            Text(
                                                y.string("name"),
                                                fontWeight = if (yId == currentYear) FontWeight.Bold else FontWeight.Normal,
                                                color = if (yId == currentYear) AdminWebIndigo else MaterialTheme.colorScheme.onSurface,
                                            )
                                        },
                                        onClick = {
                                            year = yId
                                            page = 1
                                            yearMenuExpanded = false
                                        },
                                    )
                                }
                            }
                        }
                    } else {
                        Spacer(Modifier.width(1.dp))
                    }

                    if (manage && view == "enquiries") {
                        Button(
                            onClick = {
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                selected = null; editing = "new"
                            },
                            enabled = !busy && currentYear.isNotBlank(),
                            shape = RoundedCornerShape(12.dp),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 7.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = AdminWebIndigo, contentColor = Color.White),
                        ) {
                            Icon(Lucide.Plus, contentDescription = null, modifier = Modifier.size(15.dp))
                            Spacer(Modifier.width(5.dp))
                            Text("New enquiry", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }

            // Horizontal section tabs
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                val tabs = listOf(
                    "overview" to "Overview",
                    "enquiries" to "Enquiries",
                    "applications" to "Applications",
                    "followups" to "Follow-ups",
                    "fees" to "Fees",
                    "calculator" to "Age calc",
                    "guide" to "Guide",
                ) + if (admin) listOf("recovery" to "Recovery", "parent-inbox" to "Parent inbox", "alerts" to "Alerts") else emptyList()
                tabs.forEach { (key, name) ->
                    WorkspaceFilterChip(
                        selected = view == key,
                        enabled = !busy,
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            view = key; page = 1; query = ""; submittedQuery = ""
                        },
                        label = { Text(name) },
                    )
                }
            }

            if (view in listOf("enquiries", "applications", "recovery", "parent-inbox")) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(
                        value = query,
                        onValueChange = { query = it },
                        modifier = Modifier.weight(1f),
                        placeholder = { Text("Search name, phone or app no.") },
                        leadingIcon = { Icon(Lucide.Search, contentDescription = null, modifier = Modifier.size(18.dp), tint = AdminWebSlate) },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = MaterialTheme.colorScheme.surface,
                            unfocusedContainerColor = MaterialTheme.colorScheme.surface,
                            focusedBorderColor = AdminWebIndigo,
                            unfocusedBorderColor = AdminWebBorder,
                        ),
                    )
                    Button(
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            submittedQuery = query; page = 1
                        },
                        enabled = !busy,
                        shape = RoundedCornerShape(14.dp),
                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 14.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = AdminWebIndigo, contentColor = Color.White),
                    ) { Text("Go", fontWeight = FontWeight.SemiBold) }
                }
            }

            if (view == "applications") {
                AdmissionChoice(
                    "Application status",
                    applicationStatus,
                    listOf(
                        "ALL" to "All applications",
                        "NEEDS_REVIEW" to "Needs review",
                        "SUBMITTED" to "Submitted",
                        "UNDER_REVIEW" to "Under review",
                        "APPROVED" to "Approved",
                        "WAITLISTED" to "Waitlisted",
                        "REJECTED" to "Rejected",
                        "CONVERTED" to "Enrolled",
                    ),
                ) { applicationStatus = it; page = 1 }
            }

            if (data != null && currentYear.isBlank()) {
                AdminCard(Modifier.fillMaxWidth()) {
                    Text(
                        "Ask an administrator to enable an admissions year.",
                        modifier = Modifier.padding(16.dp),
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }

            LazyColumn(
                modifier = Modifier.weight(1f),
                contentPadding = PaddingValues(bottom = 18.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                if (view == "overview") {
                    item {
                        val counts = data?.optJSONObject("counts")
                        val applications = counts?.optJSONObject("applications")
                        if (admin && counts != null) {
                            val awaiting = (applications?.optInt("SUBMITTED") ?: 0) + (applications?.optInt("UNDER_REVIEW") ?: 0)
                            val followups = counts.optInt("pendingFollowups")
                            val colors = MaterialTheme.colorScheme
                            val heroGradient = Brush.linearGradient(
                                if (isLight) {
                                    listOf(colors.primary, androidx.compose.ui.graphics.lerp(colors.primary, colors.tertiary, 0.42f))
                                } else {
                                    listOf(
                                        androidx.compose.ui.graphics.lerp(colors.surfaceContainerHigh, colors.primary, 0.28f),
                                        androidx.compose.ui.graphics.lerp(colors.surfaceContainerHigh, colors.tertiary, 0.22f),
                                    )
                                },
                            )
                            val heroFg = if (isLight) colors.onPrimary else colors.onSurface
                            val heroSubtle = heroFg.copy(alpha = 0.78f)
                            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                // Executive Admissions Hero
                                Surface(
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = RoundedCornerShape(24.dp),
                                    color = Color.Transparent,
                                    shadowElevation = if (isLight) 4.dp else 0.dp,
                                ) {
                                    Column(
                                        Modifier.fillMaxWidth().background(heroGradient).padding(18.dp),
                                        verticalArrangement = Arrangement.spacedBy(14.dp),
                                    ) {
                                        Row(
                                            Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically,
                                        ) {
                                            Text("Admissions pulse", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Medium, color = heroSubtle)
                                            Surface(shape = CircleShape, color = heroFg.copy(alpha = 0.16f)) {
                                                Text(
                                                    activeYear?.string("name")?.ifBlank { "Current" } ?: "Current",
                                                    Modifier.padding(horizontal = 9.dp, vertical = 3.dp),
                                                    style = MaterialTheme.typography.labelSmall,
                                                    fontWeight = FontWeight.Bold,
                                                    color = heroFg,
                                                )
                                            }
                                        }
                                        Row(
                                            Modifier
                                                .fillMaxWidth()
                                                .clip(RoundedCornerShape(14.dp))
                                                .background(heroFg.copy(alpha = 0.12f))
                                                .padding(horizontal = 14.dp, vertical = 12.dp),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                        ) {
                                            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                                Text("Needs review", style = MaterialTheme.typography.labelSmall, color = heroSubtle)
                                                Text(
                                                    awaiting.toString(),
                                                    style = MaterialTheme.typography.headlineSmall.copy(fontFeatureSettings = "tnum"),
                                                    fontWeight = FontWeight.ExtraBold,
                                                    color = heroFg,
                                                )
                                            }
                                            Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                                Text("Follow-ups", style = MaterialTheme.typography.labelSmall, color = heroSubtle)
                                                Text(
                                                    followups.toString(),
                                                    style = MaterialTheme.typography.headlineSmall.copy(fontFeatureSettings = "tnum"),
                                                    fontWeight = FontWeight.ExtraBold,
                                                    color = heroFg,
                                                )
                                            }
                                        }
                                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                            Surface(
                                                onClick = {
                                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                                    applicationStatus = "NEEDS_REVIEW"; view = "applications"; page = 1
                                                },
                                                modifier = Modifier.weight(1f),
                                                shape = CircleShape,
                                                color = heroFg,
                                            ) {
                                                Row(
                                                    Modifier.padding(vertical = 10.dp),
                                                    horizontalArrangement = Arrangement.Center,
                                                    verticalAlignment = Alignment.CenterVertically,
                                                ) {
                                                    Text(
                                                        "Review",
                                                        style = MaterialTheme.typography.labelLarge,
                                                        fontWeight = FontWeight.Bold,
                                                        color = if (isLight) colors.primary else colors.surface,
                                                    )
                                                    Spacer(Modifier.width(6.dp))
                                                    Icon(
                                                        Lucide.ArrowRight,
                                                        contentDescription = null,
                                                        modifier = Modifier.size(15.dp),
                                                        tint = if (isLight) colors.primary else colors.surface,
                                                    )
                                                }
                                            }
                                            Surface(
                                                onClick = {
                                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                                    view = "followups"; page = 1
                                                },
                                                modifier = Modifier.weight(1f),
                                                shape = CircleShape,
                                                color = heroFg.copy(alpha = 0.16f),
                                            ) {
                                                Box(Modifier.padding(vertical = 10.dp), contentAlignment = Alignment.Center) {
                                                    Text(
                                                        "Follow-ups",
                                                        style = MaterialTheme.typography.labelLarge,
                                                        fontWeight = FontWeight.SemiBold,
                                                        color = heroFg,
                                                    )
                                                }
                                            }
                                        }
                                    }
                                }

                                // Pipeline stage grid
                                AdminCard(Modifier.fillMaxWidth()) {
                                    Column(
                                        Modifier.fillMaxWidth().padding(15.dp),
                                        verticalArrangement = Arrangement.spacedBy(10.dp),
                                    ) {
                                        Text(
                                            "Application pipeline",
                                            style = MaterialTheme.typography.titleSmall,
                                            fontWeight = FontWeight.Bold,
                                        )
                                        listOf("SUBMITTED", "UNDER_REVIEW", "APPROVED", "WAITLISTED", "REJECTED", "CONVERTED")
                                            .chunked(2)
                                            .forEach { stages ->
                                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                                    stages.forEach { stage ->
                                                        val stageCount = applications?.optInt(stage) ?: 0
                                                        val accent = admissionStageColor(stage)
                                                        Surface(
                                                            onClick = {
                                                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                                                applicationStatus = stage; view = "applications"; page = 1
                                                            },
                                                            modifier = Modifier.weight(1f),
                                                            shape = RoundedCornerShape(14.dp),
                                                            color = MaterialTheme.colorScheme.surfaceContainerLow,
                                                        ) {
                                                            Row(
                                                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                                verticalAlignment = Alignment.CenterVertically,
                                                            ) {
                                                                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                                                    Row(
                                                                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                                                                        verticalAlignment = Alignment.CenterVertically,
                                                                    ) {
                                                                        Box(Modifier.size(7.dp).clip(CircleShape).background(accent))
                                                                        Text(
                                                                            label(stage),
                                                                            style = MaterialTheme.typography.labelSmall,
                                                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                                            maxLines = 1,
                                                                            overflow = TextOverflow.Ellipsis,
                                                                        )
                                                                    }
                                                                    Text(
                                                                        stageCount.toString(),
                                                                        style = MaterialTheme.typography.titleLarge.copy(fontFeatureSettings = "tnum"),
                                                                        fontWeight = FontWeight.Bold,
                                                                        color = if (stageCount > 0) accent else MaterialTheme.colorScheme.onSurface,
                                                                    )
                                                                }
                                                                Icon(
                                                                    Lucide.ArrowRight,
                                                                    contentDescription = null,
                                                                    modifier = Modifier.size(14.dp),
                                                                    tint = AdminWebSlate.copy(alpha = 0.55f),
                                                                )
                                                            }
                                                        }
                                                    }
                                                }
                                            }
                                    }
                                }
                            }
                        } else if (!busy) {
                            AdminCard(Modifier.fillMaxWidth()) {
                                Text(
                                    "Open Enquiries, Applications or Follow-ups to review assigned work.",
                                    modifier = Modifier.padding(16.dp),
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }
                    }
                } else if (view == "fees") {
                    items(classes) { cls ->
                        val fee = activeYear?.optJSONObject("planning")?.optJSONObject(cls.string("id"))
                        AdminCard(Modifier.fillMaxWidth()) {
                            Row(
                                Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(cls.string("name"), style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                    Text(
                                        "Term: " + (fee?.takeIf { it.has("termFee") }?.optString("termFee")?.let { "₹$it" } ?: "—"),
                                        style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
                                        fontWeight = FontWeight.SemiBold,
                                    )
                                    Text(
                                        "Annual: " + (fee?.takeIf { it.has("annualFees") }?.optString("annualFees")?.let { "₹$it" } ?: "—"),
                                        style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                            }
                        }
                    }
                } else if (view == "calculator") {
                    item {
                        AdminCard(Modifier.fillMaxWidth()) {
                            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                AdmissionAgeCalculator(activeYear, classes)
                            }
                        }
                    }
                } else if (view == "guide") {
                    item {
                        AdminCard(Modifier.fillMaxWidth()) {
                            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text("Admissions workflow", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                                Text(
                                    "1. Choose an enabled academic year.\n2. Record enquiry and check age eligibility.\n3. Create application, arrange entrance and interview.\n4. Review documents and update status.\n5. Schedule parent follow-ups.\n6. Close unsuccessful enquiries with a reason. Administrators can restore them.",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }
                    }
                } else if (view == "alerts") {
                    items(admissionAlerts, key = { it.string("id") }) { alert ->
                        AdminCard(Modifier.fillMaxWidth()) {
                            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text(alert.string("title"), style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                Text(alert.string("body"), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                if (!alert.optBoolean("read")) {
                                    TextButton(
                                        enabled = !busy,
                                        onClick = {
                                            save("api/v1/notifications", JSONObject().put("schoolSlug", school.schoolSlug).put("announcementId", alert.string("id")).put("read", true), true)
                                        },
                                    ) { Text("Mark read") }
                                }
                            }
                        }
                    }
                    if (admissionAlerts.isEmpty()) item {
                        AdminCard(Modifier.fillMaxWidth()) {
                            Text("No recent admissions alerts.", modifier = Modifier.padding(16.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                } else {
                    if (rows.isEmpty() && !busy) {
                        item {
                            AdminCard(Modifier.fillMaxWidth()) {
                                Row(
                                    modifier = Modifier.fillMaxWidth().padding(18.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                                ) {
                                    com.schooldb.mobile.ui.PremiumIconBadge(
                                        icon = Lucide.ClipboardList,
                                        accent = MaterialTheme.colorScheme.primary,
                                        size = 38.dp,
                                        iconSize = 18.dp,
                                        cornerRadius = 11.dp,
                                    )
                                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                        Text(
                                            "No matching records",
                                            style = MaterialTheme.typography.titleSmall,
                                            fontWeight = FontWeight.SemiBold,
                                        )
                                        Text(
                                            "Try switching the status filter or admission year.",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                    }
                                }
                            }
                        }
                    }
                    items(rows, key = { it.string("id") }) { row ->
                        val studentName = row.string("studentName").ifBlank {
                            row.optJSONObject("enquiry")?.string("studentName")
                                ?: row.optJSONObject("application")?.string("studentName")
                                ?: "Follow-up"
                        }
                        val statusRaw = row.string("status").ifBlank { row.string("state") }
                        val statusAccent = admissionStageColor(statusRaw)
                        val initials = studentName.trim().split(Regex("\\s+"))
                            .filter { it.isNotEmpty() }.take(2)
                            .joinToString("") { it.first().uppercaseChar().toString() }
                            .ifBlank { "A" }
                        val avatarColor = AdmissionAvatarPalette[abs(studentName.hashCode()) % AdmissionAvatarPalette.size]
                        val className = row.optJSONObject("applyingClass")?.string("name").orEmpty()

                        AdminCard(Modifier.fillMaxWidth()) {
                            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Row(
                                    Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Surface(
                                        shape = CircleShape,
                                        color = avatarColor.copy(alpha = if (isLight) 0.12f else 0.24f),
                                        modifier = Modifier.size(38.dp),
                                    ) {
                                        Box(contentAlignment = Alignment.Center) {
                                            Text(initials, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold, color = avatarColor)
                                        }
                                    }
                                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                        Text(
                                            studentName,
                                            style = MaterialTheme.typography.titleSmall,
                                            fontWeight = FontWeight.Bold,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                        val subLine = listOf(
                                            row.string("applicationNo"),
                                            row.string("parentName"),
                                        ).filter { it.isNotBlank() }.joinToString(" · ")
                                        if (subLine.isNotBlank()) {
                                            Text(
                                                subLine,
                                                style = MaterialTheme.typography.bodySmall,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis,
                                            )
                                        }
                                    }
                                    if (statusRaw.isNotBlank()) {
                                        Surface(
                                            shape = RoundedCornerShape(8.dp),
                                            color = statusAccent.copy(alpha = if (isLight) 0.11f else 0.22f),
                                        ) {
                                            Text(
                                                label(statusRaw),
                                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                                                style = MaterialTheme.typography.labelSmall,
                                                fontWeight = FontWeight.SemiBold,
                                                color = statusAccent,
                                            )
                                        }
                                    }
                                }

                                if (className.isNotBlank()) {
                                    Surface(
                                        shape = RoundedCornerShape(7.dp),
                                        color = AdminWebIndigo.copy(alpha = if (isLight) 0.09f else 0.20f),
                                    ) {
                                        Text(
                                            "Class $className",
                                            modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp),
                                            style = MaterialTheme.typography.labelSmall,
                                            fontWeight = FontWeight.SemiBold,
                                            color = AdminWebIndigo,
                                        )
                                    }
                                }

                                if (view == "applications") {
                                    Text(
                                        "Entrance: ${label(row.string("entranceStage"))} · Interview: ${label(row.string("interviewStage"))}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                                if (view == "followups") {
                                    Text(
                                        "${row.string("assignedName")} · ${shortDate(row.string("dueAt"))}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                    if (row.string("note").isNotBlank()) {
                                        Text(row.string("note"), style = MaterialTheme.typography.bodySmall)
                                    }
                                    if (row.string("completedAt").isNotBlank()) {
                                        Text(label(row.string("outcome")), style = MaterialTheme.typography.labelSmall, color = Color(0xFF059669), fontWeight = FontWeight.SemiBold)
                                    } else if (manage) {
                                        TextButton(onClick = { selected = row; editing = "complete" }) { Text("Complete follow-up") }
                                    }
                                }
                                if (manage && view == "enquiries" && row.string("state") == "OPEN") {
                                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                        TextButton(onClick = { selected = row; editing = "application" }) { Text("Create app") }
                                        TextButton(onClick = { selected = row; editing = "followup" }) { Text("Follow-up") }
                                        TextButton(onClick = { selected = row; editing = "close" }) { Text("Close", color = Color(0xFFE11D48)) }
                                    }
                                }
                                if (view == "recovery") {
                                    Text("Reason: " + row.string("closeReason").ifBlank { "Not recorded" }.let(::label), style = MaterialTheme.typography.bodySmall)
                                    Text("Closed by: " + row.string("closedByName").ifBlank { "Not recorded" }, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    if (row.string("closeRemarks").isNotBlank()) Text(row.string("closeRemarks"), style = MaterialTheme.typography.bodySmall)
                                }
                                if (view == "applications") {
                                    if (row.optBoolean("documentReviewRequired")) {
                                        Text("Document verification required", style = MaterialTheme.typography.labelSmall, color = Color(0xFFD97706), fontWeight = FontWeight.SemiBold)
                                    }
                                    row.rows("documents").forEach { doc ->
                                        Text(doc.string("originalName") + " · " + label(doc.string("reviewStatus")), style = MaterialTheme.typography.bodySmall)
                                    }
                                }
                                if (manage && view == "applications") {
                                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                        TextButton(onClick = { selected = row; editing = "status" }) { Text("Status") }
                                        TextButton(onClick = { selected = row; editing = "stage" }) { Text("Stages") }
                                        TextButton(onClick = { selected = row; editing = "followup" }) { Text("Follow-up") }
                                    }
                                }
                                if (manage && view == "recovery" && admin) {
                                    TextButton(onClick = { selected = row; editing = "reopen" }) { Text("Restore enquiry") }
                                }
                                if (manage && view == "parent-inbox" && admin) {
                                    TextButton(onClick = { selected = row; editing = "accept" }) { Text("Accept enquiry") }
                                }
                            }
                        }
                    }
                    item {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            OutlinedButton(enabled = page > 1 && !busy, onClick = { page-- }, shape = RoundedCornerShape(12.dp)) { Text("Previous") }
                            Text("Page $page", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurface)
                            OutlinedButton(enabled = page * 20 < (data?.optInt("total") ?: 0) && !busy, onClick = { page++ }, shape = RoundedCornerShape(12.dp)) { Text("Next") }
                        }
                    }
                }
            }
        }
    }

    editing?.let { action ->
        AdmissionActionDialog(action, selected, classes, staff, admin, busy, error, onDismiss = { if (!busy) editing = null }) { body ->
            val id = selected?.string("id").orEmpty()
            when (action) {
                "new" -> save("api/v1/admissions/intake", body.put("academicYearId", currentYear))
                "application" -> save("api/v1/admissions/intake/$id/application", body)
                "status" -> save("api/v1/admissions/$id", body, true)
                "stage" -> save("api/v1/admissions/$id/stages", body, true)
                "followup" -> save("api/v1/admissions/contact-tasks", body.put("targetId", id).put("target", if (view == "applications") "APPLICATION" else "ENQUIRY"))
                "complete" -> save("api/v1/admissions/contact-tasks", body.put("taskId", id))
                "reopen", "accept", "close" -> save("api/v1/admissions/intake/$id", body, true)
            }
        }
    }
}

@Composable
private fun AdmissionKpiTile(
    label: String,
    value: Int,
    accent: Color,
    isLight: Boolean,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    Surface(
        onClick = onClick,
        modifier = modifier,
        shape = RoundedCornerShape(16.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, if (value > 0) accent.copy(alpha = 0.35f) else MaterialTheme.colorScheme.outlineVariant),
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Box(Modifier.size(width = 3.dp, height = 12.dp).clip(RoundedCornerShape(2.dp)).background(accent))
                Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Text(
                value.toString(),
                style = MaterialTheme.typography.headlineSmall.copy(fontFeatureSettings = "tnum"),
                fontWeight = FontWeight.Bold,
                color = if (value > 0) accent else MaterialTheme.colorScheme.onSurface,
            )
        }
    }
}

@Composable
private fun AdmissionChoice(title: String, value: String, options: List<Pair<String, String>>, onChange: (String) -> Unit) {
    com.schooldb.mobile.ui.WorkspaceOptionPicker(
        label = title, value = value, options = options, onSelect = onChange,
        placeholder = "Select",
    )
}

@Composable
private fun AdmissionAgeCalculator(year: JSONObject?, classes: List<JSONObject>) {
    var dob by remember { mutableStateOf("") }
    OutlinedTextField(value = dob, onValueChange = { dob = it }, label = { Text("Date of birth (YYYY-MM-DD)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
    val policy = year?.optJSONObject("policy")
    val birth = runCatching { LocalDate.parse(dob) }.getOrNull()
    val cutoff = runCatching { LocalDate.parse(policy?.string("ageAsOfDate").orEmpty()) }.getOrNull()
    if (birth != null && cutoff != null && !birth.isAfter(cutoff)) {
        val months = (cutoff.year - birth.year) * 12 + cutoff.monthValue - birth.monthValue - (if (cutoff.dayOfMonth < birth.dayOfMonth) 1 else 0)
        val anchor = birth.plusMonths(months.toLong())
        val days = java.time.temporal.ChronoUnit.DAYS.between(anchor, cutoff)
        Text("Estimated age at cutoff $cutoff: ${months / 12}y ${months % 12}m ${days}d", fontWeight = FontWeight.SemiBold)
        val rules = policy?.optJSONObject("rules")
        val eligible = classes.filter { cls -> rules?.optJSONObject(cls.string("id"))?.let { months in it.optInt("minMonths")..it.optInt("maxMonths") } == true }
        Text("Eligible classes: " + eligible.joinToString { it.string("name") }.ifBlank { "None configured or eligible" })
    } else Text("Enter a valid birth date. Eligibility requires the school's configured cutoff.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
}

@Composable
private fun AdmissionActionDialog(
    action: String,
    row: JSONObject?,
    classes: List<JSONObject>,
    staff: List<JSONObject>,
    admin: Boolean,
    busy: Boolean,
    error: String,
    onDismiss: () -> Unit,
    onSave: (JSONObject) -> Unit,
) {
    var name by remember { mutableStateOf("") }; var parent by remember { mutableStateOf("") }; var mobile by remember { mutableStateOf("") }
    var dob by remember { mutableStateOf(row?.string("dob")?.take(10).orEmpty()) }
    var syllabusId by remember { mutableStateOf("") }; var branchId by remember { mutableStateOf("") }
    var syllabi by remember { mutableStateOf<List<AdminSyllabusOption>>(emptyList()) }
    LaunchedEffect(action) {
        if (action == "new" && syllabi.isEmpty()) {
            syllabi = runCatching { withContext(Dispatchers.IO) { AdminContentRepository().options() } }.getOrDefault(emptyList())
        }
    }
    val branches = if (syllabusId.isBlank()) syllabi.flatMap { it.branches }
    else syllabi.find { it.id == syllabusId }?.branches.orEmpty()
    val allowedClassIds = if (syllabusId.isBlank() && branchId.isBlank()) null else {
        val matching = if (branchId.isNotBlank()) branches.filter { it.id == branchId } else branches
        matching.flatMap { it.classes }.map { it.id }.toSet()
    }
    val filteredClasses = if (allowedClassIds == null) classes else classes.filter { it.string("id") in allowedClassIds }
    var cls by remember { mutableStateOf("") }; var option by remember { mutableStateOf("") }; var note by remember { mutableStateOf("") }
    var stage by remember { mutableStateOf("ENTRANCE") }; var whenText by remember { mutableStateOf("") }; var member by remember { mutableStateOf("") }
    val validDate = runCatching { LocalDate.parse(dob) }.getOrNull()?.let { !it.isAfter(LocalDate.now()) } == true
    val scheduled = schoolTime(whenText)
    val valid = when (action) {
        "new" -> name.trim().length >= 2 && parent.trim().length >= 2 && mobile.matches(Regex("[0-9]{10}")) && cls.isNotBlank() && (dob.isBlank() || validDate)
        "application" -> validDate && option.isNotBlank()
        "status", "complete" -> option.isNotBlank()
        "document" -> option.isNotBlank() && (option != "REJECTED" || note.isNotBlank())
        "close" -> option.isNotBlank() && (option != "OTHER" || note.isNotBlank())
        "stage" -> option.isNotBlank() && (option != "SCHEDULED" || (scheduled != null && member.isNotBlank()))
        "followup" -> scheduled != null && member.isNotBlank() && note.isNotBlank()
        else -> true
    }
    val dialogTitle = when (action) {
        "new" -> "New enquiry"
        "application" -> "Create application"
        "status" -> "Update status"
        "complete" -> "Complete follow-up"
        "document" -> "Review document"
        "close" -> "Close enquiry"
        "stage" -> "Update stage"
        "followup" -> "Schedule follow-up"
        "reopen" -> "Restore enquiry"
        "accept" -> "Accept enquiry"
        else -> label(action)
    }
    SchoolDbPremiumDialog(
        onDismissRequest = onDismiss,
        title = { Text(dialogTitle) },
        text = {
            Column(Modifier.heightIn(max = 420.dp).fillMaxWidth().verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                when (action) {
                    "new" -> {
                        OutlinedTextField(name, { name = it }, label = { Text("Student name") })
                        OutlinedTextField(parent, { parent = it }, label = { Text("Parent name") })
                        OutlinedTextField(mobile, { mobile = it }, label = { Text("Mobile number") })
                        if (syllabi.isNotEmpty()) {
                            AdmissionChoice("Syllabus", syllabusId, listOf("" to "All syllabi") + syllabi.map { it.id to it.name }) {
                                syllabusId = it; branchId = ""; cls = ""
                            }
                            AdmissionChoice("Academic branch", branchId, listOf("" to "All branches") + branches.map { it.id to it.name }) {
                                branchId = it; cls = ""
                            }
                        }
                        AdmissionChoice("Class", cls, filteredClasses.map { it.string("id") to it.string("name") }) { cls = it }
                        OutlinedTextField(dob, { dob = it }, label = { Text("DOB (optional, YYYY-MM-DD)") })
                        OutlinedTextField(note, { note = it }, label = { Text("Notes") })
                    }
                    "application" -> {
                        OutlinedTextField(dob, { dob = it }, label = { Text("DOB (YYYY-MM-DD)") })
                        AdmissionChoice("Gender", option, listOf("MALE", "FEMALE", "OTHER").map { it to label(it) }) { option = it }
                        Text("Age exceptions and signed undertakings must be reviewed on the web.")
                    }
                    "document" -> {
                        Text("Review the actual document before verifying it.")
                        AdmissionChoice("Verification", option, listOf("PENDING", "VERIFIED", "REJECTED").map { it to label(it) }) { option = it }
                        OutlinedTextField(note, { note = it.take(500) }, label = { Text("Review note") })
                    }
                    "status" -> {
                        AdmissionChoice("Status", option, listOf("UNDER_REVIEW", "APPROVED", "WAITLISTED", "REJECTED").map { it to label(it) }) { option = it }
                        OutlinedTextField(note, { note = it }, label = { Text("Note") })
                    }
                    "stage" -> {
                        AdmissionChoice("Stage", stage, listOf("ENTRANCE", "INTERVIEW").map { it to label(it) }) { stage = it }
                        AdmissionChoice("Status", option, (listOf("PENDING", "SCHEDULED", "PASSED", "FAILED") + (if (admin) listOf("NOT_REQUIRED") else emptyList())).map { it to label(it) }) { option = it }
                        if (option == "SCHEDULED") {
                            OutlinedTextField(whenText, { whenText = it }, label = { Text("IST date/time (YYYY-MM-DDTHH:MM)") })
                            AdmissionChoice("Staff", member, staff.map { it.string("id") to it.string("name") }) { member = it }
                        }
                    }
                    "followup" -> {
                        AdmissionChoice("Staff", member, staff.filter { it.string("role") != "TEACHER" }.map { it.string("id") to it.string("name") }) { member = it }
                        OutlinedTextField(whenText, { whenText = it }, label = { Text("IST date/time (YYYY-MM-DDTHH:MM)") })
                        OutlinedTextField(note, { note = it }, label = { Text("Follow-up note") })
                    }
                    "close" -> {
                        AdmissionChoice("Closure reason", option, listOf("NOT_INTERESTED", "JOINED_ANOTHER_SCHOOL", "NO_RESPONSE", "NOT_ELIGIBLE", "FEES_OR_AFFORDABILITY", "DISTANCE_OR_TRANSPORT", "SEATS_UNAVAILABLE", "DUPLICATE", "OTHER").map { it to label(it) }) { option = it }
                        OutlinedTextField(note, { note = it }, label = { Text("Remarks") })
                        Text("Pending follow-ups will be cancelled. An administrator can restore this enquiry.")
                    }
                    "complete" -> {
                        AdmissionChoice("Outcome", option, listOf("INTERESTED", "CALL_BACK", "NO_RESPONSE", "NOT_INTERESTED", "OTHER").map { it to label(it) }) { option = it }
                        OutlinedTextField(note, { note = it }, label = { Text("Completion note") })
                    }
                    else -> Text("Confirm this enquiry action?")
                }
                if (error.isNotBlank()) Text(error, color = MaterialTheme.colorScheme.error)
            }
        },
        confirmButton = {
            Button(enabled = valid && !busy, onClick = {
                val body = when (action) {
                    "new" -> JSONObject().put("classId", cls).put("studentName", name.trim()).put("parentName", parent.trim()).put("mobile", mobile).put("dob", if (dob.isBlank()) JSONObject.NULL else dob).put("source", "WALK_IN").put("notes", note)
                    "application" -> JSONObject().put("gender", option).put("dob", dob)
                    "document" -> JSONObject().put("action", "REVIEW").put("status", option).put("note", note)
                    "status" -> JSONObject().put("status", option).put("note", note)
                    "stage" -> JSONObject().put("stage", stage).put("status", option).put("scheduledAt", if (option == "SCHEDULED") scheduled else JSONObject.NULL).put("assignedMemberId", if (option == "SCHEDULED") member else JSONObject.NULL)
                    "followup" -> JSONObject().put("action", "CREATE").put("assignedMemberId", member).put("dueAt", scheduled).put("note", note)
                    "close" -> JSONObject().put("action", "CLOSE").put("reason", option).put("remarks", note)
                    "complete" -> JSONObject().put("action", "COMPLETE").put("outcome", option).put("completionNote", note)
                    else -> JSONObject().put("action", action.uppercase())
                }; onSave(body)
            }) { Text(if (busy) "Saving…" else "Confirm") }
        },
        dismissButton = { TextButton(onClick = onDismiss, enabled = !busy) { Text("Cancel") } },
    )
}

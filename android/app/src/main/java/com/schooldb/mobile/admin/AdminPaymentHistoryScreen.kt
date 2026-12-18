package com.schooldb.mobile.admin

import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.composables.icons.lucide.ArrowRight
import com.composables.icons.lucide.BadgeIndianRupee
import com.composables.icons.lucide.ChevronDown
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.RefreshCw
import com.composables.icons.lucide.Search
import com.composables.icons.lucide.WalletCards
import com.composables.icons.lucide.X
import com.schooldb.mobile.network.ApiException
import com.schooldb.mobile.network.AuthenticatedApiClient
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import java.io.IOException
import java.text.NumberFormat
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.abs
import kotlin.math.roundToLong

private data class PaymentYearOption(val id: String, val name: String, val active: Boolean)

private data class PaymentModeChip(val mode: String, val label: String, val count: Int)

private data class PaymentReceiptItem(
    val id: String,
    val receiptNo: String,
    val amount: Double,
    val paymentDate: String,
    val paymentMode: String,
    val paymentModeLabel: String,
    val studentName: String,
    val admissionNo: String,
    val className: String,
    val sectionName: String,
)

private fun formatPaymentWhole(value: Double): String =
    NumberFormat.getCurrencyInstance(Locale.forLanguageTag("en-IN"))
        .apply { minimumFractionDigits = 0; maximumFractionDigits = 0 }
        .format(value.roundToLong())

private fun formatPaymentExact(value: Double): String {
    val hasFraction = abs(value - value.roundToLong()) > 0.005
    return NumberFormat.getCurrencyInstance(Locale.forLanguageTag("en-IN"))
        .apply {
            minimumFractionDigits = if (hasFraction) 2 else 0
            maximumFractionDigits = if (hasFraction) 2 else 0
        }
        .format(value)
}

private fun formatPaymentCompact(value: Double): String = when {
    value >= 10_000_000.0 -> String.format(Locale.US, "₹%.2fCr", value / 10_000_000.0)
    value >= 100_000.0 -> String.format(Locale.US, "₹%.2fL", value / 100_000.0)
    value >= 1_000.0 -> String.format(Locale.US, "₹%.1fK", value / 1_000.0)
    else -> "₹${value.roundToLong()}"
}

private fun formatPaymentDateLabel(iso: String): String = runCatching {
    LocalDate.parse(iso.take(10)).format(DateTimeFormatter.ofPattern("dd MMM yyyy"))
}.getOrDefault(iso.take(10))

private fun modeAccentColor(mode: String): Color = when (mode.uppercase()) {
    "UPI", "ONLINE" -> Color(0xFF4F46E5) // Indigo
    "CASH" -> Color(0xFF059669) // Emerald
    "BANK_TRANSFER" -> Color(0xFF0284C7) // Sky
    "CARD" -> Color(0xFF7C3AED) // Violet
    "CHEQUE", "DD" -> Color(0xFFD97706) // Amber
    else -> Color(0xFF64748B) // Slate
}

private val PERIOD_TABS = listOf(
    "TODAY" to "Today",
    "WEEK" to "7 days",
    "MONTH" to "This month",
    "ALL" to "All",
)

@Composable
internal fun AdminPaymentHistoryScreen(
    initialAcademicYearId: String = "",
    onBack: () -> Unit,
    onReceipt: (String) -> Unit,
) {
    BackHandler(onBack = onBack)
    val api = remember { AuthenticatedApiClient() }
    val haptic = LocalHapticFeedback.current
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f

    var search by rememberSaveable { mutableStateOf("") }
    var period by rememberSaveable { mutableStateOf("TODAY") }
    var mode by rememberSaveable { mutableStateOf("ALL") }
    var academicYearId by rememberSaveable(initialAcademicYearId) { mutableStateOf(initialAcademicYearId) }
    var page by rememberSaveable { mutableIntStateOf(1) }
    var refreshKey by remember { mutableIntStateOf(0) }

    var academicYearName by remember { mutableStateOf<String?>(null) }
    var academicYears by remember { mutableStateOf<List<PaymentYearOption>>(emptyList()) }
    var availableModes by remember { mutableStateOf<List<PaymentModeChip>>(emptyList()) }
    var payments by remember { mutableStateOf<List<PaymentReceiptItem>>(emptyList()) }
    var total by remember { mutableIntStateOf(0) }
    var pageSize by remember { mutableIntStateOf(25) }
    var filteredAmount by remember { mutableDoubleStateOf(0.0) }
    var filteredCount by remember { mutableIntStateOf(0) }
    var todayAmount by remember { mutableDoubleStateOf(0.0) }
    var todayCount by remember { mutableIntStateOf(0) }
    var monthAmount by remember { mutableDoubleStateOf(0.0) }
    var monthCount by remember { mutableIntStateOf(0) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(period, mode, academicYearId, search, page, refreshKey) {
        if (search.isNotBlank()) delay(250)
        loading = true
        error = null
        try {
            val params = buildList {
                add("period=$period")
                if (mode != "ALL") add("mode=${Uri.encode(mode)}")
                if (academicYearId.isNotBlank()) add("academicYearId=${Uri.encode(academicYearId)}")
                if (search.isNotBlank()) add("q=${Uri.encode(search.trim())}")
                add("page=$page")
            }.joinToString("&")
            val data = withContext(Dispatchers.IO) {
                api.get(
                    "api/v1/mobile/admin/payments?$params",
                    cacheTtlMillis = 45_000L,
                    forceRefresh = refreshKey > 0,
                )
            }
            academicYearName = data.optString("academicYearName").takeIf { it.isNotBlank() && it != "null" }
            val resolvedYear = data.optString("academicYearId").takeIf { it.isNotBlank() && it != "null" }
            if (academicYearId.isBlank() && resolvedYear != null) academicYearId = resolvedYear

            val yearsArr = data.optJSONArray("academicYears")
            academicYears = (0 until (yearsArr?.length() ?: 0)).mapNotNull { i ->
                yearsArr?.optJSONObject(i)?.let {
                    PaymentYearOption(it.optString("id"), it.optString("name"), it.optBoolean("active"))
                }
            }
            val summary = data.optJSONObject("summary")
            filteredAmount = summary?.optDouble("filteredAmount") ?: 0.0
            filteredCount = summary?.optInt("filteredCount") ?: 0
            todayAmount = summary?.optDouble("todayAmount") ?: 0.0
            todayCount = summary?.optInt("todayCount") ?: 0
            monthAmount = summary?.optDouble("monthAmount") ?: 0.0
            monthCount = summary?.optInt("monthCount") ?: 0

            val modesArr = data.optJSONArray("availableModes")
            availableModes = (0 until (modesArr?.length() ?: 0)).mapNotNull { i ->
                modesArr?.optJSONObject(i)?.let {
                    PaymentModeChip(it.optString("mode"), it.optString("label"), it.optInt("count"))
                }
            }
            total = data.optInt("total")
            pageSize = data.optInt("pageSize", 25)

            val listArr = data.optJSONArray("payments")
            payments = (0 until (listArr?.length() ?: 0)).mapNotNull { i ->
                listArr?.optJSONObject(i)?.let { p ->
                    PaymentReceiptItem(
                        id = p.optString("id"),
                        receiptNo = p.optString("receiptNo"),
                        amount = p.optDouble("amount"),
                        paymentDate = p.optString("paymentDate"),
                        paymentMode = p.optString("paymentMode"),
                        paymentModeLabel = p.optString("paymentModeLabel"),
                        studentName = p.optString("studentName"),
                        admissionNo = p.optString("admissionNo"),
                        className = p.optString("className"),
                        sectionName = p.optString("sectionName"),
                    )
                }
            }
        } catch (cancel: CancellationException) {
            throw cancel
        } catch (failure: Exception) {
            error = when (failure) {
                is ApiException -> failure.message
                is IOException -> "Could not reach SchoolDB. Check your connection."
                else -> "Unable to load payment history."
            }
        } finally {
            loading = false
        }
    }

    val periodLabel = PERIOD_TABS.firstOrNull { it.first == period }?.second ?: "Today"

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            AdminPremiumPageHeader(
                title = "Payment history",
                subtitle = listOfNotNull(academicYearName, periodLabel).joinToString(" · "),
                onBack = onBack,
                actionIcon = Lucide.RefreshCw,
                actionDescription = "Refresh payments",
                onAction = { refreshKey++ },
            )
        },
    ) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            // 1. Compact search + Year switcher row
            item {
                Row(
                    Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    OutlinedTextField(
                        value = search,
                        onValueChange = { search = it.take(80); page = 1 },
                        modifier = Modifier.weight(1f),
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        placeholder = { Text("Student or receipt #", maxLines = 1, overflow = TextOverflow.Ellipsis) },
                        leadingIcon = {
                            Icon(Lucide.Search, contentDescription = null, modifier = Modifier.size(17.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                        },
                        trailingIcon = if (search.isNotEmpty()) {
                            {
                                IconButton(onClick = { search = ""; page = 1 }) {
                                    Icon(Lucide.X, contentDescription = "Clear search", modifier = Modifier.size(16.dp))
                                }
                            }
                        } else null,
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = MaterialTheme.colorScheme.surface,
                            unfocusedContainerColor = MaterialTheme.colorScheme.surface,
                            focusedBorderColor = MaterialTheme.colorScheme.primary,
                            unfocusedBorderColor = MaterialTheme.colorScheme.outlineVariant,
                        ),
                    )
                    if (academicYears.size > 1) {
                        PaymentYearPill(
                            label = academicYearName ?: "Year",
                            options = academicYears,
                            selectedId = academicYearId,
                            onSelect = { id ->
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                academicYearId = id
                                mode = "ALL"
                                page = 1
                            },
                        )
                    }
                }
            }

            // 2. Period segmented control (Today is default)
            item {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.6f),
                ) {
                    Row(
                        Modifier.fillMaxWidth().padding(3.dp),
                        horizontalArrangement = Arrangement.spacedBy(3.dp),
                    ) {
                        PERIOD_TABS.forEach { (key, label) ->
                            val selected = period == key
                            Surface(
                                onClick = {
                                    if (!selected) {
                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                        period = key
                                        mode = "ALL"
                                        page = 1
                                    }
                                },
                                modifier = Modifier.weight(1f),
                                shape = RoundedCornerShape(9.dp),
                                color = if (selected) MaterialTheme.colorScheme.surface else Color.Transparent,
                                shadowElevation = if (selected) 1.dp else 0.dp,
                            ) {
                                Box(
                                    Modifier.padding(vertical = 7.dp),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Text(
                                        label,
                                        fontSize = 12.sp,
                                        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                        color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                                        maxLines = 1,
                                    )
                                }
                            }
                        }
                    }
                }
            }

            // 3. Payment mode filter pills (when multiple modes exist in period)
            if (availableModes.size > 1 || mode != "ALL") {
                item {
                    Row(
                        Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        PaymentModeFilterPill(
                            label = "All modes",
                            selected = mode == "ALL",
                            accent = MaterialTheme.colorScheme.primary,
                            onClick = {
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                mode = "ALL"
                                page = 1
                            },
                        )
                        availableModes.forEach { item ->
                            PaymentModeFilterPill(
                                label = "${item.label} (${item.count})",
                                selected = mode == item.mode,
                                accent = modeAccentColor(item.mode),
                                onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    mode = item.mode
                                    page = 1
                                },
                            )
                        }
                    }
                }
            }

            // 4. Compact Collection Summary Strip
            item {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                ) {
                    Row(
                        Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                "$periodLabel collected",
                                fontSize = 11.sp,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                            Text(
                                formatPaymentWhole(filteredAmount),
                                style = MaterialTheme.typography.titleLarge.copy(fontFeatureSettings = "tnum"),
                                fontWeight = FontWeight.ExtraBold,
                                color = if (filteredAmount > 0.0) Color(0xFF059669) else MaterialTheme.colorScheme.onSurface,
                            )
                        }
                        Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(3.dp)) {
                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = MaterialTheme.colorScheme.primary.copy(alpha = if (isLight) 0.10f else 0.22f),
                            ) {
                                Text(
                                    "$filteredCount ${if (filteredCount == 1) "receipt" else "receipts"}",
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.primary,
                                )
                            }
                            Text(
                                if (period == "TODAY") "Month: ${formatPaymentCompact(monthAmount)} ($monthCount)"
                                else "Today: ${formatPaymentCompact(todayAmount)} ($todayCount)",
                                fontSize = 11.sp,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                }
            }

            if (loading) {
                item { LinearProgressIndicator(Modifier.fillMaxWidth().clip(RoundedCornerShape(4.dp))) }
            }

            error?.let { message ->
                item {
                    AdminCard(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(message, color = MaterialTheme.colorScheme.error)
                            TextButton(onClick = { refreshKey++ }) { Text("Try again") }
                        }
                    }
                }
            }

            // 5. Empty State with quick switch CTA when Today is empty
            if (!loading && error == null && payments.isEmpty()) {
                item {
                    AdminCard(Modifier.fillMaxWidth()) {
                        Column(
                            Modifier.fillMaxWidth().padding(24.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Surface(
                                modifier = Modifier.size(44.dp),
                                shape = RoundedCornerShape(12.dp),
                                color = MaterialTheme.colorScheme.primary.copy(alpha = if (isLight) 0.10f else 0.20f),
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(Lucide.BadgeIndianRupee, null, Modifier.size(22.dp), tint = MaterialTheme.colorScheme.primary)
                                }
                            }
                            Text(
                                if (period == "TODAY" && search.isBlank() && mode == "ALL")
                                    "No payments recorded today"
                                else
                                    "No matching receipts",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.SemiBold,
                            )
                            Text(
                                if (period == "TODAY" && monthCount > 0)
                                    "$monthCount payments (${formatPaymentWhole(monthAmount)}) collected this month."
                                else
                                    "Try switching the time period or clearing filters.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                            if (period == "TODAY" && search.isBlank()) {
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 4.dp)) {
                                    if (monthCount > 0) {
                                        FilledTonalButton(
                                            onClick = {
                                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                                period = "MONTH"
                                                page = 1
                                            },
                                            shape = RoundedCornerShape(10.dp),
                                        ) { Text("View this month ($monthCount)") }
                                    }
                                    OutlinedButton(
                                        onClick = {
                                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                            period = "ALL"
                                            page = 1
                                        },
                                        shape = RoundedCornerShape(10.dp),
                                    ) { Text("All payments") }
                                }
                            }
                        }
                    }
                }
            }

            // 6. Receipt Cards
            items(payments, key = { it.id }) { receipt ->
                PaymentReceiptCard(
                    item = receipt,
                    onClick = {
                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        onReceipt(receipt.id)
                    },
                )
            }

            // 7. Pagination Footer
            if (total > pageSize) {
                val totalPages = ((total + pageSize - 1) / pageSize).coerceAtLeast(1)
                item {
                    Row(
                        Modifier.fillMaxWidth().padding(top = 4.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        OutlinedButton(
                            onClick = { page = (page - 1).coerceAtLeast(1) },
                            enabled = !loading && page > 1,
                            shape = RoundedCornerShape(10.dp),
                        ) { Text("Previous") }
                        Text(
                            "Page $page of $totalPages",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        OutlinedButton(
                            onClick = { page += 1 },
                            enabled = !loading && page * pageSize < total,
                            shape = RoundedCornerShape(10.dp),
                        ) { Text("Next") }
                    }
                }
            }

            item { Spacer(Modifier.height(10.dp)) }
        }
    }
}

@Composable
private fun PaymentReceiptCard(
    item: PaymentReceiptItem,
    onClick: () -> Unit,
) {
    val accent = modeAccentColor(item.paymentMode)
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f
    val classTag = listOf(item.className, item.sectionName).filter { it.isNotBlank() }.joinToString(" · ")

    Surface(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 11.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Surface(
                modifier = Modifier.size(38.dp),
                shape = RoundedCornerShape(10.dp),
                color = accent.copy(alpha = if (isLight) 0.11f else 0.22f),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(Lucide.WalletCards, contentDescription = null, modifier = Modifier.size(17.dp), tint = accent)
                }
            }

            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        item.studentName,
                        modifier = Modifier.weight(1f, fill = false),
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    if (classTag.isNotBlank()) {
                        Surface(
                            shape = RoundedCornerShape(5.dp),
                            color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.7f),
                        ) {
                            Text(
                                classTag,
                                modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp),
                                fontSize = 10.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                }
                Text(
                    listOfNotNull(
                        item.receiptNo.takeIf { it.isNotBlank() },
                        formatPaymentDateLabel(item.paymentDate),
                    ).joinToString(" · "),
                    fontSize = 11.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }

            Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(
                    formatPaymentExact(item.amount),
                    style = MaterialTheme.typography.titleSmall.copy(fontFeatureSettings = "tnum"),
                    fontWeight = FontWeight.ExtraBold,
                    color = Color(0xFF059669),
                )
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    Surface(
                        shape = RoundedCornerShape(5.dp),
                        color = accent.copy(alpha = if (isLight) 0.11f else 0.22f),
                    ) {
                        Text(
                            item.paymentModeLabel,
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 1.dp),
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = accent,
                        )
                    }
                    Icon(Lucide.ArrowRight, contentDescription = null, modifier = Modifier.size(13.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
    }
}

@Composable
private fun PaymentModeFilterPill(
    label: String,
    selected: Boolean,
    accent: Color,
    onClick: () -> Unit,
) {
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(9.dp),
        color = if (selected) accent.copy(alpha = if (isLight) 0.12f else 0.22f) else MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, if (selected) accent else MaterialTheme.colorScheme.outlineVariant),
    ) {
        Text(
            label,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
            fontSize = 11.sp,
            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
            color = if (selected) accent else MaterialTheme.colorScheme.onSurface,
        )
    }
}

@Composable
private fun PaymentYearPill(
    label: String,
    options: List<PaymentYearOption>,
    selectedId: String,
    onSelect: (String) -> Unit,
) {
    var expanded by remember { mutableStateOf(false) }
    Box {
        Surface(
            onClick = { expanded = true },
            shape = RoundedCornerShape(12.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        ) {
            Row(
                Modifier.padding(horizontal = 10.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Text(label, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
                Icon(Lucide.ChevronDown, contentDescription = "Academic year", modifier = Modifier.size(14.dp))
            }
        }
        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            options.forEach { year ->
                DropdownMenuItem(
                    text = {
                        Text(
                            if (year.active) "${year.name} · Active" else year.name,
                            fontWeight = if (year.id == selectedId) FontWeight.Bold else FontWeight.Normal,
                            color = if (year.id == selectedId) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
                        )
                    },
                    onClick = {
                        expanded = false
                        onSelect(year.id)
                    },
                )
            }
        }
    }
}

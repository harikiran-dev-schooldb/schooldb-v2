package com.schooldb.mobile.admin

import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.lerp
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
import com.composables.icons.lucide.CircleAlert
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.ReceiptIndianRupee
import com.composables.icons.lucide.WalletCards
import com.schooldb.mobile.network.ApiException
import com.schooldb.mobile.network.AuthenticatedApiClient
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.IOException
import java.text.NumberFormat
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.abs
import kotlin.math.roundToLong

private data class FeeYearOption(val id: String, val name: String, val active: Boolean)

private data class FeeAgeingBucket(val count: Int, val amount: Double)

private data class FeeStudentHealthBucket(
    val key: String,
    val label: String,
    val totalStudents: Int,
    val paidCount: Int,
    val partialCount: Int,
    val pendingCount: Int,
    val waivedCount: Int,
    val totalPayable: Double,
    val totalPaid: Double,
    val outstanding: Double,
    val collectionEfficiency: Double,
)

private data class FeeStudentHealthSummary(
    val all: FeeStudentHealthBucket,
    val terms: List<FeeStudentHealthBucket>,
)

private data class FeeModeItem(
    val mode: String,
    val label: String,
    val amount: Double,
    val count: Int,
    val share: Double,
)

private data class FeeRecentReceipt(
    val id: String,
    val receiptNo: String,
    val paymentDate: String,
    val amount: Double,
    val paymentMode: String,
    val paymentModeLabel: String,
    val studentName: String,
    val className: String,
    val sectionName: String,
)

private data class FeeHubPayload(
    val academicYearId: String?,
    val academicYearName: String?,
    val academicYears: List<FeeYearOption>,
    val totalPayable: Double,
    val totalPaid: Double,
    val outstanding: Double,
    val efficiency: Double,
    val pendingCount: Int,
    val partialCount: Int,
    val today: Double,
    val todayCount: Int,
    val thisMonth: Double,
    val thisMonthCount: Int,
    val previousMonth: Double,
    val ageingCurrent: FeeAgeingBucket,
    val ageing31To60: FeeAgeingBucket,
    val ageing61To90: FeeAgeingBucket,
    val ageingOver90: FeeAgeingBucket,
    val totalOverdueAmount: Double,
    val totalOverdueCount: Int,
    val studentHealth: FeeStudentHealthSummary?,
    val paymentModes: List<FeeModeItem>,
    val recentPayments: List<FeeRecentReceipt>,
)

private fun formatFeeWhole(value: Double): String =
    NumberFormat.getCurrencyInstance(Locale.forLanguageTag("en-IN"))
        .apply { minimumFractionDigits = 0; maximumFractionDigits = 0 }
        .format(value.roundToLong())

private fun formatFeeExact(value: Double): String {
    val hasFraction = abs(value - value.roundToLong()) > 0.005
    return NumberFormat.getCurrencyInstance(Locale.forLanguageTag("en-IN"))
        .apply {
            minimumFractionDigits = if (hasFraction) 2 else 0
            maximumFractionDigits = if (hasFraction) 2 else 0
        }
        .format(value)
}

private fun formatFeeCompact(value: Double): String = when {
    value >= 10_000_000.0 -> String.format(Locale.US, "₹%.2fCr", value / 10_000_000.0)
    value >= 100_000.0 -> String.format(Locale.US, "₹%.1fL", value / 100_000.0)
    value >= 1_000.0 -> String.format(Locale.US, "₹%.1fK", value / 1_000.0)
    else -> "₹${value.roundToLong()}"
}

private fun formatReceiptDate(iso: String): String = runCatching {
    LocalDate.parse(iso.take(10)).format(DateTimeFormatter.ofPattern("dd MMM"))
}.getOrDefault(iso.take(10))

@Composable
private fun paymentModeAccent(mode: String, isLight: Boolean = true): Color = when (mode.uppercase()) {
    "UPI", "ONLINE" -> if (isLight) androidx.compose.material3.MaterialTheme.colorScheme.primary else androidx.compose.material3.MaterialTheme.colorScheme.primary
    "CASH" -> if (isLight) MaterialTheme.colorScheme.tertiary else MaterialTheme.colorScheme.tertiary
    "BANK_TRANSFER" -> if (isLight) androidx.compose.material3.MaterialTheme.colorScheme.tertiary else Color(0xFF38BDF8)
    "CARD" -> if (isLight) androidx.compose.material3.MaterialTheme.colorScheme.tertiary else androidx.compose.material3.MaterialTheme.colorScheme.tertiary
    "CHEQUE", "DD" -> if (isLight) MaterialTheme.colorScheme.tertiary else MaterialTheme.colorScheme.tertiary
    else -> MaterialTheme.colorScheme.tertiary
}

/** Finance hub combining live collection KPIs, overdue ageing, payment mode split and recent receipts. */
@Composable
internal fun AdminFeesHub(
    dashboard: AdminDashboard?,
    modifier: Modifier = Modifier,
    onPayments: (String?) -> Unit,
    onOutstanding: (String?) -> Unit,
    onOutstandingTerm: ((String?, String?) -> Unit)? = null,
) {
    val api = remember { AuthenticatedApiClient() }
    val haptic = LocalHapticFeedback.current
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f

    var selectedYearId by rememberSaveable { mutableStateOf<String?>(null) }
    var selectedTermKey by rememberSaveable { mutableStateOf("ALL") }
    var refreshKey by remember { mutableIntStateOf(0) }
    var payload by remember { mutableStateOf<FeeHubPayload?>(null) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(selectedYearId, refreshKey) {
        loading = true
        error = null
        try {
            val path = buildString {
                append("api/v1/mobile/admin/fees")
                selectedYearId?.let { append("?academicYearId=").append(Uri.encode(it)) }
            }
            val data = withContext(Dispatchers.IO) {
                api.get(path, cacheTtlMillis = 60_000L, forceRefresh = refreshKey > 0)
            }
            val yearsArr = data.optJSONArray("academicYears")
            val years = (0 until (yearsArr?.length() ?: 0)).mapNotNull { i ->
                yearsArr?.optJSONObject(i)?.let {
                    FeeYearOption(it.optString("id"), it.optString("name"), it.optBoolean("active"))
                }
            }
            val summary = data.optJSONObject("summary")
            val collection = data.optJSONObject("collection")
            val ageing = data.optJSONObject("ageing")
            fun bucket(key: String): FeeAgeingBucket {
                val obj = ageing?.optJSONObject(key)
                return FeeAgeingBucket(obj?.optInt("count") ?: 0, obj?.optDouble("amount") ?: 0.0)
            }
            val modesArr = data.optJSONArray("paymentModes")
            val modes = (0 until (modesArr?.length() ?: 0)).mapNotNull { i ->
                modesArr?.optJSONObject(i)?.let {
                    FeeModeItem(
                        mode = it.optString("mode"),
                        label = it.optString("label"),
                        amount = it.optDouble("amount"),
                        count = it.optInt("count"),
                        share = it.optDouble("share"),
                    )
                }
            }
            val recentArr = data.optJSONArray("recentPayments")
            val recents = (0 until (recentArr?.length() ?: 0)).mapNotNull { i ->
                recentArr?.optJSONObject(i)?.let {
                    FeeRecentReceipt(
                        id = it.optString("id"),
                        receiptNo = it.optString("receiptNo"),
                        paymentDate = it.optString("paymentDate"),
                        amount = it.optDouble("amount"),
                        paymentMode = it.optString("paymentMode"),
                        paymentModeLabel = it.optString("paymentModeLabel"),
                        studentName = it.optString("studentName"),
                        className = it.optString("className"),
                        sectionName = it.optString("sectionName"),
                    )
                }
            }
            fun parseHealthBucket(obj: org.json.JSONObject): FeeStudentHealthBucket =
                FeeStudentHealthBucket(
                    key = obj.optString("key"),
                    label = obj.optString("label"),
                    totalStudents = obj.optInt("totalStudents"),
                    paidCount = obj.optInt("paidCount"),
                    partialCount = obj.optInt("partialCount"),
                    pendingCount = obj.optInt("pendingCount"),
                    waivedCount = obj.optInt("waivedCount"),
                    totalPayable = obj.optDouble("totalPayable"),
                    totalPaid = obj.optDouble("totalPaid"),
                    outstanding = obj.optDouble("outstanding"),
                    collectionEfficiency = obj.optDouble("collectionEfficiency"),
                )
            val healthObj = data.optJSONObject("studentHealth")
            val studentHealth = healthObj?.optJSONObject("all")?.let { allObj ->
                val termsArr = healthObj.optJSONArray("terms")
                val termsList = (0 until (termsArr?.length() ?: 0)).mapNotNull { i ->
                    termsArr?.optJSONObject(i)?.let(::parseHealthBucket)
                }
                FeeStudentHealthSummary(all = parseHealthBucket(allObj), terms = termsList)
            }
            payload = FeeHubPayload(
                academicYearId = data.optString("academicYearId").takeIf { it.isNotBlank() && it != "null" },
                academicYearName = data.optString("academicYearName").takeIf { it.isNotBlank() && it != "null" },
                academicYears = years,
                totalPayable = summary?.optDouble("totalPayable") ?: 0.0,
                totalPaid = summary?.optDouble("totalPaid") ?: 0.0,
                outstanding = summary?.optDouble("outstanding") ?: 0.0,
                efficiency = summary?.optDouble("collectionEfficiency") ?: 0.0,
                pendingCount = summary?.optInt("pendingCount") ?: 0,
                partialCount = summary?.optInt("partialCount") ?: 0,
                today = collection?.optDouble("today") ?: 0.0,
                todayCount = collection?.optInt("todayPaymentCount") ?: 0,
                thisMonth = collection?.optDouble("thisMonth") ?: 0.0,
                thisMonthCount = collection?.optInt("thisMonthPaymentCount") ?: 0,
                previousMonth = collection?.optDouble("previousMonth") ?: 0.0,
                ageingCurrent = bucket("current"),
                ageing31To60 = bucket("days31To60"),
                ageing61To90 = bucket("days61To90"),
                ageingOver90 = bucket("over90"),
                totalOverdueAmount = ageing?.optDouble("totalOverdueAmount") ?: 0.0,
                totalOverdueCount = ageing?.optInt("totalOverdueCount") ?: 0,
                studentHealth = studentHealth,
                paymentModes = modes,
                recentPayments = recents,
            )
        } catch (cancel: CancellationException) {
            throw cancel
        } catch (failure: Exception) {
            error = when (failure) {
                is ApiException -> failure.message
                is IOException -> "Could not reach SchoolDB."
                else -> "Unable to load detailed fee insights."
            }
        } finally {
            loading = false
        }
    }

    val activeYearLabel = payload?.academicYearName ?: dashboard?.academicYear
    val efficiency = (payload?.efficiency ?: dashboard?.collections?.efficiency ?: 0.0)
        .takeIf { it.isFinite() }?.coerceIn(0.0, 100.0) ?: 0.0
    val outstanding = payload?.outstanding ?: dashboard?.collections?.outstanding
    val thisMonth = payload?.thisMonth ?: dashboard?.collections?.thisMonth
    val thisMonthCount = payload?.thisMonthCount ?: dashboard?.collections?.paymentCount ?: 0
    val today = payload?.today ?: dashboard?.collections?.today
    val todayCount = payload?.todayCount ?: 0

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        // Header row with compact Academic Year selector
        item {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(Modifier.weight(1f)) {
                    Text(
                        "Fee overview",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        activeYearLabel?.let { "Collections & balances · $it" } ?: "Collections & balances",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                if ((payload?.academicYears?.size ?: 0) > 1) {
                    FeeYearDropdownPill(
                        label = activeYearLabel ?: "Year",
                        options = payload?.academicYears ?: emptyList(),
                        selectedId = payload?.academicYearId,
                        onSelect = { yearId ->
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            selectedYearId = yearId
                            selectedTermKey = "ALL"
                        },
                    )
                }
            }
        }

        if (loading && payload == null) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    AdminMetricSkeletonRow()
                    AdminListSkeletonCard(rows = 3)
                }
            }
        }

        // 1. Hero Collection Position Card
        if (outstanding != null && thisMonth != null && today != null) {
            item {
                val primary = MaterialTheme.colorScheme.primary
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(18.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                    shadowElevation = 1.dp,
                ) {
                    Column(
                        Modifier
                            .fillMaxWidth()
                            .background(
                                Brush.linearGradient(
                                    listOf(
                                        primary.copy(alpha = if (isLight) 0.06f else 0.14f),
                                        MaterialTheme.colorScheme.surface,
                                    ),
                                ),
                            )
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Row(
                            Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                if (payload != null) "Total collected" else "Outstanding balance",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = lerp(MaterialTheme.colorScheme.surface, primary, if (isLight) 0.11f else 0.22f),
                                border = BorderStroke(1.dp, lerp(MaterialTheme.colorScheme.surface, primary, 0.24f)),
                            ) {
                                Text(
                                    "${formatPercent(efficiency)} collected",
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                                    style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                                    fontWeight = FontWeight.Bold,
                                    color = primary,
                                )
                            }
                        }

                        if (payload != null) {
                            Row(
                                Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.Bottom,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Text(
                                    formatFeeWhole(payload!!.totalPaid),
                                    style = MaterialTheme.typography.headlineSmall.copy(
                                        fontFeatureSettings = "tnum",
                                        letterSpacing = (-0.5).sp,
                                    ),
                                    fontWeight = FontWeight.ExtraBold,
                                )
                                Text(
                                    "of ${formatFeeCompact(payload!!.totalPayable)}",
                                    modifier = Modifier.padding(bottom = 3.dp),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        } else {
                            Text(
                                formatFeeWhole(outstanding),
                                style = MaterialTheme.typography.headlineSmall.copy(fontFeatureSettings = "tnum"),
                                fontWeight = FontWeight.ExtraBold,
                            )
                        }

                        // Progress bar
                        Box(
                            Modifier
                                .fillMaxWidth()
                                .height(7.dp)
                                .clip(RoundedCornerShape(50))
                                .background(MaterialTheme.colorScheme.surfaceVariant),
                        ) {
                            Box(
                                Modifier
                                    .fillMaxWidth((efficiency / 100.0).toFloat().coerceIn(0f, 1f))
                                    .fillMaxHeight()
                                    .clip(RoundedCornerShape(50))
                                    .background(MaterialTheme.colorScheme.primary),
                            )
                        }

                        HorizontalDivider(
                            thickness = 0.75.dp,
                            color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.65f),
                        )
                        // Outstanding & Pending strip inside hero
                        Row(
                            Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Column {
                                Text(
                                    "Outstanding balance",
                                    fontSize = 11.sp,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                                Text(
                                    formatFeeWhole(outstanding),
                                    style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = "tnum"),
                                    fontWeight = FontWeight.Bold,
                                    color = if (isLight) Color(0xFFD97706) else Color(0xFFFBBF24),
                                )
                            }
                            if (payload != null) {
                                val unpaidInstallments = payload!!.pendingCount + payload!!.partialCount
                                Column(horizontalAlignment = Alignment.End) {
                                    Text(
                                        "Unpaid installments",
                                        fontSize = 11.sp,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                    Text(
                                        "$unpaidInstallments active",
                                        style = MaterialTheme.typography.titleSmall.copy(fontFeatureSettings = "tnum"),
                                        fontWeight = FontWeight.SemiBold,
                                    )
                                }
                            }
                        }
                    }
                }
            }

            // 2. This Month (with MoM delta) + Today side-by-side
            item {
                val prevMonth = payload?.previousMonth ?: 0.0
                val momDelta = if (payload != null && prevMonth > 0.0) {
                    ((thisMonth - prevMonth) / prevMonth) * 100.0
                } else null
                val monthDesc = buildString {
                    append("$thisMonthCount receipts")
                    if (momDelta != null && momDelta.isFinite()) {
                        append(" · ${if (momDelta >= 0) "+" else ""}${momDelta.roundToLong()}%")
                    }
                }

                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    AdminMetric(
                        label = "This month",
                        value = formatFeeWhole(thisMonth),
                        description = monthDesc,
                        icon = Lucide.BadgeIndianRupee,
                        accent = androidx.compose.material3.MaterialTheme.colorScheme.primary,
                        modifier = Modifier.weight(1f),
                    )
                    AdminMetric(
                        label = "Today",
                        value = formatFeeWhole(today),
                        description = if (todayCount > 0) "$todayCount received today" else "Received today",
                        icon = Lucide.WalletCards,
                        accent = Color(0xFF059669),
                        modifier = Modifier.weight(1f),
                    )
                }
            }
        }

        // 3. Student Fee Health Semi-Gauge (with Term dropdown)
        payload?.studentHealth?.let { health ->
            item {
                val activeBucket = if (selectedTermKey == "ALL") {
                    health.all
                } else {
                    health.terms.firstOrNull { it.key == selectedTermKey } ?: health.all
                }
                val termParam = activeBucket.key.takeIf { it != "ALL" }
                StudentFeeHealthSemiGaugeCard(
                    health = health,
                    activeBucket = activeBucket,
                    isLight = isLight,
                    onSelectTerm = { key ->
                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        selectedTermKey = key
                    },
                    onOpenOutstanding = {
                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        val yr = payload?.academicYearId ?: selectedYearId
                        if (onOutstandingTerm != null) {
                            onOutstandingTerm(yr, termParam)
                        } else {
                            onOutstanding(yr)
                        }
                    },
                    onOpenPayments = {
                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        onPayments(payload?.academicYearId ?: selectedYearId)
                    },
                )
            }
        }

        // 4. Overdue Ageing Strip
        payload?.let { fees ->
            if (fees.totalOverdueCount > 0) {
                item {
                    Surface(
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            onOutstanding(payload?.academicYearId ?: selectedYearId)
                        },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        color = MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                    ) {
                        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Row(
                                Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    val alertColor = if (isLight) Color(0xFFDC2626) else Color(0xFFF87171)
                                    Icon(Lucide.CircleAlert, null, Modifier.size(15.dp), tint = alertColor)
                                    Text("Overdue ageing", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                }
                                Text(
                                    "${fees.totalOverdueCount} overdue · ${formatFeeCompact(fees.totalOverdueAmount)}",
                                    style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                                    fontWeight = FontWeight.SemiBold,
                                    color = if (isLight) Color(0xFFDC2626) else Color(0xFFF87171),
                                )
                            }
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                AgeingBucketTile("0–30d", fees.ageingCurrent, Color(0xFFD97706), Modifier.weight(1f))
                                AgeingBucketTile("31–60d", fees.ageing31To60, Color(0xFFEA580C), Modifier.weight(1f))
                                AgeingBucketTile("61–90d", fees.ageing61To90, Color(0xFFE11D48), Modifier.weight(1f))
                                AgeingBucketTile("90+d", fees.ageingOver90, Color(0xFF991B1B), Modifier.weight(1f))
                            }
                        }
                    }
                }
            }

            // 4. Payment Modes Split (This Month)
            if (fees.paymentModes.isNotEmpty()) {
                item {
                    AdminCard(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Row(
                                Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text("Payment modes", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                Text("This month", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }

                            // Stacked bar
                            val totalModeSum = fees.paymentModes.sumOf { it.amount }.coerceAtLeast(1.0)
                            Row(
                                Modifier
                                    .fillMaxWidth()
                                    .height(8.dp)
                                    .clip(RoundedCornerShape(50)),
                                horizontalArrangement = Arrangement.spacedBy(2.dp),
                            ) {
                                fees.paymentModes.forEach { item ->
                                    val w = (item.amount / totalModeSum).toFloat().coerceAtLeast(0.04f)
                                    Box(
                                        Modifier
                                            .weight(w)
                                            .fillMaxHeight()
                                            .background(paymentModeAccent(item.mode, isLight)),
                                    )
                                }
                            }

                            Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
                                fees.paymentModes.forEach { item ->
                                    val color = paymentModeAccent(item.mode, isLight)
                                    Row(
                                        Modifier.fillMaxWidth(),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    ) {
                                        Box(Modifier.size(8.dp).clip(CircleShape).background(color))
                                        Text(
                                            item.label,
                                            modifier = Modifier.weight(1f),
                                            style = MaterialTheme.typography.bodySmall,
                                            fontWeight = FontWeight.Medium,
                                        )
                                        Text(
                                            "${item.count} · ${formatPercent(item.share)}",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                        Text(
                                            formatFeeWhole(item.amount),
                                            style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
                                            fontWeight = FontWeight.Bold,
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // 5. Action Rows with live badges
        item { AdminHeading("Review records", modifier = Modifier.padding(top = 2.dp)) }
        item {
            AdminCard(Modifier.fillMaxWidth()) {
                FeeActionRowWithPill(
                    icon = Lucide.BadgeIndianRupee,
                    title = "Payment history",
                    description = "Search receipts and filter by date or year",
                    pillText = if (thisMonthCount > 0) "$thisMonthCount this mo" else null,
                    accent = androidx.compose.material3.MaterialTheme.colorScheme.primary,
                    onClick = { onPayments(payload?.academicYearId ?: selectedYearId) },
                )
                AdminInsetDivider()
                FeeActionRowWithPill(
                    icon = Lucide.ReceiptIndianRupee,
                    title = "Outstanding fees",
                    description = "Find unpaid installments and overdue balances",
                    pillText = payload?.totalOverdueCount?.takeIf { it > 0 }?.let { "$it overdue" },
                    accent = Color(0xFFD97706),
                    onClick = { onOutstanding(payload?.academicYearId ?: selectedYearId) },
                )
            }
        }

        // 6. Recent Receipts Feed
        payload?.recentPayments?.takeIf { it.isNotEmpty() }?.let { receipts ->
            item {
                Row(
                    Modifier.fillMaxWidth().padding(top = 2.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("Recent receipts", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    TextButton(
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            onPayments(payload?.academicYearId ?: selectedYearId)
                        },
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp),
                    ) {
                        Text("See all", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold)
                        Spacer(Modifier.width(4.dp))
                        Icon(Lucide.ArrowRight, null, Modifier.size(14.dp))
                    }
                }
            }
            item {
                AdminCard(Modifier.fillMaxWidth()) {
                    receipts.forEachIndexed { index, receipt ->
                        if (index > 0) {
                            AdminInsetDivider(startIndent = 60.dp, endIndent = 14.dp)
                        }
                        val modeColor = paymentModeAccent(receipt.paymentMode)
                        val classLabel = listOf(receipt.className, receipt.sectionName)
                            .filter { it.isNotBlank() }
                            .joinToString(" · ")
                        Row(
                            Modifier
                                .fillMaxWidth()
                                .clickable {
                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    onPayments(payload?.academicYearId ?: selectedYearId)
                                }
                                .padding(horizontal = 14.dp, vertical = 11.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            com.schooldb.mobile.ui.PremiumIconBadge(
                                icon = Lucide.WalletCards,
                                accent = modeColor,
                                size = 36.dp,
                                iconSize = 16.dp,
                                cornerRadius = 10.dp,
                            )
                            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text(
                                    receipt.studentName,
                                    style = MaterialTheme.typography.bodyMedium,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Text(
                                    listOfNotNull(
                                        classLabel.takeIf { it.isNotBlank() },
                                        receipt.paymentModeLabel,
                                        receipt.receiptNo.takeIf { it.isNotBlank() },
                                    ).joinToString(" · "),
                                    fontSize = 11.sp,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            Column(horizontalAlignment = Alignment.End) {
                                Text(
                                    formatFeeExact(receipt.amount),
                                    style = MaterialTheme.typography.bodyMedium.copy(fontFeatureSettings = "tnum"),
                                    fontWeight = FontWeight.Bold,
                                    color = Color(0xFF059669),
                                )
                                Text(
                                    formatReceiptDate(receipt.paymentDate),
                                    fontSize = 10.sp,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }
                    }
                }
            }
        }

        if (error != null && payload == null && dashboard?.collections == null) {
            item {
                AdminCard(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(error ?: "Unable to load fee data.", color = MaterialTheme.colorScheme.error)
                        TextButton(onClick = { refreshKey++ }) { Text("Try again") }
                    }
                }
            }
        }

        item { Spacer(Modifier.height(10.dp)) }
    }
}

@Composable
private fun FeeYearDropdownPill(
    label: String,
    options: List<FeeYearOption>,
    selectedId: String?,
    onSelect: (String) -> Unit,
) {
    var expanded by remember { mutableStateOf(false) }
    Box {
        Surface(
            onClick = { expanded = true },
            shape = RoundedCornerShape(10.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        ) {
            Row(
                Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Text(label, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold)
                Icon(Lucide.ChevronDown, contentDescription = "Switch academic year", modifier = Modifier.size(14.dp))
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

@Composable
private fun AgeingBucketTile(
    label: String,
    bucket: FeeAgeingBucket,
    accent: Color,
    modifier: Modifier = Modifier,
) {
    val colors = MaterialTheme.colorScheme
    val isLight = colors.surface.luminance() > 0.5f
    val hasAmount = bucket.amount > 0.0 || bucket.count > 0
    val displayAccent = if (!isLight && accent.luminance() < 0.35f) lerp(accent, Color.White, 0.42f) else accent
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(10.dp),
        color = if (hasAmount) lerp(colors.surface, displayAccent, if (isLight) 0.09f else 0.18f) else colors.surfaceVariant.copy(alpha = 0.45f),
        border = BorderStroke(1.dp, if (hasAmount) lerp(colors.surface, displayAccent, 0.28f) else colors.outlineVariant.copy(alpha = 0.5f)),
    ) {
        Column(
            Modifier.padding(horizontal = 6.dp, vertical = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            Text(
                label,
                fontSize = 10.sp,
                fontWeight = FontWeight.SemiBold,
                color = if (hasAmount) displayAccent else colors.onSurfaceVariant,
            )
            Text(
                if (hasAmount) formatFeeCompact(bucket.amount) else "₹0",
                fontSize = 12.sp,
                fontWeight = FontWeight.ExtraBold,
                color = if (hasAmount) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
            )
            Text(
                "${bucket.count}",
                fontSize = 10.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

@Composable
private fun FeeActionRowWithPill(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    title: String,
    description: String,
    pillText: String?,
    accent: Color,
    onClick: () -> Unit,
) {
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f
    Row(
        Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        com.schooldb.mobile.ui.PremiumIconBadge(
            icon = icon,
            accent = accent,
            size = 40.dp,
            iconSize = 19.dp,
            cornerRadius = 11.dp,
        )
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
                if (!pillText.isNullOrBlank()) {
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = accent.copy(alpha = if (isLight) 0.12f else 0.22f),
                    ) {
                        Text(
                            pillText,
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = accent,
                        )
                    }
                }
            }
            Text(
                description,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Icon(Lucide.ArrowRight, contentDescription = null, modifier = Modifier.size(16.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun StudentFeeHealthSemiGaugeCard(
    health: FeeStudentHealthSummary,
    activeBucket: FeeStudentHealthBucket,
    isLight: Boolean,
    onSelectTerm: (String) -> Unit,
    onOpenOutstanding: () -> Unit,
    onOpenPayments: () -> Unit,
) {
    val paidColor = if (isLight) androidx.compose.material3.MaterialTheme.colorScheme.tertiary else Color(0xFF2DD4BF)
    val partialColor = if (isLight) Color(0xFFF59E0B) else Color(0xFFFBBF24)
    val pendingColor = if (isLight) Color(0xFFE11D48) else Color(0xFFFB7185)
    val waivedColor = if (isLight) Color(0xFF1D4ED8) else Color(0xFF93C5FD)

    val segments = listOf(
        Triple("Paid", activeBucket.paidCount, paidColor),
        Triple("Partial", activeBucket.partialCount, partialColor),
        Triple("Pending", activeBucket.pendingCount, pendingColor),
        Triple("Waived", activeBucket.waivedCount, waivedColor),
    )
    val totalStudents = activeBucket.totalStudents.coerceAtLeast(0)
    val nonZeroSegments = segments.filter { it.second > 0 }
    val trackColor = MaterialTheme.colorScheme.surfaceVariant
    val gapDeg = if (nonZeroSegments.size > 1) 2.5f else 0f

    var menuOpen by remember { mutableStateOf(false) }

    AdminCard(Modifier.fillMaxWidth()) {
        Column(
            Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(Modifier.weight(1f)) {
                    Text(
                        "FEE HEALTH",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.sp,
                        color = MaterialTheme.colorScheme.primary,
                    )
                    Text(
                        "Students by fee status",
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                    )
                }

                if (health.terms.isNotEmpty()) {
                    Box {
                        Surface(
                            onClick = { menuOpen = true },
                            shape = RoundedCornerShape(10.dp),
                            color = MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                        ) {
                            Row(
                                Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp),
                            ) {
                                Text(
                                    activeBucket.label,
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Icon(
                                    Lucide.ChevronDown,
                                    contentDescription = "Filter by term",
                                    modifier = Modifier.size(13.dp),
                                )
                            }
                        }
                        DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
                            DropdownMenuItem(
                                text = {
                                    Text(
                                        "All terms",
                                        fontWeight = if (activeBucket.key == "ALL") FontWeight.Bold else FontWeight.Normal,
                                        color = if (activeBucket.key == "ALL") MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
                                    )
                                },
                                onClick = {
                                    menuOpen = false
                                    onSelectTerm("ALL")
                                },
                            )
                            health.terms.forEach { term ->
                                DropdownMenuItem(
                                    text = {
                                        Text(
                                            term.label,
                                            fontWeight = if (activeBucket.key == term.key) FontWeight.Bold else FontWeight.Normal,
                                            color = if (activeBucket.key == term.key) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
                                        )
                                    },
                                    onClick = {
                                        menuOpen = false
                                        onSelectTerm(term.key)
                                    },
                                )
                            }
                        }
                    }
                }
            }

            // Semi-gauge visual
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(126.dp),
                contentAlignment = Alignment.BottomCenter,
            ) {
                Canvas(
                    modifier = Modifier
                        .size(width = 230.dp, height = 118.dp)
                        .align(Alignment.TopCenter),
                ) {
                    val strokePx = 18.dp.toPx()
                    val diameter = size.width - strokePx
                    val topLeft = Offset(strokePx / 2f, strokePx / 2f)
                    val arcSize = Size(diameter, diameter)
                    drawArc(
                        color = trackColor,
                        startAngle = 180f,
                        sweepAngle = 180f,
                        useCenter = false,
                        topLeft = topLeft,
                        size = arcSize,
                        style = Stroke(width = strokePx, cap = StrokeCap.Butt),
                    )
                    if (totalStudents > 0) {
                        var startAngle = 180f
                        nonZeroSegments.forEach { (_, count, color) ->
                            val rawSweep = (count.toFloat() / totalStudents.toFloat()) * 180f
                            val drawSweep = (rawSweep - gapDeg).coerceAtLeast(1f)
                            drawArc(
                                color = color,
                                startAngle = startAngle + gapDeg / 2f,
                                sweepAngle = drawSweep,
                                useCenter = false,
                                topLeft = topLeft,
                                size = arcSize,
                                style = Stroke(width = strokePx, cap = StrokeCap.Butt),
                            )
                            startAngle += rawSweep
                        }
                    }
                }
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier.padding(bottom = 6.dp),
                ) {
                    Text(
                        "${activeBucket.collectionEfficiency.roundToLong()}%",
                        fontSize = 30.sp,
                        fontWeight = FontWeight.Black,
                        letterSpacing = (-1).sp,
                        color = MaterialTheme.colorScheme.onSurface,
                    )
                    Text(
                        "collected · $totalStudents students",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }

            // 2x2 tinted status tiles
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                segments.chunked(2).forEach { pair ->
                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        pair.forEach { (label, count, color) ->
                            val share = if (totalStudents > 0) {
                                ((count.toDouble() / totalStudents.toDouble()) * 100.0).roundToLong()
                            } else 0L
                            val clickAction = when (label) {
                                "Paid" -> onOpenPayments
                                "Partial", "Pending" -> onOpenOutstanding
                                else -> null
                            }
                            Surface(
                                modifier = Modifier
                                    .weight(1f)
                                    .then(
                                        if (clickAction != null) Modifier.clickable(onClick = clickAction) else Modifier,
                                    ),
                                shape = RoundedCornerShape(12.dp),
                                color = color.copy(alpha = if (isLight) 0.08f else 0.16f),
                                border = BorderStroke(1.dp, color.copy(alpha = 0.28f)),
                            ) {
                                Row(
                                    Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    ) {
                                        Box(
                                            Modifier
                                                .size(9.dp)
                                                .clip(CircleShape)
                                                .background(color),
                                        )
                                        Column {
                                            Text(
                                                label,
                                                fontSize = 12.sp,
                                                fontWeight = FontWeight.SemiBold,
                                                color = MaterialTheme.colorScheme.onSurface,
                                            )
                                            Text(
                                                "$share% share",
                                                fontSize = 10.sp,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            )
                                        }
                                    }
                                    Text(
                                        "$count",
                                        style = MaterialTheme.typography.titleSmall.copy(fontFeatureSettings = "tnum"),
                                        fontWeight = FontWeight.ExtraBold,
                                        color = MaterialTheme.colorScheme.onSurface,
                                    )
                                }
                            }
                        }
                    }
                }
            }

            // Selected term collection bar
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                HorizontalDivider(
                    thickness = 0.75.dp,
                    color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.65f),
                )
                Row(
                    Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        if (activeBucket.key == "ALL") "Academic year progress" else "${activeBucket.label} progress",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Text(
                        "${formatFeeWhole(activeBucket.totalPaid)} / ${formatFeeWhole(activeBucket.totalPayable)}",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface,
                    )
                }
                val progress = (activeBucket.collectionEfficiency / 100.0).toFloat().coerceIn(0f, 1f)
                Box(
                    Modifier
                        .fillMaxWidth()
                        .height(7.dp)
                        .clip(RoundedCornerShape(50))
                        .background(trackColor),
                ) {
                    Box(
                        Modifier
                            .fillMaxWidth(progress)
                            .fillMaxHeight()
                            .clip(RoundedCornerShape(50))
                            .background(Brush.horizontalGradient(listOf(paidColor, androidx.compose.material3.MaterialTheme.colorScheme.primary))),
                    )
                }
            }
        }
    }
}

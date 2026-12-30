package com.schooldb.mobile.admin

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.composables.icons.lucide.ArrowRight
import com.composables.icons.lucide.BookOpenCheck
import com.composables.icons.lucide.Bus
import com.composables.icons.lucide.ChevronDown
import com.composables.icons.lucide.ChevronUp
import com.composables.icons.lucide.CircleAlert
import com.composables.icons.lucide.Library
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.Sparkles
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.roundToLong

private fun formatReportCompactMoney(value: Double): String = when {
    value >= 10_000_000.0 -> String.format(Locale.US, "₹%.2fCr", value / 10_000_000.0)
    value >= 100_000.0 -> String.format(Locale.US, "₹%.1fL", value / 100_000.0)
    value >= 1_000.0 -> String.format(Locale.US, "₹%.1fK", value / 1_000.0)
    else -> "₹${value.roundToLong()}"
}

private fun formatShortDayMonth(iso: String): String = runCatching {
    LocalDate.parse(iso.take(10)).format(DateTimeFormatter.ofPattern("dd MMM"))
}.getOrDefault(iso.takeLast(5))

private fun formatReportNum(value: Double): String =
    if (value % 1.0 == 0.0) value.toInt().toString() else String.format(Locale.US, "%.1f", value)

@Composable
internal fun AdminReportsTab(
    state: AdminUiState,
    modifier: Modifier,
    onSelectYear: (String) -> Unit,
    onOpenAttendance: (() -> Unit)?,
    onOpenFees: (() -> Unit)?,
    onOpenExams: (() -> Unit)?,
    onRetry: () -> Unit,
) {
    val schoolPrimary = MaterialTheme.colorScheme.primary
    val report = state.report
    val haptic = LocalHapticFeedback.current
    val isLight = MaterialTheme.colorScheme.surface.luminance() > 0.5f

    var reportSection by rememberSaveable { mutableStateOf("Overview") }
    var decisionExpanded by rememberSaveable { mutableStateOf(false) }
    var yoyExpanded by rememberSaveable { mutableStateOf(false) }

    if (report == null) {
        if (state.reportLoading || state.reportError == null) {
            AdminReportSkeleton(modifier)
        } else {
            Box(modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(state.reportError, color = MaterialTheme.colorScheme.error)
                    Button(onClick = onRetry, shape = RoundedCornerShape(12.dp)) { Text("Try again") }
                }
            }
        }
        return
    }

    if (!report.available) {
        Box(modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Column(
                Modifier.padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text("No active academic year", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                Text("Select a recorded academic year to view reports.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                report.academicYears.forEach { year ->
                    OutlinedButton(onClick = { onSelectYear(year.id) }, enabled = !state.reportLoading) {
                        Text(year.name)
                    }
                }
                Button(onClick = onRetry, shape = RoundedCornerShape(12.dp)) { Text("Refresh report") }
            }
        }
        return
    }

    val feeCollectionPct = if (report.feesPayable > 0.0) {
        ((report.feesCollected / report.feesPayable) * 100.0).coerceIn(0.0, 100.0)
    } else 0.0

    val attendanceAccent = when {
        report.attendancePercentage >= 90.0 -> if (isLight) Color(0xFF059669) else Color(0xFF34D399)
        report.attendancePercentage >= 75.0 -> if (isLight) Color(0xFFB45309) else Color(0xFFFBBF24)
        else -> if (isLight) Color(0xFFDC2626) else Color(0xFFF87171)
    }
    val passAccent = if (report.passRate >= 85.0) {
        if (isLight) Color(0xFF059669) else Color(0xFF34D399)
    } else {
        if (isLight) Color(0xFFD97706) else Color(0xFFFBBF24)
    }

    // Partition decisionMetrics so domain tabs (Fees, Academics, Operations) can also surface relevant insights
    val financeSignals = remember(report.decisionMetrics) {
        report.decisionMetrics.filter { it.label.contains("fee", true) }
    }
    val academicSignals = remember(report.decisionMetrics) {
        report.decisionMetrics.filter {
            it.label.contains("plan", true) || it.label.contains("improving", true) ||
                it.label.contains("declining", true) || it.label.contains("learning", true)
        }
    }
    val opsSignals = remember(report.decisionMetrics) {
        report.decisionMetrics.filter {
            it.label.contains("application", true) || it.label.contains("teacher", true) ||
                it.label.contains("slot", true) || it.label.contains("intervention", true) ||
                it.label.contains("due today", true) || it.label.contains("due next 7", true) && !it.label.contains("fee", true)
        }
    }

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        // 1. Compact Header + Inline Academic Year Switcher (replaces 2 bulky cards)
        item {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(Modifier.weight(1f)) {
                    Text(
                        "School analytics",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        "${formatShortDayMonth(report.from)} – ${formatShortDayMonth(report.to)} · All classes",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                if (report.academicYears.isNotEmpty()) {
                    ReportYearDropdownPill(
                        label = report.academicYear.ifBlank { "Year" },
                        options = report.academicYears,
                        selectedId = report.academicYearId,
                        enabled = !state.reportLoading,
                        onSelect = { yearId ->
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            onSelectYear(yearId)
                        },
                    )
                }
            }
        }

        if (state.reportLoading) {
            item { LinearProgressIndicator(Modifier.fillMaxWidth().clip(RoundedCornerShape(4.dp))) }
        }

        // Compact single-row section tabs so all 5 stay visible on standard phones without orphan wrapping.
        item {
            Row(
                Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                listOf("Overview", "Attendance", "Fees", "Academics", "Operations").forEach { label ->
                    val selected = reportSection == label
                    Surface(
                        onClick = {
                            if (!selected) {
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                reportSection = label
                            }
                        },
                        shape = androidx.compose.foundation.shape.CircleShape,
                        color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surface,
                        contentColor = if (selected) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurfaceVariant,
                        border = if (selected) null else BorderStroke(0.75.dp, MaterialTheme.colorScheme.outlineVariant),
                        modifier = Modifier.heightIn(min = 38.dp),
                    ) {
                        Box(
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                label,
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = if (selected) FontWeight.Bold else FontWeight.SemiBold,
                                maxLines = 1,
                                softWrap = false,
                            )
                        }
                    }
                }
            }
        }

        if (state.reportFromOfflineCopy || state.reportError != null) {
            item {
                ReportCard("Last saved report", state.reportError ?: "Offline snapshot shown. Refresh for latest.") {
                    TextButton(onClick = onRetry, enabled = !state.reportLoading) { Text("Refresh report") }
                }
            }
        }

        // ==================== OVERVIEW TAB ====================
        if (reportSection == "Overview") {
            item {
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
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(24.dp),
                    color = Color.Transparent,
                    shadowElevation = if (isLight) 4.dp else 0.dp,
                ) {
                    Column(
                        Modifier.fillMaxWidth().background(heroGradient).padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Text("Performance pulse", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Medium, color = heroSubtle)
                            Surface(shape = androidx.compose.foundation.shape.CircleShape, color = heroFg.copy(alpha = 0.16f)) {
                                Text(
                                    report.academicYear.ifBlank { "Current year" },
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
                                .padding(horizontal = 12.dp, vertical = 12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text("Attendance", style = MaterialTheme.typography.labelSmall, color = heroSubtle)
                                Text(formatPercent(report.attendancePercentage), style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = "tnum"), fontWeight = FontWeight.ExtraBold, color = heroFg)
                            }
                            Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text("Collected", style = MaterialTheme.typography.labelSmall, color = heroSubtle)
                                Text(formatPercent(feeCollectionPct), style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = "tnum"), fontWeight = FontWeight.ExtraBold, color = heroFg)
                            }
                            Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text("Pass rate", style = MaterialTheme.typography.labelSmall, color = heroSubtle)
                                Text(formatPercent(report.passRate), style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = "tnum"), fontWeight = FontWeight.ExtraBold, color = heroFg)
                            }
                        }
                    }
                }
            }
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        ReportKpiTile(
                            label = "Students",
                            value = report.students.toString(),
                            subtitle = "${report.classes.size} classes tracked",
                            accent = androidx.compose.material3.MaterialTheme.colorScheme.primary,
                            modifier = Modifier.weight(1f),
                        )
                        ReportKpiTile(
                            label = "Attendance",
                            value = formatPercent(report.attendancePercentage),
                            subtitle = "${report.lowAttendanceCount} below threshold",
                            accent = attendanceAccent,
                            modifier = Modifier.weight(1f),
                        )
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        ReportKpiTile(
                            label = "Collected",
                            value = formatMoney(report.feesCollected),
                            subtitle = "${formatPercent(feeCollectionPct)} of payable",
                            accent = Color(0xFF059669),
                            modifier = Modifier.weight(1f),
                        )
                        ReportKpiTile(
                            label = "Outstanding",
                            value = formatMoney(report.feesOutstanding),
                            subtitle = "${report.feePayments} receipts",
                            accent = Color(0xFFD97706),
                            modifier = Modifier.weight(1f),
                        )
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        ReportKpiTile(
                            label = "Exam average",
                            value = formatPercent(report.examAverage),
                            subtitle = "${report.subjects.size} subjects",
                            accent = androidx.compose.material3.MaterialTheme.colorScheme.tertiary,
                            modifier = Modifier.weight(1f),
                        )
                        ReportKpiTile(
                            label = "Pass rate",
                            value = formatPercent(report.passRate),
                            subtitle = "${report.homework} homework",
                            accent = passAccent,
                            modifier = Modifier.weight(1f),
                        )
                    }
                }
            }

            // School Health Snapshot (3 progress bars at a glance)
            item {
                ReportCard("School health snapshot", "Key performance benchmarks for ${report.academicYear}") {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        HealthProgressRow("Attendance rate", report.attendancePercentage, attendanceAccent)
                        HealthProgressRow("Fee collection", feeCollectionPct, androidx.compose.material3.MaterialTheme.colorScheme.primary)
                        HealthProgressRow("Exam pass rate", report.passRate, passAccent)
                    }
                }
            }

            // Principal Decision Brief (shows top 4 immediately + expand for all)
            if (report.decisionMetrics.isNotEmpty()) {
                item {
                    val visibleMetrics = if (decisionExpanded || report.decisionMetrics.size <= 4) {
                        report.decisionMetrics
                    } else {
                        report.decisionMetrics.take(4)
                    }
                    ReportCard(
                        title = "Principal decision brief",
                        subtitle = "Evidence as of ${report.decisionDate ?: report.to} (IST)",
                        badgeIcon = Lucide.Sparkles,
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                            visibleMetrics.forEachIndexed { index, metric ->
                                if (index > 0) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f))
                                DecisionMetricRow(metric)
                            }
                            if (report.decisionMetrics.size > 4) {
                                OutlinedButton(
                                    onClick = {
                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                        decisionExpanded = !decisionExpanded
                                    },
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = RoundedCornerShape(12.dp),
                                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                                ) {
                                    Text(
                                        if (decisionExpanded) "Show fewer metrics" else "Show all ${report.decisionMetrics.size} metrics",
                                        fontWeight = FontWeight.SemiBold,
                                    )
                                    Spacer(Modifier.width(6.dp))
                                    Icon(
                                        if (decisionExpanded) Lucide.ChevronUp else Lucide.ChevronDown,
                                        contentDescription = null,
                                        modifier = Modifier.size(16.dp),
                                    )
                                }
                            }
                        }
                    }
                }
            }

            // Year-on-Year Intelligence
            if (report.multiYearMetrics.isNotEmpty()) {
                item {
                    val visibleYoy = if (yoyExpanded || report.multiYearMetrics.size <= 5) {
                        report.multiYearMetrics
                    } else {
                        report.multiYearMetrics.take(5)
                    }
                    ReportCard("Year-on-year intelligence", "Equal academic-year reporting periods") {
                        if (report.multiYearTitle.isNotBlank()) {
                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = MaterialTheme.colorScheme.primary.copy(alpha = if (isLight) 0.10f else 0.22f),
                            ) {
                                Text(
                                    report.multiYearTitle,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.primary,
                                )
                            }
                        }
                        Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                            visibleYoy.forEachIndexed { index, metric ->
                                if (index > 0) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f))
                                DecisionMetricRow(metric)
                            }
                            if (report.multiYearMetrics.size > 5) {
                                OutlinedButton(
                                    onClick = {
                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                        yoyExpanded = !yoyExpanded
                                    },
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = RoundedCornerShape(12.dp),
                                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                                ) {
                                    Text(
                                        if (yoyExpanded) "Show fewer comparisons" else "Show all ${report.multiYearMetrics.size} comparisons",
                                        fontWeight = FontWeight.SemiBold,
                                    )
                                    Spacer(Modifier.width(6.dp))
                                    Icon(
                                        if (yoyExpanded) Lucide.ChevronUp else Lucide.ChevronDown,
                                        contentDescription = null,
                                        modifier = Modifier.size(16.dp),
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // ==================== ATTENDANCE TAB ====================
        if (reportSection == "Attendance") {
            item {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(18.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                ) {
                    Column(
                        Modifier
                            .fillMaxWidth()
                            .background(
                                Brush.linearGradient(
                                    listOf(attendanceAccent.copy(alpha = if (isLight) 0.08f else 0.18f), MaterialTheme.colorScheme.surface),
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
                            Text("Overall attendance", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = attendanceAccent.copy(alpha = if (isLight) 0.12f else 0.24f),
                            ) {
                                Text(
                                    if (report.attendancePercentage >= 90.0) "On target" else "Below 90% target",
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = attendanceAccent,
                                )
                            }
                        }
                        Text(
                            formatPercent(report.attendancePercentage),
                            style = MaterialTheme.typography.headlineMedium.copy(fontFeatureSettings = "tnum"),
                            fontWeight = FontWeight.ExtraBold,
                            color = attendanceAccent,
                        )
                        ReportProgressBar(report.attendancePercentage / 100.0, listOf(attendanceAccent, attendanceAccent.copy(alpha = 0.7f)))
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            MiniStatPill("Sessions", report.attendanceSessions.toString(), MaterialTheme.colorScheme.onSurface, Modifier.weight(1f))
                            MiniStatPill("Records", report.attendanceRecords.toString(), MaterialTheme.colorScheme.onSurface, Modifier.weight(1f))
                            MiniStatPill(
                                "Low att.",
                                report.lowAttendanceCount.toString(),
                                if (report.lowAttendanceCount > 0) Color(0xFFDC2626) else Color(0xFF059669),
                                Modifier.weight(1f),
                            )
                        }
                        if (onOpenAttendance != null) {
                            FilledTonalButton(
                                onClick = onOpenAttendance,
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(12.dp),
                            ) {
                                Text("Open attendance register", fontWeight = FontWeight.SemiBold)
                                Spacer(Modifier.width(6.dp))
                                Icon(Lucide.ArrowRight, null, Modifier.size(15.dp))
                            }
                        }
                    }
                }
            }

            item {
                ReportCard("7-day absence trend", "Daily absentees across reporting days") {
                    UpgradedAbsenceChart(report.dailyAbsences.takeLast(7))
                }
            }

            item {
                val totalEnrolled = report.students.coerceAtLeast(1)
                ReportCard("Student distribution", "${report.students} active students across top classes") {
                    UpgradedHorizontalBars(
                        rows = report.classes.map {
                            val share = ((it.value.toDouble() / totalEnrolled) * 100.0).roundToLong()
                            Triple(it.name, it.value.toDouble(), "${it.value} ($share%)")
                        },
                        colorFor = { schoolPrimary },
                    )
                }
            }
        }

        // ==================== FEES TAB ====================
        if (reportSection == "Fees") {
            item {
                val primary = MaterialTheme.colorScheme.primary
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(18.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                ) {
                    Column(
                        Modifier
                            .fillMaxWidth()
                            .background(
                                Brush.linearGradient(
                                    listOf(primary.copy(alpha = if (isLight) 0.06f else 0.16f), MaterialTheme.colorScheme.surface),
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
                            Text("Total collected", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = primary.copy(alpha = if (isLight) 0.12f else 0.24f),
                            ) {
                                Text(
                                    "${formatPercent(feeCollectionPct)} collected",
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = primary,
                                )
                            }
                        }
                        Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(
                                formatMoney(report.feesCollected),
                                style = MaterialTheme.typography.headlineSmall.copy(fontFeatureSettings = "tnum"),
                                fontWeight = FontWeight.ExtraBold,
                                color = Color(0xFF059669),
                            )
                            if (report.feesPayable > 0.0) {
                                Text(
                                    "of ${formatReportCompactMoney(report.feesPayable)}",
                                    modifier = Modifier.padding(bottom = 3.dp),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }
                        ReportProgressBar(feeCollectionPct / 100.0, listOf(androidx.compose.material3.MaterialTheme.colorScheme.primary, androidx.compose.material3.MaterialTheme.colorScheme.primary))
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            MiniStatPill("Outstanding", formatReportCompactMoney(report.feesOutstanding), Color(0xFFD97706), Modifier.weight(1f))
                            MiniStatPill("Payments", report.feePayments.toString(), MaterialTheme.colorScheme.onSurface, Modifier.weight(1f))
                        }
                        if (onOpenFees != null) {
                            FilledTonalButton(
                                onClick = onOpenFees,
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(12.dp),
                            ) {
                                Text("Open outstanding follow-up", fontWeight = FontWeight.SemiBold)
                                Spacer(Modifier.width(6.dp))
                                Icon(Lucide.ArrowRight, null, Modifier.size(15.dp))
                            }
                        }
                    }
                }
            }

            if (financeSignals.isNotEmpty()) {
                item {
                    ReportCard("Collection alerts", "Overdue & upcoming fee exposure") {
                        Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                            financeSignals.forEachIndexed { index, metric ->
                                if (index > 0) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f))
                                DecisionMetricRow(metric)
                            }
                        }
                    }
                }
            }
        }

        // ==================== ACADEMICS TAB ====================
        if (reportSection == "Academics") {
            item {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    ReportKpiTile(
                        label = "Exam average",
                        value = formatPercent(report.examAverage),
                        subtitle = "${report.subjects.size} subjects",
                        accent = androidx.compose.material3.MaterialTheme.colorScheme.primary,
                        modifier = Modifier.weight(1f),
                    )
                    ReportKpiTile(
                        label = "Pass rate",
                        value = formatPercent(report.passRate),
                        subtitle = "${report.homework} homework",
                        accent = passAccent,
                        modifier = Modifier.weight(1f),
                    )
                }
            }

            item {
                val sortedSubjects = remember(report.subjects) { report.subjects.sortedByDescending { it.second } }
                ReportCard(
                    title = "Subject performance",
                    subtitle = "Average marks (%) across graded exams",
                    badgeIcon = Lucide.BookOpenCheck,
                ) {
                    if (sortedSubjects.isEmpty()) {
                        Text("No exam marks recorded in this period.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                    } else {
                        UpgradedHorizontalBars(
                            rows = sortedSubjects.map { (name, score) ->
                                Triple(name, score, "${formatReportNum(score)}%")
                            },
                            maximum = 100.0,
                            colorFor = { schoolPrimary },
                        )
                    }
                    if (onOpenExams != null) {
                        FilledTonalButton(
                            onClick = onOpenExams,
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(12.dp),
                        ) {
                            Text("Open exams & results", fontWeight = FontWeight.SemiBold)
                            Spacer(Modifier.width(6.dp))
                            Icon(Lucide.ArrowRight, null, Modifier.size(15.dp))
                        }
                    }
                }
            }

            if (academicSignals.isNotEmpty()) {
                item {
                    ReportCard("Learning & improvement", "Intervention plans and student trajectory") {
                        Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                            academicSignals.forEachIndexed { index, metric ->
                                if (index > 0) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f))
                                DecisionMetricRow(metric)
                            }
                        }
                    }
                }
            }
        }

        // ==================== OPERATIONS TAB ====================
        if (reportSection == "Operations") {
            item {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    ReportKpiTile(
                        label = "Overdue library",
                        value = report.overdueLoans.toString(),
                        subtitle = if (report.overdueLoans > 0) "Needs return follow-up" else "All books on time",
                        accent = if (report.overdueLoans > 0) Color(0xFFDC2626) else Color(0xFF059669),
                        icon = Lucide.Library,
                        modifier = Modifier.weight(1f),
                    )
                    ReportKpiTile(
                        label = "Transport assigned",
                        value = report.transportAssignments.toString(),
                        subtitle = "Active route seats",
                        accent = androidx.compose.material3.MaterialTheme.colorScheme.tertiary,
                        icon = Lucide.Bus,
                        modifier = Modifier.weight(1f),
                    )
                }
            }

            if (opsSignals.isNotEmpty()) {
                item {
                    ReportCard("Operational readiness", "Admissions, staffing & daily action queue") {
                        Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                            opsSignals.forEachIndexed { index, metric ->
                                if (index > 0) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f))
                                DecisionMetricRow(metric)
                            }
                        }
                    }
                }
            }
        }

        item { Spacer(Modifier.height(10.dp)) }
    }
}

@Composable
private fun ReportKpiTile(
    label: String,
    value: String,
    subtitle: String,
    accent: Color,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
) {
    AdminMetric(
        label = label,
        value = value,
        description = subtitle,
        icon = icon,
        accent = accent,
        modifier = modifier,
    )
}

@Composable
private fun ReportCard(
    title: String,
    subtitle: String,
    badgeIcon: ImageVector? = null,
    content: @Composable () -> Unit,
) {
    AdminCard(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(15.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(
                Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                if (badgeIcon != null) {
                    Icon(badgeIcon, null, Modifier.size(17.dp), tint = MaterialTheme.colorScheme.primary)
                }
                Column(Modifier.weight(1f)) {
                    Text(title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                    Text(subtitle, fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            content()
        }
    }
}

@Composable
private fun HealthProgressRow(label: String, percentage: Double, accent: Color) {
    val clamped = percentage.takeIf { it.isFinite() }?.coerceIn(0.0, 100.0) ?: 0.0
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(label, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.Medium)
            Text(
                formatPercent(clamped),
                style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
                fontWeight = FontWeight.Bold,
                color = accent,
            )
        }
        ReportProgressBar(clamped / 100.0, listOf(accent, accent.copy(alpha = 0.72f)))
    }
}

@Composable
private fun MiniStatPill(label: String, value: String, valueColor: Color, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(10.dp),
        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f),
    ) {
        Column(Modifier.padding(horizontal = 10.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(label, fontSize = 10.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
            Text(
                value,
                style = MaterialTheme.typography.titleSmall.copy(fontFeatureSettings = "tnum"),
                fontWeight = FontWeight.Bold,
                color = valueColor,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
private fun DecisionMetricRow(metric: DecisionMetric) {
    val isAlert = (metric.label.contains("overdue", true) || metric.label.contains("declining", true) ||
        metric.label.contains("without timetable", true)) && metric.value != "0" && metric.value != "₹0"
    Row(
        Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (isAlert) {
            Icon(Lucide.CircleAlert, null, Modifier.size(14.dp), tint = Color(0xFFDC2626))
        }
        Text(
            metric.label,
            modifier = Modifier.weight(1f),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Text(
            metric.value,
            style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
            fontWeight = FontWeight.Bold,
            color = if (isAlert) Color(0xFFDC2626) else MaterialTheme.colorScheme.onSurface,
        )
    }
}

@Composable
private fun UpgradedAbsenceChart(days: List<ReportDay>) {
    if (days.isEmpty()) {
        Text("No absence records in this period.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        return
    }
    val ceiling = days.maxOf { it.absent }.coerceAtLeast(1)
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(
            Modifier.fillMaxWidth().padding(top = 4.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.Bottom,
        ) {
            days.forEach { day ->
                val isPeak = day.absent == ceiling && day.absent > 0
                val targetRatio = (day.absent.toFloat() / ceiling.toFloat()).coerceIn(0.10f, 1f)
                val animatedRatio by animateFloatAsState(
                    targetValue = targetRatio,
                    animationSpec = tween(420),
                    label = "absence-bar",
                )
                Column(
                    Modifier.weight(1f),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Text(
                        day.absent.toString(),
                        fontSize = 11.sp,
                        fontWeight = if (isPeak) FontWeight.ExtraBold else FontWeight.SemiBold,
                        color = if (isPeak) Color(0xFFDC2626) else MaterialTheme.colorScheme.onSurface,
                    )
                    Box(
                        Modifier.fillMaxWidth().height(76.dp),
                        contentAlignment = Alignment.BottomCenter,
                    ) {
                        Box(
                            Modifier
                                .fillMaxWidth(0.56f)
                                .height((76.dp * animatedRatio).coerceAtLeast(6.dp))
                                .clip(RoundedCornerShape(topStart = 6.dp, topEnd = 6.dp))
                                .background(
                                    when {
                                        isPeak -> Brush.verticalGradient(listOf(Color(0xFFDC2626), Color(0xFFF87171)))
                                        day.absent > 0 -> Brush.verticalGradient(listOf(androidx.compose.material3.MaterialTheme.colorScheme.primary, androidx.compose.material3.MaterialTheme.colorScheme.primary))
                                        else -> Brush.verticalGradient(listOf(MaterialTheme.colorScheme.outlineVariant, MaterialTheme.colorScheme.outlineVariant))
                                    },
                                ),
                        )
                    }
                    Text(
                        formatShortDayMonth(day.date),
                        fontSize = 9.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                    )
                }
            }
        }
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
    }
}

@Composable
private fun UpgradedHorizontalBars(
    rows: List<Triple<String, Double, String>>,
    maximum: Double? = null,
    colorFor: (Double) -> Color,
) {
    if (rows.isEmpty()) {
        Text("No data in this period.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        return
    }
    val ceiling = maximum ?: rows.maxOf { it.second }.coerceAtLeast(1.0)
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        rows.forEach { (label, value, display) ->
            val accent = colorFor(value)
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(
                        label,
                        modifier = Modifier.weight(1f),
                        style = MaterialTheme.typography.bodySmall,
                        fontWeight = FontWeight.Medium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        display,
                        style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
                        fontWeight = FontWeight.Bold,
                        color = accent,
                    )
                }
                ReportProgressBar(value / ceiling, listOf(accent, accent.copy(alpha = 0.72f)))
            }
        }
    }
}

@Composable
private fun ReportProgressBar(fraction: Double, colors: List<Color>) {
    val animated by animateFloatAsState(
        targetValue = fraction.takeIf { it.isFinite() }?.coerceIn(0.0, 1.0)?.toFloat() ?: 0f,
        animationSpec = tween(420),
        label = "report-progress",
    )
    Box(
        Modifier
            .fillMaxWidth()
            .height(7.dp)
            .clip(RoundedCornerShape(50))
            .background(MaterialTheme.colorScheme.surfaceVariant),
    ) {
        Box(
            Modifier
                .fillMaxWidth(animated)
                .fillMaxHeight()
                .clip(RoundedCornerShape(50))
                .background(Brush.horizontalGradient(colors)),
        )
    }
}

@Composable
private fun ReportYearDropdownPill(
    label: String,
    options: List<ReportYear>,
    selectedId: String,
    enabled: Boolean,
    onSelect: (String) -> Unit,
) {
    var expanded by remember { mutableStateOf(false) }
    Box {
        Surface(
            onClick = { if (enabled) expanded = true },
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
private fun AdminReportSkeleton(modifier: Modifier = Modifier) {
    val transition = rememberInfiniteTransition(label = "report-skeleton")
    val pulse by transition.animateFloat(
        initialValue = 0.42f,
        targetValue = 0.82f,
        animationSpec = infiniteRepeatable(tween(850), repeatMode = RepeatMode.Reverse),
        label = "report-skeleton-pulse",
    )
    val fill = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = pulse)
    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item { Box(Modifier.fillMaxWidth().height(42.dp).clip(RoundedCornerShape(12.dp)).background(fill)) }
        items(3) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                repeat(2) {
                    Box(Modifier.weight(1f).height(86.dp).clip(RoundedCornerShape(15.dp)).background(fill))
                }
            }
        }
        item { Box(Modifier.fillMaxWidth().height(160.dp).clip(RoundedCornerShape(16.dp)).background(fill)) }
    }
}

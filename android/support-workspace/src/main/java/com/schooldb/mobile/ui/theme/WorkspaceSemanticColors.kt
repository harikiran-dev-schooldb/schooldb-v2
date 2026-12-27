package com.schooldb.mobile.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import java.util.Locale

@Immutable
data class SemanticTone(
    val accent: Color,
    val container: Color,
    val onContainer: Color,
    val border: Color,
)

@Immutable
data class SchoolDbSemanticColors(
    val success: SemanticTone,
    val warning: SemanticTone,
    val danger: SemanticTone,
    val info: SemanticTone,
    val neutral: SemanticTone,
)

val LightSemanticColors = SchoolDbSemanticColors(
    success = SemanticTone(
        accent = Color(0xFF047857),
        container = Color(0xFFECFDF5),
        onContainer = Color(0xFF065F46),
        border = Color(0xFFA7F3D0),
    ),
    warning = SemanticTone(
        accent = Color(0xFFB45309),
        container = Color(0xFFFFFBEB),
        onContainer = Color(0xFF92400E),
        border = Color(0xFFFDE68A),
    ),
    danger = SemanticTone(
        accent = Color(0xFFDC2626),
        container = Color(0xFFFEF2F2),
        onContainer = Color(0xFF991B1B),
        border = Color(0xFFFECACA),
    ),
    info = SemanticTone(
        accent = Color(0xFF2345C8),
        container = Color(0xFFDCE6FF),
        onContainer = Color(0xFF172B7A),
        border = Color(0xFFB6C8FA),
    ),
    neutral = SemanticTone(
        accent = Color(0xFF475569),
        container = Color(0xFFF1F5F9),
        onContainer = Color(0xFF334155),
        border = Color(0xFFCBD5E1),
    ),
)

val DarkSemanticColors = SchoolDbSemanticColors(
    success = SemanticTone(
        accent = Color(0xFF34D399),
        container = Color(0xFF064E3B).copy(alpha = 0.55f),
        onContainer = Color(0xFFA7F3D0),
        border = Color(0xFF10B981).copy(alpha = 0.40f),
    ),
    warning = SemanticTone(
        accent = Color(0xFFFBBF24),
        container = Color(0xFF78350F).copy(alpha = 0.55f),
        onContainer = Color(0xFFFDE68A),
        border = Color(0xFFF59E0B).copy(alpha = 0.40f),
    ),
    danger = SemanticTone(
        accent = Color(0xFFF87171),
        container = Color(0xFF7F1D1D).copy(alpha = 0.55f),
        onContainer = Color(0xFFFECACA),
        border = Color(0xFFEF4444).copy(alpha = 0.42f),
    ),
    info = SemanticTone(
        accent = Color(0xFF8AA9FF),
        container = Color(0xFF1E3A8A).copy(alpha = 0.45f),
        onContainer = Color(0xFFDBEAFE),
        border = Color(0xFF60A5FA).copy(alpha = 0.40f),
    ),
    neutral = SemanticTone(
        accent = Color(0xFFCBD5E1),
        container = Color(0xFF1E293B),
        onContainer = Color(0xFFE2E8F0),
        border = Color(0xFF334155),
    ),
)

val LocalSemanticColors = staticCompositionLocalOf { LightSemanticColors }

val MaterialTheme.semanticColors: SchoolDbSemanticColors
    @Composable
    @ReadOnlyComposable
    get() = LocalSemanticColors.current

enum class StatusToneKind {
    SUCCESS,
    WARNING,
    DANGER,
    INFO,
    NEUTRAL,
}

/** Pure status-to-tone mapping usable in unit tests without Compose runtime. */
fun classifyStatusTone(status: String): StatusToneKind = when (status.trim().uppercase(Locale.ENGLISH).replace(' ', '_')) {
    "PRESENT", "PASS", "PASSED", "PAID", "RETURNED", "APPROVED", "COMPLETED",
    "RESULTS_PUBLISHED", "MARKED", "ACTIVE", "VERIFIED", "RESOLVED", "CONVERTED", "ACCEPTED",
    -> StatusToneKind.SUCCESS

    "ABSENT", "FAIL", "FAILED", "OVERDUE", "REJECTED", "UNMARKED", "SUSPENDED", "EXPIRED",
    -> StatusToneKind.DANGER

    "PENDING", "PARTIAL", "LATE", "LEAVE", "UPCOMING", "REVIEW", "UNDER_REVIEW", "WAITLISTED",
    "TOMORROW", "TODAY", "OPEN", "IN_PROGRESS", "DRAFT",
    -> StatusToneKind.WARNING

    "BORROWED", "SCHEDULED", "PUBLISHED", "HOLIDAY", "EVENT", "INFO", "LINKED", "SUBMITTED",
    -> StatusToneKind.INFO

    else -> StatusToneKind.NEUTRAL
}

fun SchoolDbSemanticColors.toneFor(kind: StatusToneKind): SemanticTone = when (kind) {
    StatusToneKind.SUCCESS -> success
    StatusToneKind.WARNING -> warning
    StatusToneKind.DANGER -> danger
    StatusToneKind.INFO -> info
    StatusToneKind.NEUTRAL -> neutral
}

fun SchoolDbSemanticColors.toneForStatus(status: String): SemanticTone =
    toneFor(classifyStatusTone(status))

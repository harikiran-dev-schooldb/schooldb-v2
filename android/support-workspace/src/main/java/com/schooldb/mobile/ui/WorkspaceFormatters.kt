package com.schooldb.mobile.ui

import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.abs
import kotlin.math.roundToLong

private val SHORT_DATE_FORMAT: DateTimeFormatter = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH)
private val WEEKDAY_DATE_FORMAT: DateTimeFormatter = DateTimeFormatter.ofPattern("EEE, d MMM yyyy", Locale.ENGLISH)
private val MONOGRAM_SKIP_WORDS = setOf("and", "of", "the", "i", "ii", "iii", "iv", "lang", "language")

/**
 * Single shared INR currency formatter with deterministic Indian lakh/crore grouping
 * across all Android API levels and JVM unit tests (`₹1,00,24,055`).
 */
fun formatRupee(value: Double, includeDecimals: Boolean = false): String {
    val negative = value < -0.0001
    val absValue = abs(value)
    val showDecimals = includeDecimals && abs(absValue - absValue.roundToLong()) > 0.005
    val totalPaise = if (showDecimals) (absValue * 100.0).roundToLong() else 0L
    val whole = if (showDecimals) totalPaise / 100L else absValue.roundToLong()
    val decimals = if (showDecimals) ".${(totalPaise % 100L).toString().padStart(2, '0')}" else ""
    val digits = whole.toString()
    val grouped = if (digits.length <= 3) {
        digits
    } else {
        val last3 = digits.takeLast(3)
        val leading = digits.dropLast(3).reversed().chunked(2).joinToString(",").reversed()
        "$leading,$last3"
    }
    return (if (negative) "-₹" else "₹") + grouped + decimals
}

/** Parses ISO date or timestamp strings into `d MMM yyyy` (e.g. `12 Jun 2026`). */
fun formatShortDate(value: String): String {
    val trimmed = value.trim()
    if (trimmed.isBlank()) return ""
    return runCatching { LocalDate.parse(trimmed.take(10)).format(SHORT_DATE_FORMAT) }
        .recoverCatching { OffsetDateTime.parse(trimmed).toLocalDate().format(SHORT_DATE_FORMAT) }
        .getOrDefault(trimmed)
}

/** Parses ISO date strings into `EEE, d MMM yyyy` (e.g. `Fri, 4 Dec 2026`). */
fun formatShortDateWithWeekday(value: String): String {
    val trimmed = value.trim()
    if (trimmed.isBlank()) return ""
    return runCatching { LocalDate.parse(trimmed.take(10)).format(WEEKDAY_DATE_FORMAT) }
        .recoverCatching { OffsetDateTime.parse(trimmed).toLocalDate().format(WEEKDAY_DATE_FORMAT) }
        .getOrDefault(trimmed)
}

/** Formats marks/scores without floating-point `.0` artifacts (e.g. `55.0000001` -> `55`). */
fun formatMarks(value: Double): String =
    if (abs(value - value.roundToLong()) < 0.05) value.roundToLong().toString()
    else String.format(Locale.US, "%.1f", value)

/** Formats percentages consistently across Admin, Teacher, and Student portals. */
fun formatPercent(value: Double): String = "${formatMarks(value)}%"

/** Converts raw enum/snake-case strings (e.g. `MALE`, `FEE_DEADLINE`) into readable title case. */
fun formatEnumLabel(value: String): String =
    value.trim()
        .replace('_', ' ')
        .lowercase(Locale.ENGLISH)
        .replaceFirstChar { it.titlecase(Locale.ENGLISH) }

/** Consistent exam status wording between list and detail screens. */
fun formatExamStatus(status: String): String = when (status.trim().uppercase(Locale.ENGLISH)) {
    "COMPLETED" -> "Results published"
    "PUBLISHED" -> "Scheduled"
    else -> formatEnumLabel(status)
}

/** Builds clean 1–2 letter subject monograms without punctuation (`History & Civics` -> `HC`). */
fun subjectMonogram(subjectName: String): String {
    val tokens = subjectName.trim()
        .split(Regex("[^A-Za-z0-9]+"))
        .filter(String::isNotBlank)
    val meaningful = tokens
        .filter { it.lowercase(Locale.ENGLISH) !in MONOGRAM_SKIP_WORDS }
        .ifEmpty { tokens }
    return meaningful
        .take(2)
        .joinToString("") { it.first().uppercaseChar().toString() }
        .ifBlank { "S" }
}

/** Shared detection for strict school-package feature gates returned by the API. */
fun isPackageDisabledMessage(message: String): Boolean =
    message.contains("not enabled in this school package", ignoreCase = true)

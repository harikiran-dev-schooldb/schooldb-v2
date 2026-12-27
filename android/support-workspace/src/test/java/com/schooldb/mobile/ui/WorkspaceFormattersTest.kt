package com.schooldb.mobile.ui

import com.schooldb.mobile.ui.theme.StatusToneKind
import com.schooldb.mobile.ui.theme.classifyStatusTone
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class WorkspaceFormattersTest {
    @Test
    fun formatRupeeDropsTrailingDecimalsByDefault() {
        assertEquals("₹12,000", formatRupee(12000.0))
        assertEquals("₹28,502", formatRupee(28502.0))
        assertEquals("₹1,00,24,055", formatRupee(10024055.0))
        assertEquals("₹12,000.50", formatRupee(12000.5, includeDecimals = true))
        assertEquals("₹12,000", formatRupee(12000.0, includeDecimals = true))
    }

    @Test
    fun formatDatesConvertIsoStringsCleanly() {
        assertEquals("12 Jun 2026", formatShortDate("2026-06-12"))
        assertEquals("11 Jun 2023", formatShortDate("2023-06-11T00:00:00.000Z"))
        assertEquals("Fri, 4 Dec 2026", formatShortDateWithWeekday("2026-12-04"))
        assertEquals("", formatShortDate("  "))
    }

    @Test
    fun formatMarksAndPercentSuppressFloatingPointNoise() {
        assertEquals("55", formatMarks(55.00000000000001))
        assertEquals("67.8", formatMarks(67.8))
        assertEquals("55%", formatPercent(55.00000000000001))
        assertEquals("62.1%", formatPercent(62.1))
    }

    @Test
    fun formatEnumAndExamStatusLabelsMatchAcrossRoles() {
        assertEquals("Male", formatEnumLabel("MALE"))
        assertEquals("Fee deadline", formatEnumLabel("FEE_DEADLINE"))
        assertEquals("Results published", formatExamStatus("COMPLETED"))
        assertEquals("Scheduled", formatExamStatus("PUBLISHED"))
        assertEquals("Draft", formatExamStatus("DRAFT"))
    }

    @Test
    fun subjectMonogramAvoidsPunctuationAndFillerWords() {
        assertEquals("HC", subjectMonogram("History & Civics"))
        assertEquals("H", subjectMonogram("II Lang Hindi"))
        assertEquals("B", subjectMonogram("Biology"))
        assertEquals("S", subjectMonogram("   "))
    }

    @Test
    fun packageDisabledDetectionIsCaseInsensitive() {
        assertTrue(isPackageDisabledMessage("This operation is not enabled in this school package"))
        assertTrue(isPackageDisabledMessage("NOT ENABLED IN THIS SCHOOL PACKAGE"))
        assertFalse(isPackageDisabledMessage("Network timeout"))
    }

    @Test
    fun statusToneMappingCoversCommonSchoolStatuses() {
        assertEquals(StatusToneKind.SUCCESS, classifyStatusTone("PASS"))
        assertEquals(StatusToneKind.SUCCESS, classifyStatusTone("COMPLETED"))
        assertEquals(StatusToneKind.SUCCESS, classifyStatusTone("Results published"))
        assertEquals(StatusToneKind.DANGER, classifyStatusTone("FAIL"))
        assertEquals(StatusToneKind.DANGER, classifyStatusTone("OVERDUE"))
        assertEquals(StatusToneKind.WARNING, classifyStatusTone("PENDING"))
        assertEquals(StatusToneKind.INFO, classifyStatusTone("HOLIDAY"))
        assertEquals(StatusToneKind.NEUTRAL, classifyStatusTone("UNKNOWN_STATE"))
    }
}

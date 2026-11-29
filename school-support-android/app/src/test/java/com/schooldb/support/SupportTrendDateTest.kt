package com.schooldb.support

import org.junit.Assert.assertEquals
import org.junit.Test

class SupportTrendDateTest {
    @Test fun formatsIndianDayMonthOrder() {
        assertEquals("23-11", formatSupportTrendDate("2026-11-23"))
        assertEquals("01-12", formatSupportTrendDate("2026-12-01"))
        assertEquals("29-02", formatSupportTrendDate("2028-02-29"))
    }
    @Test fun handlesUnexpectedDatesWithoutCrashing() {
        assertEquals("unknown", formatSupportTrendDate("unknown"))
    }
}

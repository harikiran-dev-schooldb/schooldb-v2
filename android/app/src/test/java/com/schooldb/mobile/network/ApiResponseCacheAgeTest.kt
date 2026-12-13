package com.schooldb.mobile.network

import org.junit.Assert.assertEquals
import org.junit.Test

class ApiResponseCacheAgeTest {
    private val now = 1_800_000_000_000L
    private val day = 86_400_000L

    @Test
    fun expiredFreshTtlKeepsCopyEligibleForOfflineFallback() {
        val savedAt = now - 300_001L
        assertEquals(CacheEntryAge.STALE, cacheEntryAge(savedAt, now, 300_000L))
        assertEquals(CacheEntryAge.FRESH, cacheEntryAge(savedAt, now, day))
    }

    @Test
    fun offlineRetentionCapsEvenALongerFreshTtl() {
        assertEquals(CacheEntryAge.FRESH, cacheEntryAge(now - day, now, day))
        assertEquals(CacheEntryAge.EXPIRED, cacheEntryAge(now - day - 1, now, day * 2))
        assertEquals(CacheEntryAge.EXPIRED, cacheEntryAge(0, now, day))
        assertEquals(CacheEntryAge.EXPIRED, cacheEntryAge(now + 1, now, day))
    }
}

package com.schooldb.mobile.network

import org.junit.Assert.*
import org.junit.Test

class ContactPathPolicyTest {
    @Test fun allVaultAndContactOperationsAreLiveOnly() {
        for (path in listOf("api/v1/contact-access", "/api/v1/contact-delivery?id=test", "api/v1/contact-changes", "api/v1/vault/status", "api/v1/vault/students/test/contact", "api/v1/vault/recovery/options", "api/v1/vault/contact-backfill?type=Student")) {
            assertTrue(path, isPrivateContactPath(path))
            assertTrue(path, isContactSensitivePath(path))
        }
        assertFalse(isPrivateContactPath("api/v1/calendar"))
        assertFalse(isPrivateContactPath("api/v1/contact-delivery-unrelated"))
    }
}

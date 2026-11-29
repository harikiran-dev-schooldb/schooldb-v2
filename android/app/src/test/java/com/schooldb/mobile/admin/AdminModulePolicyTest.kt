package com.schooldb.mobile.admin

import org.junit.Assert.*
import org.junit.Test

class AdminModulePolicyTest {
    @Test fun admissionsAndSupportRespectModuleMappings() {
        assertEquals("ADMISSIONS", adminSectionModule("admissions"))
        assertEquals("SUPPORT", adminSectionModule("queries"))
        assertEquals("FEES", adminSectionModule("fee-collection"))
        assertNull(adminSectionModule("unknown"))
    }
    @Test fun closedTicketRequiresReopening() {
        assertEquals(listOf("REOPENED"), allowedTicketStatuses("CLOSED"))
        assertFalse(allowedTicketStatuses("RESOLVED").contains("IN_PROGRESS"))
        assertTrue(allowedTicketStatuses("OPEN").contains("ASSIGNED"))
        assertTrue(allowedTicketStatuses("unknown").isEmpty())
    }
}

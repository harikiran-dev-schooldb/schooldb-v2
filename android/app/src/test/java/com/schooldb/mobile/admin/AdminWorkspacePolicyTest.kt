package com.schooldb.mobile.admin

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Test

class AdminWorkspacePolicyTest {
    @Test fun admissionsAndSupportSchoolDoesNotShowUnrelatedTools() {
        val modules = setOf("ADMISSIONS", "SUPPORT", "ACADEMICS")
        val tools = listOf("admissions", "queries", "workflows", "attendance", "students", "teachers", "classes", "fees", "leave", "calendar")
        assertEquals(listOf("admissions", "queries", "workflows", "teachers", "classes"), tools.filter { adminToolModule(it) in modules })
    }

    @Test fun unknownToolsAreNotGrantedByDefault() {
        assertFalse(adminToolModule("unknown") in setOf("ADMISSIONS", "SUPPORT", "ACADEMICS"))
    }
}

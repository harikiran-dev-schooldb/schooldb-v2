package com.schooldb.mobile.admin
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
class AdminWorkspacePolicyTest {
    @Test fun admissionsOnlyDoesNotExposeUnrelatedTools() {
        val modules = setOf("ADMISSIONS")
        val tools = listOf("admissions","attendance","students","fees","queries")
        assertEquals(listOf("admissions"), tools.filter { adminToolAllowed(it, modules, true) })
    }
    @Test fun commandCentreRequiresAdministratorAndEntitlement() {
        assertTrue(adminToolAllowed("command-centre", setOf("ADMISSIONS"), true))
        assertFalse(adminToolAllowed("command-centre", setOf("ADMISSIONS"), false))
        assertFalse(adminToolAllowed("command-centre", emptySet(), true))
        assertFalse(adminToolAllowed("unknown", setOf("ADMISSIONS"), true))
    }
}

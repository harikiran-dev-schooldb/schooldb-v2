package com.schooldb.mobile.privacy

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class ContactScopeDescriptionTest {
    private val classes = JSONArray("""[{"id":"pre","name":"PRE KG","sections":[{"id":"a","name":"A"},{"id":"b","name":"B"}]},{"id":"one","name":"I","sections":[{"id":"c","name":"C"}]}]""")
    private fun selected(classIds: String = "[]", sectionIds: String = "[]") =
        JSONObject("""{"scope":"SELECTED","classIds":$classIds,"sectionIds":$sectionIds}""")

    @Test fun resolvesExactSectionsAndWholeClassesWithoutWideningScope() {
        val result = describeContactScope(selected("[\"one\"]", "[\"a\"]"), classes)
        assertTrue(result.valid)
        assertEquals(listOf("PRE KG · Section A", "I · All sections"), result.lines)
        assertFalse(result.lines.any { it.contains("Section B") })
    }

    @Test fun unresolvedRemovedOrForeignIdsBlockApprovalRatherThanHidePartOfScope() {
        for (selection in listOf(selected(sectionIds = "[\"a\",\"foreign\"]"), selected("[\"removed\"]"), selected())) {
            assertFalse(describeContactScope(selection, classes).valid)
        }
        assertFalse(describeContactScope(selected(sectionIds = "[\"a\"]"), null).valid)
        assertFalse(describeContactScope(JSONObject("""{"scope":"SELECTED","classIds":[],"sectionIds":[null]}"""), classes).valid)
    }

    @Test fun duplicateSelectionsAreNotRepeatedAndAssignedScopeStaysDynamic() {
        assertEquals(listOf("PRE KG · All sections"), describeContactScope(selected("[\"pre\",\"pre\"]", "[\"a\"]"), classes).lines)
        assertEquals(listOf("Current assigned classes and sections only"), describeContactScope(JSONObject().put("scope", "ASSIGNED_CLASSES"), null).lines)
        assertEquals(listOf("Entire school"), describeContactScope(JSONObject().put("scope", "SCHOOL_WIDE"), null).lines)
    }
}

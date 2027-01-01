package com.schooldb.mobile.network

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class ContactCacheContentTest {
    @Test fun nestedStructuredContactsCannotBeCached() {
        for (field in listOf("phone", "fatherPhone", "loginEmail", "senderEmail", "emailAddress", "replyTo", "address", "addressLine1", "city", "district", "pincode", "country")) {
            val payload = JSONObject().put("rows", JSONArray().put(JSONObject().put(field, "synthetic contact")))
            assertTrue(field, containsContactValue(payload))
        }
    }
    @Test fun absenceAndOrdinaryWorkflowStateAreNotContactValues() {
        assertFalse(containsContactValue(JSONObject().put("email", JSONObject.NULL).put("phone", "")))
        assertFalse(containsContactValue(JSONObject().put("state", "OPEN").put("totalStudents", 2000)))
    }
}

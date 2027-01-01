package com.schooldb.mobile.privacy

import com.schooldb.mobile.network.ApiException
import java.io.IOException
import org.junit.Assert.*
import org.junit.Test

class ContactRevealErrorTest {
    @Test fun missingSavedValueDoesNotTellAnApprovedUserToRequestAccessAgain() {
        val message = contactRevealErrorMessage(MissingContactValueException("phone"))
        assertTrue(message.contains("No primary contact number has been added"))
        assertFalse(message.contains("Request permission"))
        assertTrue(contactRevealErrorMessage(MissingContactValueException("fatherPhone")).contains("father's"))
    }

    @Test fun permissionSessionAndNetworkErrorsAreNotReportedAsMissingData() {
        for (error in listOf(ApiException("internal details", 401), ApiException("internal details", 403), ApiException("internal details", 429), IOException("private URL"), Exception("private error"))) {
            val message = contactRevealErrorMessage(error)
            assertFalse(message.contains("has been added"))
            assertFalse(message.contains("internal details"))
            assertFalse(message.contains("private"))
        }
        assertTrue(contactRevealErrorMessage(ApiException("", 403)).contains("not authorized"))
        assertTrue(contactRevealErrorMessage(ApiException("", 401)).contains("Sign in again"))
    }
}

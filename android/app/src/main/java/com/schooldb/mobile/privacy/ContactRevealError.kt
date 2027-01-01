package com.schooldb.mobile.privacy

import com.schooldb.mobile.network.ApiException
import java.io.IOException

/** Only raised after the legacy reveal endpoint has checked current authorization. */
internal class MissingContactValueException(val field: String) : Exception()

internal fun contactRevealErrorMessage(error: Exception): String = when (error) {
    is MissingContactValueException -> {
        val label = when (error.field) {
            "phone" -> "primary"
            "alternatePhone" -> "alternate"
            "fatherPhone" -> "father's"
            "motherPhone" -> "mother's"
            "guardianPhone" -> "guardian's"
            else -> "selected"
        }
        "No $label contact number has been added for this student. Ask the school office to add it; another access approval will not add a number."
    }
    is ApiException -> when (error.statusCode) {
        401 -> "Your session expired. Sign in again, then retry."
        403 -> "Contact access is not authorized. Check the approved class/section, expiry and revocation status."
        429 -> "Too many contact attempts. Wait a minute, then retry."
        else -> "Unable to load this contact. Check your connection and try again."
    }
    is IOException -> "Unable to connect. Check your internet connection and retry."
    else -> "Unable to load this contact. Try again or contact the school office."
}

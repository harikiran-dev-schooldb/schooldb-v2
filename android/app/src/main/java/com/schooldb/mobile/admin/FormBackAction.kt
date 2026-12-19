package com.schooldb.mobile.admin
import com.schooldb.mobile.ui.SchoolDbPremiumDialog

import androidx.activity.compose.BackHandler
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue

/** Protect both system back and the explicit toolbar action, including in-flight saves. */
@Composable
internal fun rememberFormBackAction(dirty: Boolean, saving: Boolean, onBack: () -> Unit): () -> Unit {
    var confirming by rememberSaveable { mutableStateOf(false) }
    val requestBack: () -> Unit = {
        if (!saving) {
            if (dirty) confirming = true else onBack()
        }
    }
    BackHandler(onBack = requestBack)
    if (confirming) {
        SchoolDbPremiumDialog(
            onDismissRequest = { confirming = false },
            title = { Text("Discard unsaved changes?") },
            text = { Text("Your changes have not been saved.") },
            confirmButton = {
                TextButton(enabled = !saving, onClick = { confirming = false; onBack() }) { Text("Discard") }
            },
            dismissButton = { TextButton(onClick = { confirming = false }) { Text("Keep editing") } },
        )
    }
    return requestBack
}

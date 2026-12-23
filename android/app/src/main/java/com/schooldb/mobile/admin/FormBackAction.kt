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

import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.TriangleAlert
import com.schooldb.mobile.ui.SchoolDbConfirmDialog
import com.schooldb.mobile.ui.SchoolDbDialogTone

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
        SchoolDbConfirmDialog(
            eyebrow = "Unsaved changes",
            title = "Discard unsaved changes?",
            description = "Your changes have not been saved and will be lost if you leave.",
            confirmLabel = "Discard",
            dismissLabel = "Keep editing",
            icon = Lucide.TriangleAlert,
            tone = SchoolDbDialogTone.WARNING,
            pending = saving,
            onConfirm = { confirming = false; onBack() },
            onDismiss = { confirming = false },
        )
    }
    return requestBack
}

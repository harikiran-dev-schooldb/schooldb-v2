package com.schooldb.mobile.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.KeyboardArrowRight
import androidx.compose.material3.Surface
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.schooldb.mobile.auth.AuthException
import com.schooldb.mobile.auth.SignInSchool
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay

@Composable
internal fun SchoolPicker(
    search: suspend (String) -> List<SignInSchool>,
    onSelect: (SignInSchool) -> Unit,
    onDismiss: () -> Unit,
) {
    var query by rememberSaveable { mutableStateOf("") }
    var retry by remember { mutableIntStateOf(0) }
    val term = query.trim()
    val canSearch = term.any { it.isLetterOrDigit() }
    var result by remember(term, retry) { mutableStateOf<List<SignInSchool>?>(null) }
    var error by remember(term, retry) { mutableStateOf<String?>(null) }

    LaunchedEffect(term, retry) {
        if (!canSearch) return@LaunchedEffect
        delay(300)
        try {
            result = search(term)
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (failure: Exception) {
            error = (failure as? AuthException)?.message ?: "Couldn’t search for schools. Check your connection and try again."
        }
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        shape = MaterialTheme.shapes.extraLarge,
        containerColor = MaterialTheme.colorScheme.surface,
        title = { Text("Find your school", style = MaterialTheme.typography.titleLarge) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                OutlinedTextField(
                    value = query,
                    onValueChange = { query = it.take(100) },
                    label = { Text("School name") },
                    singleLine = true,
                    leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                    modifier = Modifier.fillMaxWidth(),
                    shape = MaterialTheme.shapes.medium,
                )
                when {
                    !canSearch -> Text("Enter your school’s name or exact school code.")
                    error != null -> {
                        Text(error.orEmpty())
                        TextButton(onClick = { retry++ }) { Text("Try again") }
                    }
                    result == null -> LinearProgressIndicator(Modifier.fillMaxWidth())
                    result.orEmpty().isEmpty() -> Text("No schools found. Try a different part of the name or the exact school code.")
                    else -> LazyColumn(Modifier.heightIn(max = 320.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(result.orEmpty(), key = { it.slug }) { school ->
                            Surface(onClick = { onSelect(school) }, modifier = Modifier.fillMaxWidth(),
                                shape = MaterialTheme.shapes.medium, color = MaterialTheme.colorScheme.surfaceContainerLow,
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)) {
                            Row(
                                Modifier.fillMaxWidth().padding(12.dp),
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                SchoolLogo(school.name, school.logoUrl, size = 40.dp)
                                Column(Modifier.weight(1f)) {
                                    Text(school.name, style = MaterialTheme.typography.titleSmall)
                                    Text("schooldb.co.in/${school.slug}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                                Icon(Icons.Default.KeyboardArrowRight, null, tint = MaterialTheme.colorScheme.primary)
                            }
                            }
                        }
                    }
                }
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}

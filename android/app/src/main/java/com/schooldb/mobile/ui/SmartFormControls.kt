package com.schooldb.mobile.ui

import android.app.DatePickerDialog
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.DateRange
import androidx.compose.material3.Icon
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.unit.dp
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.TriangleAlert
import java.time.LocalDate

@Composable
internal fun RequiredFieldLabel(label:String,required:Boolean=true){
    val errorColor=MaterialTheme.colorScheme.error
    Text(buildAnnotatedString { append(label); if(required)withStyle(SpanStyle(color=errorColor)){append(" *")} }, style = MaterialTheme.typography.labelLarge)
}

@Composable
internal fun SchoolDateField(label:String,value:String,onChange:(String)->Unit,required:Boolean=true,enabled:Boolean=true){
    val context=LocalContext.current
    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)){
        RequiredFieldLabel(label,required)
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically){
            OutlinedButton(onClick={
                val date=runCatching{LocalDate.parse(value)}.getOrDefault(LocalDate.now())
                DatePickerDialog(context,{_,year,month,day->onChange(LocalDate.of(year,month+1,day).toString())},date.year,date.monthValue-1,date.dayOfMonth).show()
            },enabled=enabled,modifier=Modifier.weight(1f).heightIn(min = 48.dp), shape = MaterialTheme.shapes.medium,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)){
                Icon(Icons.Default.DateRange, contentDescription = null, modifier = Modifier.size(18.dp))
                Text(value.ifBlank{"Choose date"}, modifier = Modifier.weight(1f), textAlign = androidx.compose.ui.text.style.TextAlign.Center)
            }
            if(!required&&value.isNotBlank())TextButton(onClick={onChange("")},enabled=enabled){Text("Clear")}
        }
    }
}

@Composable
internal fun rememberProtectedFormBack(dirty:Boolean,busy:Boolean,onBack:()->Unit):()->Unit{
    var confirm by remember{mutableStateOf(false)}
    val request:()->Unit={if(!busy){if(dirty)confirm=true else onBack()}}
    BackHandler(onBack=request)
    if(confirm) SchoolDbConfirmDialog(
        eyebrow = "Unsaved changes",
        title = "Discard unsaved changes?",
        description = "Your changes have not been saved and will be lost if you leave.",
        confirmLabel = "Discard",
        dismissLabel = "Keep editing",
        icon = Lucide.TriangleAlert,
        tone = SchoolDbDialogTone.WARNING,
        onConfirm = { confirm = false; onBack() },
        onDismiss = { confirm = false },
    )
    return request
}

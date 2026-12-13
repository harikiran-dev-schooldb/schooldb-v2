package com.schooldb.mobile.ui

import android.app.DatePickerDialog
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import java.time.LocalDate

@Composable
internal fun RequiredFieldLabel(label:String,required:Boolean=true){
    val errorColor=MaterialTheme.colorScheme.error
    Text(buildAnnotatedString { append(label); if(required)withStyle(SpanStyle(color=errorColor)){append(" *")} })
}

@Composable
internal fun SchoolDateField(label:String,value:String,onChange:(String)->Unit,required:Boolean=true,enabled:Boolean=true){
    val context=LocalContext.current
    Column(Modifier.fillMaxWidth()){
        RequiredFieldLabel(label,required)
        Row(Modifier.fillMaxWidth()){
            OutlinedButton(onClick={
                val date=runCatching{LocalDate.parse(value)}.getOrDefault(LocalDate.now())
                DatePickerDialog(context,{_,year,month,day->onChange(LocalDate.of(year,month+1,day).toString())},date.year,date.monthValue-1,date.dayOfMonth).show()
            },enabled=enabled,modifier=Modifier.weight(1f)){Text(value.ifBlank{"Choose date"})}
            if(!required&&value.isNotBlank())TextButton(onClick={onChange("")},enabled=enabled){Text("Clear")}
        }
    }
}

@Composable
internal fun rememberProtectedFormBack(dirty:Boolean,busy:Boolean,onBack:()->Unit):()->Unit{
    var confirm by remember{mutableStateOf(false)}
    val request:()->Unit={if(!busy){if(dirty)confirm=true else onBack()}}
    BackHandler(onBack=request)
    if(confirm)AlertDialog(onDismissRequest={confirm=false},title={Text("Discard unsaved changes?")},text={Text("Your changes have not been saved.")},confirmButton={TextButton(onClick={confirm=false;onBack()}){Text("Discard")}},dismissButton={TextButton(onClick={confirm=false}){Text("Keep editing")}})
    return request
}

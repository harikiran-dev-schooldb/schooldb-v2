package com.schooldb.mobile.admin

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.schooldb.mobile.network.AuthenticatedApiClient
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.URLEncoder

@Composable
internal fun AdminGlobalSearchDialog(onClose:()->Unit,onSelect:(String,String,String)->Unit) {
    var query by remember { mutableStateOf("") }
    var items by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    var error by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    LaunchedEffect(query) {
        items=emptyList();error="";busy=false
        if(query.trim().length<2)return@LaunchedEffect
        busy=true
        try {
            delay(350)
            val result=withContext(Dispatchers.IO){AuthenticatedApiClient().get("api/v1/search?mode=mobile&q="+URLEncoder.encode(query.trim(),"UTF-8"))}
            val rows=result.optJSONArray("items")
            items=if(rows==null)emptyList() else (0 until rows.length()).mapNotNull{rows.optJSONObject(it)}.filter{it.optString("type") in setOf("Student","Admission","Query")}
        }catch(cancel:CancellationException){throw cancel}
        catch(e:Exception){error=e.message?:"Search unavailable."}
        finally{busy=false}
    }
    AlertDialog(onDismissRequest=onClose,title={Text("Search SchoolDB")},text={
        Column(Modifier.fillMaxWidth().heightIn(max=450.dp).verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(8.dp)){
            OutlinedTextField(query,{query=it.take(80)},label={Text("Name, admission no. or ticket")},singleLine=true)
            if(busy)LinearProgressIndicator(Modifier.fillMaxWidth())
            if(error.isNotBlank())Text(error,color=MaterialTheme.colorScheme.error)
            if(!busy&&query.trim().length>=2&&items.isEmpty()&&error.isBlank())Text("No matching records.")
            items.forEach { item ->
                val type=item.optString("type")
                OutlinedButton(onClick={onSelect(type,item.optString("id"),if(type=="Admission")item.optString("description").substringBefore(" · ")else item.optString("title"))},modifier=Modifier.fillMaxWidth()){
                    Column(Modifier.fillMaxWidth()){Text(item.optString("title"),style=MaterialTheme.typography.titleSmall);Text(type+" · "+item.optString("description"),style=MaterialTheme.typography.bodySmall)}
                }
            }
        }
    },confirmButton={TextButton(onClick=onClose){Text("Close")}})
}

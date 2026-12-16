package com.schooldb.mobile.admin

import com.schooldb.mobile.ui.WorkspaceFilterChip

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.horizontalScroll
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

import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.X

@Composable
internal fun AdminGlobalSearchDialog(
    allowedTypes: Set<String> = setOf("Student", "Admission", "Query"),
    onClose: () -> Unit,
    onSelect: (String, String, String) -> Unit,
) {
    var query by remember { mutableStateOf("") }
    var items by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    var error by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var category by remember { mutableStateOf("All") }
    val categories = remember(allowedTypes) {
        listOf("All") + listOf("Student", "Admission", "Query").filter { it in allowedTypes }
    }
    LaunchedEffect(query, allowedTypes) {
        items=emptyList();error="";busy=false
        if(query.trim().length<2)return@LaunchedEffect
        busy=true
        try {
            delay(350)
            val result=withContext(Dispatchers.IO){AuthenticatedApiClient().get("api/v1/search?mode=mobile&q="+URLEncoder.encode(query.trim(),"UTF-8"))}
            val rows=result.optJSONArray("items")
            items=if(rows==null)emptyList() else (0 until rows.length()).mapNotNull{rows.optJSONObject(it)}.filter{it.optString("type") in allowedTypes}
        }catch(cancel:CancellationException){throw cancel}
        catch(e:Exception){error=e.message?:"Search unavailable."}
        finally{busy=false}
    }
    AlertDialog(onDismissRequest=onClose,title={Text("Search SchoolDB")},text={
        Column(Modifier.fillMaxWidth().heightIn(max=450.dp).verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(8.dp)){
            OutlinedTextField(
                value = query,
                onValueChange = { query = it.take(80) },
                label = { Text("Name, admission no. or ticket") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                trailingIcon = if (query.isNotEmpty()) {
                    { IconButton(onClick = { query = "" }) { Icon(Lucide.X, contentDescription = "Clear search", modifier = Modifier.size(18.dp)) } }
                } else null,
            )
            if (categories.size > 2) {
                Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(4.dp)){
                    categories.forEach { kind -> WorkspaceFilterChip(selected=category==kind,onClick={category=kind},label={Text(kind,style=MaterialTheme.typography.labelSmall)}) }
                }
            }
            val visibleItems=items.filter { category=="All" || it.optString("type")==category }
            if(busy)LinearProgressIndicator(Modifier.fillMaxWidth())
            if(error.isNotBlank())Text(error,color=MaterialTheme.colorScheme.error)
            if(!busy&&query.trim().length>=2&&visibleItems.isEmpty()&&error.isBlank())Text("No matching records.")
            if(!busy&&visibleItems.isNotEmpty()) Text("${visibleItems.size} matching records",style=MaterialTheme.typography.bodySmall)
            visibleItems.forEach { item ->
                val type=item.optString("type")
                OutlinedButton(onClick={onSelect(type,item.optString("id"),if(type=="Admission")item.optString("description").substringBefore(" · ")else item.optString("title"))},modifier=Modifier.fillMaxWidth()){
                    Column(Modifier.fillMaxWidth()){Text(item.optString("title"),style=MaterialTheme.typography.titleSmall);Text(type+" · "+item.optString("description"),style=MaterialTheme.typography.bodySmall)}
                }
            }
        }
    },confirmButton={TextButton(onClick=onClose){Text("Close")}})
}

package com.schooldb.mobile.admin

import androidx.compose.foundation.layout.*
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.FileProvider
import android.content.Intent
import java.io.File
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.schooldb.mobile.network.AuthenticatedApiClient
import com.schooldb.mobile.teacher.MobileContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.URLEncoder
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneOffset

private fun JSONObject.rows(key: String): List<JSONObject> = optJSONArray(key)?.let { array ->
    (0 until array.length()).mapNotNull { array.optJSONObject(it) }
}.orEmpty()
private fun JSONObject.string(key: String): String = if (isNull(key)) "" else optString(key)
private fun encoded(value: String) = URLEncoder.encode(value, "UTF-8")
private fun label(value: String) = value.replace('_', ' ').lowercase().replaceFirstChar { it.uppercase() }
private fun schoolTime(value: String): String? = runCatching {
    LocalDateTime.parse(value).atOffset(ZoneOffset.ofHoursMinutes(5,30)).toInstant().toString()
}.getOrNull()

@Composable
internal fun MobileAdmissionsScreen(school: MobileContext, onBack: () -> Unit, initialQuery: String = "") {
    val api = remember { AuthenticatedApiClient() }
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var data by remember { mutableStateOf<JSONObject?>(null) }
    var year by remember { mutableStateOf("") }
    var view by remember { mutableStateOf(if(initialQuery.isBlank()) "overview" else "applications") }
    var query by remember { mutableStateOf(initialQuery) }
    var submittedQuery by remember { mutableStateOf(initialQuery) }
    var page by remember { mutableIntStateOf(1) }
    var refresh by remember { mutableIntStateOf(0) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var message by remember { mutableStateOf("") }
    var editing by remember { mutableStateOf<String?>(null) }
    var selected by remember { mutableStateOf<JSONObject?>(null) }
    var selectedDocument by remember { mutableStateOf<JSONObject?>(null) }
    val admin = school.role in setOf("SUPER_ADMIN","SCHOOL_ADMIN")
    val manage = "ADMISSIONS" in school.staffManagedModules && data?.optBoolean("canManage") == true
    val years = data?.rows("years").orEmpty()
    val classes = data?.rows("classes").orEmpty()
    val staff = data?.rows("staff").orEmpty()
    val activeYear = years.find { it.string("id") == (year.ifBlank { data?.string("yearId").orEmpty() }) }
    val rows = data?.rows("rows").orEmpty()
    var admissionAlerts by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    LaunchedEffect(year, view, submittedQuery, page, refresh) {
        busy = true; error = ""; data = null
        try {
            data = withContext(Dispatchers.IO) {
                api.get("api/v1/admissions/mobile?view=${if(view in listOf("fees","calculator","guide","alerts")) "overview" else view}&year=${encoded(year)}&q=${encoded(submittedQuery)}&page=$page")
            }
            if (view == "alerts") admissionAlerts = withContext(Dispatchers.IO) {
                api.get("api/v1/notifications?schoolSlug=${encoded(school.schoolSlug)}").rows("items").filter { it.string("sourceType") in listOf("ADMISSION_EVENT","ADMISSION_REMINDER") }
            }
        } catch (cancel: CancellationException) { throw cancel }
        catch (e: Exception) { error = e.message ?: "Unable to load admissions." }
        finally { busy = false }
    }
    fun save(path: String, body: JSONObject, patch: Boolean = false) {
        if (busy) return
        scope.launch {
            busy = true; error = ""; message = ""
            try {
                withContext(Dispatchers.IO) { if (patch) api.patch(path, body) else api.post(path, body) }
                editing = null; selected = null; message = "Saved successfully."; refresh++
            } catch (cancel: CancellationException) { throw cancel }
            catch (e: Exception) { error = e.message ?: "Unable to save. Review and retry." }
            finally { busy = false }
        }
    }
    Column(Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            TextButton(onClick = onBack) { Text("Back") }
            TextButton(onClick = { refresh++ }, enabled = !busy) { Text("Refresh") }
        }
        Text("Admissions", style = MaterialTheme.typography.headlineSmall)
        Text(school.schoolName, style = MaterialTheme.typography.bodySmall)
        if (busy) LinearProgressIndicator(Modifier.fillMaxWidth())
        if (error.isNotBlank()) Text(error, color = MaterialTheme.colorScheme.error)
        if (message.isNotBlank()) Text(message, color = MaterialTheme.colorScheme.primary)
        val currentYear = year.ifBlank { data?.string("yearId").orEmpty() }
        if (!busy && years.isNotEmpty()) AdmissionChoice("Academic year", currentYear, years.map { it.string("id") to it.string("name") }) { year = it; page = 1 }
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            val tabs = listOf("overview" to "Overview","enquiries" to "Enquiries","applications" to "Applications","followups" to "Follow-ups","fees" to "Fees","calculator" to "Age calculator","guide" to "Guide") +
                if (admin) listOf("recovery" to "Recovery","parent-inbox" to "Parent inbox","alerts" to "Alerts") else emptyList()
            tabs.forEach { (key,name) -> FilterChip(selected = view == key, enabled = !busy, onClick = { view = key; page = 1; query = ""; submittedQuery = "" }, label = { Text(name) }) }
        }
        if (view in listOf("enquiries","applications","recovery","parent-inbox")) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(value=query,onValueChange={query=it},modifier=Modifier.weight(1f),label={Text("Search")},singleLine=true)
                TextButton(onClick={submittedQuery=query;page=1},enabled=!busy){Text("Search")}
            }
        }
        if (manage && view == "enquiries") Button(onClick={selected=null;editing="new"},enabled=!busy&&currentYear.isNotBlank()) { Text("New enquiry") }
        if (data != null && currentYear.isBlank()) Text("Ask an administrator to enable an admissions year.")
        LazyColumn(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(10.dp)) {
            if (view == "overview") {
                item {
                    Text("Admissions overview",style=MaterialTheme.typography.titleMedium)
                    if (admin) {
                        val counts=data?.optJSONObject("counts")
                        listOf("enquiries","applications","closureReasons").forEach { kind ->
                            val group=counts?.optJSONObject(kind)
                            Text(label(kind),style=MaterialTheme.typography.titleSmall)
                            group?.keys()?.asSequence()?.forEach { key -> Text("${label(key)}: ${group?.optInt(key) ?: 0}") }
                        }
                        Text("Pending follow-ups: ${counts?.optInt("pendingFollowups")?:0}")
                    } else Text("Use Enquiries, Applications and Follow-ups to manage assigned work.")
                }
            } else if (view == "fees") {
                items(classes) { cls ->
                    val fee=activeYear?.optJSONObject("planning")?.optJSONObject(cls.string("id"))
                    ElevatedCard(Modifier.fillMaxWidth()) { Column(Modifier.padding(14.dp)) {
                        Text(cls.string("name"),style=MaterialTheme.typography.titleMedium)
                        Text("Term fee: "+(fee?.takeIf{it.has("termFee")}?.optString("termFee")?.let{"₹"+it}?:"Not configured"))
                        Text("Annual fees: "+(fee?.takeIf{it.has("annualFees")}?.optString("annualFees")?.let{"₹"+it}?:"Not configured"))
                    } }
                }
            } else if (view == "calculator") {
                item { AdmissionAgeCalculator(activeYear,classes) }
            } else if (view == "guide") {
                item { Text("Admissions workflow",style=MaterialTheme.typography.titleMedium); Text("1. Choose an enabled academic year.\n2. Record enquiry and check age eligibility.\n3. Create application, arrange entrance and interview.\n4. Review documents and update status.\n5. Schedule parent follow-ups.\n6. Close unsuccessful enquiries with a reason. Administrators can restore them.") }
            } else if (view == "alerts") {
                items(admissionAlerts,key={it.string("id")}) { alert -> ElevatedCard(Modifier.fillMaxWidth()) { Column(Modifier.padding(14.dp)) { Text(alert.string("title"),style=MaterialTheme.typography.titleMedium); Text(alert.string("body")); if(!alert.optBoolean("read")) TextButton(enabled=!busy,onClick={save("api/v1/notifications",JSONObject().put("schoolSlug",school.schoolSlug).put("announcementId",alert.string("id")).put("read",true),true)}) { Text("Mark read") } } } }
                if(admissionAlerts.isEmpty()) item{Text("No recent admissions alerts.")}
            } else {
                if (rows.isEmpty() && !busy) item { Text("No records on this page.") }
                items(rows,key={it.string("id")}) { row ->
                    ElevatedCard(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(14.dp),verticalArrangement=Arrangement.spacedBy(5.dp)) {
                            Text(row.string("studentName").ifBlank { row.optJSONObject("enquiry")?.string("studentName") ?: row.optJSONObject("application")?.string("studentName") ?: "Follow-up" },style=MaterialTheme.typography.titleMedium)
                            Text(listOf(row.string("state"),row.string("status"),row.string("applicationNo"),row.optJSONObject("applyingClass")?.string("name").orEmpty()).filter{it.isNotBlank()}.joinToString(" · "))
                            if(row.string("parentName").isNotBlank()) Text("${row.string("parentName")} · ${row.string("mobile")}")
                            if(view=="applications") Text("Entrance: ${label(row.string("entranceStage"))} · Interview: ${label(row.string("interviewStage"))}")
                            if(view=="followups") {
                                Text("${row.string("assignedName")} · ${row.string("dueAt")}")
                                Text(row.string("note"))
                                if(row.string("completedAt").isNotBlank()) Text(label(row.string("outcome")))
                                else if(manage) TextButton(onClick={selected=row;editing="complete"}){Text("Complete follow-up")}
                            }
                            if(manage&&view=="enquiries"&&row.string("state")=="OPEN") {
                                Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                                    TextButton(onClick={selected=row;editing="application"}){Text("Create application")}
                                    TextButton(onClick={selected=row;editing="followup"}){Text("Follow-up")}
                                }
                            }
                            if(manage&&view=="enquiries"&&row.string("state")=="OPEN") TextButton(onClick={selected=row;editing="close"}) { Text("Close enquiry") }
                            if(view=="recovery") {
                                Text("Reason: "+row.string("closeReason").ifBlank{"Not recorded"}.let(::label))
                                Text("Closed by: "+row.string("closedByName").ifBlank{"Not recorded"})
                                Text(row.string("closedAt")); Text(row.string("closeRemarks"))
                            }
                            if(view=="applications") {
                                if(row.optBoolean("documentReviewRequired")) Text("Document verification required")
                                row.rows("documents").forEach { doc ->
                                    Text(doc.string("originalName")+" · "+label(doc.string("reviewStatus")))
                                    Row {
                                        TextButton(enabled=!busy,onClick={
                                            scope.launch {
                                                busy=true;error=""
                                                try {
                                                    val file=withContext(Dispatchers.IO){
                                                        val response=api.download("api/v1/admissions/"+row.string("id")+"/documents/"+doc.string("id"))
                                                        val directory=File(context.cacheDir,"document-previews").apply{mkdirs();listFiles()?.forEach{it.delete()}}
                                                        val filename=doc.string("originalName").replace(Regex("[^A-Za-z0-9._-]"),"_").take(100).ifBlank{"document"}
                                                        File(directory,doc.string("id")+"-"+filename).apply{writeBytes(response.bytes)} to response.contentType
                                                    }
                                                    val uri=FileProvider.getUriForFile(context,context.packageName+".files",file.first)
                                                    context.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri,file.second).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
                                                } catch(cancel:CancellationException){throw cancel}
                                                catch(e:Exception){error=e.message?:"Unable to open document."}
                                                finally{busy=false}
                                            }
                                        }){Text("Open")}
                                        if(admin&&manage)TextButton(enabled=!busy,onClick={selected=row;selectedDocument=doc;editing="document"}){Text("Review")}
                                    }
                                }
                            }
                            if(manage&&view=="applications") {
                                Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                                    TextButton(onClick={selected=row;editing="status"}){Text("Update status")}
                                    TextButton(onClick={selected=row;editing="stage"}){Text("Review stages")}
                                    TextButton(onClick={selected=row;editing="followup"}){Text("Follow-up")}
                                }
                            }
                            if(manage&&view=="recovery"&&admin) TextButton(onClick={selected=row;editing="reopen"}) { Text("Restore enquiry") }
                            if(manage&&view=="parent-inbox"&&admin) TextButton(onClick={selected=row;editing="accept"}) { Text("Accept enquiry") }
                        }
                    }
                }
                item {
                    Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween) {
                        TextButton(enabled=page>1&&!busy,onClick={page--}){Text("Previous")}
                        Text("Page $page")
                        TextButton(enabled=page*20<(data?.optInt("total")?:0)&&!busy,onClick={page++}){Text("Next")}
                    }
                }
            }
        }
    }
    editing?.let { action ->
        AdmissionActionDialog(action,selected,classes,staff,admin,busy,error,onDismiss={if(!busy)editing=null}) { body ->
            val id=selected?.string("id").orEmpty()
            when(action){
                "new" -> save("api/v1/admissions/intake",body.put("academicYearId",year.ifBlank{data?.string("yearId").orEmpty()}))
                "application" -> save("api/v1/admissions/intake/$id/application",body)
                "status" -> save("api/v1/admissions/$id",body,true)
                "stage" -> save("api/v1/admissions/$id/stages",body,true)
                "document" -> save("api/v1/admissions/$id/document-review",body.put("documentId",selectedDocument?.string("id").orEmpty()),true)
                "followup" -> save("api/v1/admissions/contact-tasks",body.put("targetId",id).put("target",if(view=="applications")"APPLICATION" else "ENQUIRY"))
                "complete" -> save("api/v1/admissions/contact-tasks",body.put("taskId",id))
                "reopen","accept","close" -> save("api/v1/admissions/intake/$id",body,true)
            }
        }
    }
}

@Composable
private fun AdmissionChoice(title:String, value:String, options:List<Pair<String,String>>, onChange:(String)->Unit) {
    var open by remember { mutableStateOf(false) }
    Box {
        OutlinedButton(onClick={open=true},modifier=Modifier.fillMaxWidth()){Text("$title: "+(options.find{it.first==value}?.second?:"Select"))}
        DropdownMenu(expanded=open,onDismissRequest={open=false}) {
            options.forEach{(id,name)->DropdownMenuItem(text={Text(name)},onClick={onChange(id);open=false})}
        }
    }
}

@Composable
private fun AdmissionAgeCalculator(year:JSONObject?,classes:List<JSONObject>) {
    var dob by remember { mutableStateOf("") }
    OutlinedTextField(value=dob,onValueChange={dob=it},label={Text("Date of birth (YYYY-MM-DD)")},singleLine=true)
    val policy=year?.optJSONObject("policy")
    val birth=runCatching{LocalDate.parse(dob)}.getOrNull()
    val cutoff=runCatching{LocalDate.parse(policy?.string("ageAsOfDate").orEmpty())}.getOrNull()
    if(birth!=null&&cutoff!=null&&!birth.isAfter(cutoff)){
        val months=(cutoff.year-birth.year)*12+cutoff.monthValue-birth.monthValue-(if(cutoff.dayOfMonth<birth.dayOfMonth)1 else 0)
        val anchor=birth.plusMonths(months.toLong())
        val days=java.time.temporal.ChronoUnit.DAYS.between(anchor,cutoff)
        Text("Age at cutoff $cutoff: ${months/12}y ${months%12}m ${days}d")
        val rules=policy?.optJSONObject("rules")
        val eligible=classes.filter{cls->rules?.optJSONObject(cls.string("id"))?.let{months in it.optInt("minMonths")..it.optInt("maxMonths")}==true}
        Text("Eligible classes: "+eligible.joinToString{it.string("name")}.ifBlank{"None configured or eligible"})
    }else Text("Enter a valid birth date. Eligibility requires the school's configured cutoff.")
}

@Composable
private fun AdmissionActionDialog(action:String,row:JSONObject?,classes:List<JSONObject>,staff:List<JSONObject>,admin:Boolean,busy:Boolean,error:String,onDismiss:()->Unit,onSave:(JSONObject)->Unit){
    var name by remember { mutableStateOf("") };var parent by remember { mutableStateOf("") };var mobile by remember { mutableStateOf("") }
    var dob by remember { mutableStateOf(row?.string("dob")?.take(10).orEmpty()) }
    var cls by remember { mutableStateOf("") };var option by remember { mutableStateOf("") };var note by remember { mutableStateOf("") }
    var stage by remember { mutableStateOf("ENTRANCE") };var whenText by remember { mutableStateOf("") };var member by remember { mutableStateOf("") }
    val validDate=runCatching{LocalDate.parse(dob)}.getOrNull()?.let{!it.isAfter(LocalDate.now())}==true
    val scheduled=schoolTime(whenText)
    val valid=when(action){
        "new"->name.trim().length>=2&&parent.trim().length>=2&&mobile.matches(Regex("[0-9]{10}"))&&cls.isNotBlank()&&(dob.isBlank()||validDate)
        "application"->validDate&&option.isNotBlank()
        "status","complete"->option.isNotBlank()
        "document"->option.isNotBlank()&&(option!="REJECTED"||note.isNotBlank())
        "close"->option.isNotBlank()&&(option!="OTHER"||note.isNotBlank())
        "stage"->option.isNotBlank()&&(option!="SCHEDULED"||(scheduled!=null&&member.isNotBlank()))
        "followup"->scheduled!=null&&member.isNotBlank()&&note.isNotBlank()
        else->true
    }
    AlertDialog(onDismissRequest=onDismiss,title={Text(label(action))},text={
        Column(Modifier.heightIn(max=420.dp).fillMaxWidth().verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(8.dp)){
            when(action){
                "new"->{
                    OutlinedTextField(name,{name=it},label={Text("Student name")});OutlinedTextField(parent,{parent=it},label={Text("Parent name")});OutlinedTextField(mobile,{mobile=it},label={Text("Mobile number")});AdmissionChoice("Class",cls,classes.map{it.string("id") to it.string("name")}){cls=it}
                    OutlinedTextField(dob,{dob=it},label={Text("DOB (optional, YYYY-MM-DD)")});OutlinedTextField(note,{note=it},label={Text("Notes")})
                }
                "application"->{OutlinedTextField(dob,{dob=it},label={Text("DOB (YYYY-MM-DD)")});AdmissionChoice("Gender",option,listOf("MALE","FEMALE","OTHER").map{it to label(it)}){option=it};Text("Age exceptions and signed undertakings must be reviewed on the web.")}
                "document"->{Text("Review the actual document before verifying it.");AdmissionChoice("Verification",option,listOf("PENDING","VERIFIED","REJECTED").map{it to label(it)}){option=it};OutlinedTextField(note,{note=it.take(500)},label={Text("Review note")})}
                "status"->{AdmissionChoice("Status",option,listOf("UNDER_REVIEW","APPROVED","WAITLISTED","REJECTED").map{it to label(it)}){option=it};OutlinedTextField(note,{note=it},label={Text("Note")})}
                "stage"->{AdmissionChoice("Stage",stage,listOf("ENTRANCE","INTERVIEW").map{it to label(it)}){stage=it};AdmissionChoice("Status",option,(listOf("PENDING","SCHEDULED","PASSED","FAILED")+(if(admin)listOf("NOT_REQUIRED")else emptyList())).map{it to label(it)}){option=it};if(option=="SCHEDULED"){OutlinedTextField(whenText,{whenText=it},label={Text("IST date/time (YYYY-MM-DDTHH:MM)")});AdmissionChoice("Staff",member,staff.map{it.string("id") to it.string("name")}){member=it}}}
                "followup"->{AdmissionChoice("Staff",member,staff.filter{it.string("role")!="TEACHER"}.map{it.string("id") to it.string("name")}){member=it};OutlinedTextField(whenText,{whenText=it},label={Text("IST date/time (YYYY-MM-DDTHH:MM)")});OutlinedTextField(note,{note=it},label={Text("Follow-up note")})}
                "close"->{AdmissionChoice("Closure reason",option,listOf("NOT_INTERESTED","JOINED_ANOTHER_SCHOOL","NO_RESPONSE","NOT_ELIGIBLE","FEES_OR_AFFORDABILITY","DISTANCE_OR_TRANSPORT","SEATS_UNAVAILABLE","DUPLICATE","OTHER").map{it to label(it)}){option=it};OutlinedTextField(note,{note=it},label={Text("Remarks")});Text("Pending follow-ups will be cancelled. An administrator can restore this enquiry.")}
                "complete"->{AdmissionChoice("Outcome",option,listOf("INTERESTED","CALL_BACK","NO_RESPONSE","NOT_INTERESTED","OTHER").map{it to label(it)}){option=it};OutlinedTextField(note,{note=it},label={Text("Completion note")})}
                else->Text("Confirm this enquiry action?")
            }
            if(error.isNotBlank()) Text(error,color=MaterialTheme.colorScheme.error)
        }
    },confirmButton={Button(enabled=valid&&!busy,onClick={
        val body=when(action){
            "new"->JSONObject().put("classId",cls).put("studentName",name.trim()).put("parentName",parent.trim()).put("mobile",mobile).put("dob",if(dob.isBlank())JSONObject.NULL else dob).put("source","WALK_IN").put("notes",note)
            "application"->JSONObject().put("gender",option).put("dob",dob)
            "document"->JSONObject().put("action","REVIEW").put("status",option).put("note",note)
            "status"->JSONObject().put("status",option).put("note",note)
            "stage"->JSONObject().put("stage",stage).put("status",option).put("scheduledAt",if(option=="SCHEDULED")scheduled else JSONObject.NULL).put("assignedMemberId",if(option=="SCHEDULED")member else JSONObject.NULL)
            "followup"->JSONObject().put("action","CREATE").put("assignedMemberId",member).put("dueAt",scheduled).put("note",note)
            "close"->JSONObject().put("action","CLOSE").put("reason",option).put("remarks",note)
            "complete"->JSONObject().put("action","COMPLETE").put("outcome",option).put("completionNote",note)
            else->JSONObject().put("action",action.uppercase())
        };onSave(body)
    }){Text(if(busy)"Saving…" else "Confirm")}},dismissButton={TextButton(onClick=onDismiss,enabled=!busy){Text("Cancel")}})
}

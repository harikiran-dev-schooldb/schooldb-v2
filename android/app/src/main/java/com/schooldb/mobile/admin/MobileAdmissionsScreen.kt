package com.schooldb.mobile.admin

import com.schooldb.mobile.ui.WorkspaceFilterChip


import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import com.composables.icons.lucide.ArrowRight
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.Plus
import com.composables.icons.lucide.RefreshCw
import com.composables.icons.lucide.Search
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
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
internal fun MobileAdmissionsScreen(school: MobileContext, onBack: () -> Unit, initialQuery: String = "", initialStatus: String = "") {
    val api = remember(school.schoolSlug) { AuthenticatedApiClient() }
    val haptic = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()
    var data by remember { mutableStateOf<JSONObject?>(null) }
    var year by rememberSaveable { mutableStateOf("") }
    var view by rememberSaveable(initialQuery) { mutableStateOf(if(initialQuery.isBlank() && initialStatus.isBlank()) "overview" else "applications") }
    var query by rememberSaveable(initialQuery) { mutableStateOf(initialQuery) }
    var submittedQuery by rememberSaveable(initialQuery) { mutableStateOf(initialQuery) }
    var page by rememberSaveable { mutableIntStateOf(1) }
    var applicationStatus by rememberSaveable(initialStatus) { mutableStateOf(initialStatus.ifBlank { "ALL" }) }
    var refresh by remember { mutableIntStateOf(0) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var message by remember { mutableStateOf("") }
    var editing by remember { mutableStateOf<String?>(null) }
    var selected by remember { mutableStateOf<JSONObject?>(null) }
    val admin = school.role in setOf("SUPER_ADMIN","SCHOOL_ADMIN")
    val manage = "ADMISSIONS" in school.staffManagedModules && data?.optBoolean("canManage") == true
    val years = data?.rows("years").orEmpty()
    val classes = data?.rows("classes").orEmpty()
    val staff = data?.rows("staff").orEmpty()
    val activeYear = years.find { it.string("id") == (year.ifBlank { data?.string("yearId").orEmpty() }) }
    val rows = data?.rows("rows").orEmpty()
    var admissionAlerts by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    LaunchedEffect(year, view, submittedQuery, applicationStatus, page, refresh) {
        busy = true; error = ""; data = null
        try {
            data = withContext(Dispatchers.IO) {
                api.get("api/v1/admissions/mobile?view=${if(view in listOf("fees","calculator","guide","alerts")) "overview" else view}&year=${encoded(year)}&q=${encoded(submittedQuery)}&status=${encoded(applicationStatus)}&page=$page")
            }
            if (view == "alerts") admissionAlerts = withContext(Dispatchers.IO) {
                api.get("api/v1/notifications?schoolSlug=${encoded(school.schoolSlug)}").rows("items").filter { it.string("sourceType") in listOf("ADMISSION_EVENT","ADMISSION_REMINDER","ADMISSION_STAFF_REMINDER","GOVERNANCE_ESCALATION") }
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
                val result=withContext(Dispatchers.IO) { if (patch) api.patch(path, body) else api.post(path, body) }
                editing = null; selected = null; message = if(result.optBoolean("approvalRequested")) "Submitted for independent approval." else "Saved successfully."; refresh++
            } catch (cancel: CancellationException) { throw cancel }
            catch (e: Exception) { error = e.message ?: "Unable to save. Review and retry." }
            finally { busy = false }
        }
    }
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        AdminPremiumPageHeader("Admissions", school.schoolName, onBack,
            actionIcon = Lucide.RefreshCw, actionDescription = "Refresh admissions", actionEnabled = !busy,
            onAction = { refresh++ })
        Column(Modifier.fillMaxSize().padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        if (busy) LinearProgressIndicator(Modifier.fillMaxWidth())
        if (error.isNotBlank()) Text(error, color = MaterialTheme.colorScheme.error)
        if (message.isNotBlank()) Text(message, color = MaterialTheme.colorScheme.primary)
        val currentYear = year.ifBlank { data?.string("yearId").orEmpty() }
        if (!busy && years.isNotEmpty()) AdmissionChoice("Academic year", currentYear, years.map { it.string("id") to it.string("name") }) { year = it; page = 1 }
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            val tabs = listOf("overview" to "Overview","enquiries" to "Enquiries","applications" to "Applications","followups" to "Follow-ups","fees" to "Fees","calculator" to "Age calculator","guide" to "Guide") +
                if (admin) listOf("recovery" to "Recovery","parent-inbox" to "Parent inbox","alerts" to "Alerts") else emptyList()
            tabs.forEach { (key,name) -> WorkspaceFilterChip(selected = view == key, enabled = !busy, onClick = {
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                view = key; page = 1; query = ""; submittedQuery = ""
            }, label = { Text(name) }) }
        }
        if (view in listOf("enquiries","applications","recovery","parent-inbox")) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = query,
                    onValueChange = { query = it },
                    modifier = Modifier.weight(1f),
                    label = { Text("Search") },
                    leadingIcon = { Icon(Lucide.Search, contentDescription = null, modifier = Modifier.size(18.dp)) },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = MaterialTheme.colorScheme.surface,
                        unfocusedContainerColor = MaterialTheme.colorScheme.surface,
                        focusedBorderColor = AdminWebIndigo,
                        unfocusedBorderColor = AdminWebBorder,
                    ),
                )
                TextButton(onClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                    submittedQuery = query; page = 1
                }, enabled = !busy) { Text("Search") }
            }
        }
        if (view == "applications") {
            AdmissionChoice("Application status", applicationStatus, listOf(
                "ALL" to "All applications", "NEEDS_REVIEW" to "Needs review", "SUBMITTED" to "Submitted",
                "UNDER_REVIEW" to "Under review", "APPROVED" to "Approved", "WAITLISTED" to "Waitlisted",
                "REJECTED" to "Rejected", "CONVERTED" to "Enrolled",
            )) { applicationStatus = it; page = 1 }
        }
        if (manage && view == "enquiries") Button(
            onClick = {
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                selected = null; editing = "new"
            },
            enabled = !busy && currentYear.isNotBlank(),
            shape = RoundedCornerShape(14.dp),
        ) {
            Icon(Lucide.Plus, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
            Text("New enquiry")
        }
        if (data != null && currentYear.isBlank()) Text("Ask an administrator to enable an admissions year.")
        LazyColumn(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(10.dp)) {
            if (view == "overview") {
                item {
                    Surface(
                        Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(20.dp),
                        color = MaterialTheme.colorScheme.surface,
                        shadowElevation = 2.dp,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                    ) {
                        Column(
                            Modifier
                                .fillMaxWidth()
                                .background(Brush.linearGradient(listOf(MaterialTheme.colorScheme.primaryContainer.copy(alpha = .35f), MaterialTheme.colorScheme.surface)))
                                .padding(18.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            AdminHeading("Admissions overview")
                            val counts = data?.optJSONObject("counts")
                            val applications = counts?.optJSONObject("applications")
                            if (admin && counts != null) {
                                val awaiting = (applications?.optInt("SUBMITTED") ?: 0) + (applications?.optInt("UNDER_REVIEW") ?: 0)
                                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                    AdminMetric("Needs review", awaiting.toString(), Modifier.weight(1f))
                                    AdminMetric("Follow-ups", counts.optInt("pendingFollowups").toString(), Modifier.weight(1f))
                                }
                                Button(
                                    onClick = {
                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                        applicationStatus = "NEEDS_REVIEW"; view = "applications"; page = 1
                                    },
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = RoundedCornerShape(14.dp),
                                ) {
                                    Text("Review applications")
                                    Spacer(Modifier.width(8.dp))
                                    Icon(Lucide.ArrowRight, contentDescription = null, modifier = Modifier.size(16.dp))
                                }
                                TextButton(
                                    onClick = {
                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                        view = "followups"; page = 1
                                    },
                                    modifier = Modifier.fillMaxWidth(),
                                ) { Text("Open follow-ups") }
                                AdminHeading("Application stages")
                                listOf("SUBMITTED", "UNDER_REVIEW", "APPROVED", "WAITLISTED", "REJECTED", "CONVERTED").chunked(2).forEach { stages ->
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        stages.forEach { stage ->
                                            Surface(
                                                onClick = {
                                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                                    applicationStatus = stage; view = "applications"; page = 1
                                                },
                                                modifier = Modifier.weight(1f),
                                                shape = RoundedCornerShape(16.dp),
                                                color = Color.White.copy(alpha = 0.92f),
                                                border = BorderStroke(1.dp, AdminWebBorder),
                                            ) {
                                                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                                    Text((applications?.optInt(stage) ?: 0).toString(), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                                                    Text(label(stage), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                                }
                                            }
                                        }
                                    }
                                }
                            } else if (!busy) {
                                Text("Open Enquiries, Applications or Follow-ups to review assigned work.")
                            }
                        }
                    }
                }
            } else if (view == "fees") {
                items(classes) { cls ->
                    val fee=activeYear?.optJSONObject("planning")?.optJSONObject(cls.string("id"))
                    AdminCard(Modifier.fillMaxWidth()) { Column(Modifier.padding(14.dp)) {
                        Text(cls.string("name"),style=MaterialTheme.typography.titleMedium)
                        Text("Term fee: "+(fee?.takeIf{it.has("termFee")}?.optString("termFee")?.let{"₹"+it}?:"Not configured"))
                        Text("Annual fees: "+(fee?.takeIf{it.has("annualFees")}?.optString("annualFees")?.let{"₹"+it}?:"Not configured"))
                    } }
                }
            } else if (view == "calculator") {
                item { AdminCard(Modifier.fillMaxWidth()) { Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) { AdmissionAgeCalculator(activeYear,classes) } } }
            } else if (view == "guide") {
                item { AdminCard(Modifier.fillMaxWidth()) { Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) { Text("Admissions workflow",style=MaterialTheme.typography.titleMedium,fontWeight=FontWeight.Bold); Text("1. Choose an enabled academic year.\n2. Record enquiry and check age eligibility.\n3. Create application, arrange entrance and interview.\n4. Review documents and update status.\n5. Schedule parent follow-ups.\n6. Close unsuccessful enquiries with a reason. Administrators can restore them.",style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant) } } }
            } else if (view == "alerts") {
                items(admissionAlerts,key={it.string("id")}) { alert -> AdminCard(Modifier.fillMaxWidth()) { Column(Modifier.padding(14.dp)) { Text(alert.string("title"),style=MaterialTheme.typography.titleMedium); Text(alert.string("body")); if(!alert.optBoolean("read")) TextButton(enabled=!busy,onClick={save("api/v1/notifications",JSONObject().put("schoolSlug",school.schoolSlug).put("announcementId",alert.string("id")).put("read",true),true)}) { Text("Mark read") } } } }
                if(admissionAlerts.isEmpty()) item{Text("No recent admissions alerts.")}
            } else {
                if (rows.isEmpty() && !busy) item { Text("No records on this page.") }
                items(rows,key={it.string("id")}) { row ->
                    AdminCard(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(14.dp),verticalArrangement=Arrangement.spacedBy(5.dp)) {
                            Text(row.string("studentName").ifBlank { row.optJSONObject("enquiry")?.string("studentName") ?: row.optJSONObject("application")?.string("studentName") ?: "Follow-up" },style=MaterialTheme.typography.titleMedium)
                            Text(listOf(row.string("state"),row.string("status"),row.string("applicationNo"),row.optJSONObject("applyingClass")?.string("name").orEmpty()).filter{it.isNotBlank()}.joinToString(" · "))
                            if(row.string("parentName").isNotBlank()) Text(row.string("parentName"))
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
                                    Text("Open the secure web workspace to inspect and verify documents.",style=MaterialTheme.typography.bodySmall)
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
    }
    editing?.let { action ->
        AdmissionActionDialog(action,selected,classes,staff,admin,busy,error,onDismiss={if(!busy)editing=null}) { body ->
            val id=selected?.string("id").orEmpty()
            when(action){
                "new" -> save("api/v1/admissions/intake",body.put("academicYearId",year.ifBlank{data?.string("yearId").orEmpty()}))
                "application" -> save("api/v1/admissions/intake/$id/application",body)
                "status" -> save("api/v1/admissions/$id",body,true)
                "stage" -> save("api/v1/admissions/$id/stages",body,true)
                "followup" -> save("api/v1/admissions/contact-tasks",body.put("targetId",id).put("target",if(view=="applications")"APPLICATION" else "ENQUIRY"))
                "complete" -> save("api/v1/admissions/contact-tasks",body.put("taskId",id))
                "reopen","accept","close" -> save("api/v1/admissions/intake/$id",body,true)
            }
        }
    }
}

@Composable
private fun AdmissionChoice(title:String, value:String, options:List<Pair<String,String>>, onChange:(String)->Unit) {
    com.schooldb.mobile.ui.WorkspaceOptionPicker(
        label = title, value = value, options = options, onSelect = onChange,
        placeholder = "Select",
    )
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
        Text("Estimated age at cutoff $cutoff: ${months/12}y ${months%12}m ${days}d")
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

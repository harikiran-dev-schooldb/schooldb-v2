import test from "node:test";
import assert from "node:assert/strict";
import {summarizeReviewChecks,type ActionSignal} from "../src/features/unified-operations/core.ts";
import {unifiedPermissions,type UnifiedActor} from "../src/features/unified-operations/access-policy.ts";
test("review coverage distinguishes clear, positive and unavailable checks",()=>{
 const signal=(key:string,count:number|null,severity:ActionSignal["severity"]):ActionSignal=>({key,label:key,count,severity,route:"students",description:""});
 assert.deepEqual(summarizeReviewChecks([signal("clear",0,"urgent"),signal("unavailable",null,"urgent"),signal("attendance",3,"attention"),signal("integrity",1,"urgent")]),{checked:4,clear:1,attention:2,urgent:1,unavailable:1});
});
test("new integrity and attendance checks retain role and school route gates",()=>{
 const actor:UnifiedActor={schoolId:"school",role:"SCHOOL_ADMIN",customPermissionsEnabled:false,permissions:[],school:{slug:"school",routeAccessRestricted:false,allowedRoutes:[]}};
 assert.equal(unifiedPermissions(actor).attendance,true);
 assert.equal(unifiedPermissions({...actor,role:"TEACHER"}).examIntegrity,false);
 assert.equal(unifiedPermissions({...actor,school:{...actor.school,routeAccessRestricted:true,allowedRoutes:["dashboard"]}}).enrollmentIntegrity,false);
 assert.equal(unifiedPermissions({...actor,role:"TEACHER",customPermissionsEnabled:true}).attendance,false);
});

import {buildFamilyAgenda} from "../src/features/unified-operations/family-agenda.ts";
import {schoolActionWindow,listFollowUpsSchema} from "../src/features/student-follow-ups/student-follow-up.ts";
test("action window includes overdue and seven days across IST day boundary",()=>{
 assert.equal(schoolActionWindow(new Date("2026-12-11T18:31:00Z")).lt.toISOString(),"2026-12-19T00:00:00.000Z");
 assert.equal(listFollowUpsSchema.parse({scope:"action"}).scope,"action");
});
test("family agenda summarizes all dated-today items and parent-only deduplicated overdue fees",()=>{
 const fee={id:"fee",title:"Term fee",date:new Date("2026-12-10"),kind:"FEE" as const};
 const exams=Array.from({length:25},(_,i)=>({id:String(i),title:"Exam",date:new Date("2026-12-12"),kind:"EXAM" as const}));
 const now=new Date("2026-12-12T00:00:00Z");
 const parent=buildFamilyAgenda([...exams,fee,fee],true,now);
 assert.equal(parent.dueToday,25);assert.equal(parent.overdueFees,1);assert.equal(parent.items.length,20);
 assert.equal(buildFamilyAgenda([fee],false,now).overdueFees,0);
});

import {parseImportCsv,validImportRows,parseImportDate,safeCsvCell} from "../src/features/bulk/admin-import-core.ts";
import {canAccessAdminImport} from "../src/features/bulk/admin-import-access.ts";
test("migration CSV preserves identifiers, quoted commas and multiline text and rejects truncated records",()=>{
 assert.deepEqual(parseImportCsv('\uFEFFID,Description\r\n001,"Two, lines\ncontinued"',["id","description"]),[{id:"001",description:"Two, lines\ncontinued"}]);
 assert.throws(()=>parseImportCsv("id,description\n001",["id","description"]));
 assert.throws(()=>parseImportCsv('id,description\n001,"bad"x',["id","description"]));
 assert.throws(()=>parseImportCsv("id,ID\n001,002",["id"]));
 assert.throws(()=>parseImportCsv("id\n"+Array.from({length:1001},(_,i)=>String(i)).join("\n"),["id"]));
});
test("bulk import rejects malformed payloads and invalid dates and escapes formula downloads",()=>{
 assert.equal(validImportRows([{id:"001"}]),true);assert.equal(validImportRows([null]),false);assert.equal(validImportRows([{id:1}]),false);assert.equal(validImportRows(Array.from({length:1001},()=>({id:"a"}))),false);
 assert.equal(parseImportDate("2026-02-30"),null);assert.equal(parseImportDate("2026-99-99"),null);assert.equal(parseImportDate("2024-02-29")?.toISOString().slice(0,10),"2024-02-29");
 assert.equal(safeCsvCell("=1+1"),"'=1+1");assert.equal(safeCsvCell("-100"),"-100");
});
test("bulk admin imports and history honor package route access",()=>{
 const admin:UnifiedActor={schoolId:"school",role:"SCHOOL_ADMIN",customPermissionsEnabled:false,permissions:[],school:{slug:"school",routeAccessRestricted:true,allowedRoutes:["bulk-operations/admin/inventory"]}};
 assert.equal(canAccessAdminImport(admin,"inventory",true),true);assert.equal(canAccessAdminImport(admin,"expenses",false),false);assert.equal(canAccessAdminImport({...admin,role:"TEACHER"},"inventory",true),false);assert.equal(canAccessAdminImport(admin,"constructor",true),false);
});

import test from "node:test";
import assert from "node:assert/strict";
import { automationClaimAvailable, automationDue, automationDateCutoff, candidateThresholdMet, automationDedupeKey } from "../src/features/automation/core.ts";
import { prioritizeSignals, schoolDay, type ActionSignal } from "../src/features/unified-operations/core.ts";
import { buildFamilyAgenda } from "../src/features/unified-operations/family-agenda.ts";
import { unifiedPermissions, type UnifiedActor } from "../src/features/unified-operations/access-policy.ts";

test("paused, disabled, leased and exhausted actions cannot be claimed",()=>{
  const now=new Date("2026-12-12T02:45:00Z");
  const action={enabled:true,paused:false,attempts:0,maxRetries:3,nextAttemptAt:now,status:"QUEUED"};
  assert.equal(automationClaimAvailable(action,now),true);
  for(const patch of [{paused:true},{enabled:false},{attempts:3},{nextAttemptAt:new Date(now.getTime()+1)},{status:"PENDING_APPROVAL"},{status:"DELIVERED"}])assert.equal(automationClaimAvailable({...action,...patch},now),false);
});
test("daily automation honors IST date, earliest hour and minimum count",()=>{
  const now=new Date("2026-12-12T02:45:00Z");
  assert.equal(automationDue(null,8,now),true);
  assert.equal(automationDue(null,9,now),false);
  assert.equal(automationDue(new Date("2026-12-11T19:00:00Z"),8,now),false);
  assert.equal(automationDateCutoff(now,7).toISOString(),"2026-12-05T00:00:00.000Z");
  assert.equal(candidateThresholdMet(4,5),false);assert.equal(candidateThresholdMet(5,5),true);
});
test("dedupe keys separate recipients, rules and days",()=>{
  const input={ruleId:"rule",date:"2026-12-12",entityId:"entity",channel:"EMAIL",recipientId:"parent"};
  for(const patch of [{ruleId:"different"},{date:"2026-12-13"},{recipientId:"other"},{channel:"PUSH"}])assert.notEqual(automationDedupeKey(input),automationDedupeKey({...input,...patch}));
});
test("action priorities retain unavailable evidence without counting it as zero",()=>{
  const sample=(key:string,count:number|null,severity:ActionSignal["severity"]):ActionSignal=>({key,count,severity,label:key,description:"",route:"dashboard"});
  assert.deepEqual(prioritizeSignals([sample("zero",0,"urgent"),sample("routine",20,"routine"),sample("missing",null,"urgent"),sample("urgent",1,"urgent")]).map(s=>s.key),["urgent","missing","routine"]);
});
test("seven-day agenda uses IST day, deduplicates and excludes fee deadlines for students",()=>{
  const now=new Date("2026-12-11T18:31:00Z");
  const entry=(id:string,day:string,kind:"HOMEWORK"|"EXAM"|"EVENT"|"FEE")=>({id,title:id,date:new Date(day+"T00:00:00Z"),kind});
  const rows=[entry("past","2026-12-11","HOMEWORK"),entry("end","2026-12-18","EVENT"),entry("outside","2026-12-19","EXAM"),entry("fee","2026-12-12","FEE"),entry("exam","2026-12-12","EXAM"),entry("exam","2026-12-12","EXAM")];
  assert.equal(schoolDay(now),"2026-12-12");
  assert.deepEqual(buildFamilyAgenda(rows,false,now).items.map(x=>x.id),["EXAM:exam","EVENT:end"]);
  assert.deepEqual(buildFamilyAgenda(rows,true,now).items.map(x=>x.id),["EXAM:exam","FEE:fee","EVENT:end"]);
  assert.equal(buildFamilyAgenda(Array.from({length:25},(_,i)=>entry(String(i),"2026-12-12","EVENT")),true,now).items.length,20);
});
test("unified overview respects module, school and role gates",()=>{
  const actor:UnifiedActor={schoolId:"a",role:"SCHOOL_ADMIN",customPermissionsEnabled:false,permissions:[],school:{slug:"a",routeAccessRestricted:false,allowedRoutes:[]}};
  assert.equal(unifiedPermissions(actor).academic,true);
  assert.equal(unifiedPermissions({...actor,role:"TEACHER"}).finance,false);
  assert.equal(unifiedPermissions({...actor,role:"ACCOUNTANT"}).academic,false);
  assert.equal(unifiedPermissions({...actor,role:"ACCOUNTANT",customPermissionsEnabled:true,permissions:[]}).finance,false);
  assert.equal(unifiedPermissions({...actor,school:{...actor.school,routeAccessRestricted:true,allowedRoutes:["dashboard"]}}).automation,false);
});

import assert from "node:assert/strict";
import test from "node:test";
import {isPlatformOwner,selectedModules,provisionRoutes,parsePaise,calendarDate,renewalDays,renewalThreshold,canTransitionDocument} from "../src/lib/business-policy.ts";
import {isPublicPath} from "../src/lib/tenant-context.ts";
import {classifyApiRequestPath} from "../src/lib/staff-permissions.ts";

test("owner access requires explicit Clerk identity and active super administrator membership",()=>{
 assert.equal(isPlatformOwner("user_a","user_a,user_b",true),true);
 assert.equal(isPlatformOwner("user_a","user_a,user_b",false),false);
 assert.equal(isPlatformOwner("user_other","user_a,user_b",true),false);
 assert.equal(isPlatformOwner("user_a",undefined,true),false);
 assert.equal(isPlatformOwner(null,"user_a",true),false);
});
test("commercial arithmetic uses integer paise and rejects malformed amounts",()=>{
 assert.equal(parsePaise("100.05"),10005);
 assert.equal(parsePaise("0.1"),10);
 for(const bad of ["-1","1.001","1e5","Infinity","99999999"])assert.throws(()=>parsePaise(bad));
});
test("trial provisioning enables only requested modules and baseline settings",()=>{
 assert.deepEqual(selectedModules(["ADMISSIONS","SUPPORT","ADMISSIONS"]),["ADMISSIONS","SUPPORT"]);
 assert.throws(()=>selectedModules(["UNKNOWN"]));
 const routes=provisionRoutes(["ADMISSIONS","SUPPORT"]);
 assert.ok(routes.includes("admissions"));
 assert.ok(routes.includes("queries"));
 assert.ok(!routes.includes("fees/payments"));
 assert.ok(!routes.includes("students"));
});
test("calendar dates and Indian renewal thresholds",()=>{
 assert.throws(()=>calendarDate("2026-02-30"));
 assert.equal(calendarDate("2028-02-29").toISOString(),"2028-02-29T00:00:00.000Z");
 assert.equal(renewalDays(calendarDate("2026-12-07"),new Date("2026-11-29T19:00:00Z")),7);
 for(const [days,threshold] of [[31,null],[30,30],[15,30],[14,14],[7,7],[0,0],[-1,-1]] as const)assert.equal(renewalThreshold(days),threshold);
});
test("invoice and quote transitions cannot bypass issue or acceptance",()=>{
 assert.equal(canTransitionDocument("QUOTE","DRAFT","ACCEPTED"),false);
 assert.equal(canTransitionDocument("QUOTE","ISSUED","ACCEPTED"),true);
 assert.equal(canTransitionDocument("INVOICE","DRAFT","PAID"),false);
 assert.equal(canTransitionDocument("INVOICE","ISSUED","PAID"),true);
 assert.equal(canTransitionDocument("INVOICE","PAID","VOID"),false);
});
test("public intake is narrowly allowed without exposing business console",()=>{
 assert.equal(isPublicPath("/api/v1/public/business/enquiry"),true);
 assert.equal(classifyApiRequestPath("/api/v1/public/business/enquiry"),"PUBLIC");
 assert.equal(isPublicPath("/api/v1/public/business/leads"),false);
 assert.equal(isPublicPath("/marketing/business"),false);
 assert.equal(isPublicPath("/marketing/business/documents/private"),false);
 assert.equal(isPublicPath("/marketing/demo"),true);
 assert.equal(isPublicPath("/marketing"),true);
 assert.equal(isPublicPath("/marketing/"),true);
 assert.equal(isPublicPath("/marketing/demo/"),true);
 assert.equal(isPublicPath("/marketing/business/"),false);
 assert.equal(isPublicPath("/marketing/business/documents/private/"),false);
 assert.equal(isPublicPath("/marketing/demo/private"),false);
 assert.equal(isPublicPath("/marketing/unknown"),false);
});

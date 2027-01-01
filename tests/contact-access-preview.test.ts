import assert from "node:assert/strict";
import test from "node:test";
import { contactPrivacyBoundaryActive, redactContactPhones, redactContactPhonesDeep } from "../src/features/contact-access/preview.ts";
import { readFileSync } from "node:fs";
const source = (path: string) => readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("contact masking never changes original phone values",()=>{
  const input={id:"s",phone:"1234567890",fatherPhone:"0987654321",motherPhone:"1122334455",guardianPhone:"3344556677",alternatePhone:"9988776655",name:"Student"};
  assert.deepEqual(redactContactPhones(input),{id:"s",phone:null,fatherPhone:null,motherPhone:null,guardianPhone:null,alternatePhone:null,name:"Student"});
  assert.equal(input.phone,"1234567890");
});
test("enforced contact projection masks email and postal/module fields without mutating sources or workflow state", () => {
  const birthday = new Date("2012-01-01");
  const source = { state: "OPEN", student: { id: "student", phone: "private", email: "private@example.invalid", address: "private", city: "private", state: "private", fatherEmail: "private@example.invalid", dob: birthday }, transport: { driverPhone: "private", attendantPhone: "private" } };
  const safe = redactContactPhonesDeep(source);
  assert.equal(safe.state, "OPEN"); assert.equal(safe.student.state, null); assert.equal(safe.student.email, null);
  assert.equal(safe.student.address, null); assert.equal(safe.student.city, null); assert.equal(safe.student.fatherEmail, null);
  assert.equal(safe.transport.driverPhone, null); assert.equal(safe.student.dob, birthday);
  assert.equal(source.student.email, "private@example.invalid");
});
test("preview is explicitly disabled in production",()=>assert.match(source("src/features/contact-access/preview.ts"),/process.env.NODE_ENV !== "production"/));
test("Android refuses contact cache and offline queue and clears v3",()=>{
  const client=source("android/app/src/main/java/com/schooldb/mobile/network/AuthenticatedApiClient.kt");
  const cache=source("android/app/src/main/java/com/schooldb/mobile/network/ApiResponseCache.kt");
  assert.match(client,/if \(isContactSensitivePath\(path\)/);
  assert.match(client,/if \(isPrivateContactPath\(path\)\s*(?:\|\||\))/);
  assert.match(cache,/schooldb_api_cache_v3"\).deleteRecursively/);
  assert.match(cache,/containsContactValue\(payload\)/);
});

test("staff directory paging is bounded and tenant scoped",()=>{
  const service=source("src/features/contact-access/service.ts");
  assert.match(service,/schoolId: member.schoolId, isActive: true, id: \{ not: member.id \}/);
  assert.match(service,/skip: staffQuery.page \* staffPageSize, take: staffPageSize \+ 1/);
  assert.match(service,/isPrincipal \? tx.membership.findMany\(\{ where: staffWhere/);
  assert.match(service,/staffMembers.slice\(0, staffPageSize\).filter\(isContactRequester\)/);
});

test("unmediated bulk student contact exports are blocked by the school privacy boundary before querying", () => {
  for (const [path, guard, query] of [
    ["src/app/api/v1/reports/[schoolSlug]/students/route.ts", "studentContactReadRestricted(tenant)", "prisma.student.findMany"],
    ["src/features/students/services/student-comprehensive-report.service.ts", "contactPrivacyEnforced(schoolId)", "prisma.student.findFirst"],
    ["src/app/api/v1/system/export/route.ts", "studentContactReadRestricted(membership)", "prisma.student.findMany"],
  ]) {
    const code = source(path);
    assert.ok(code.includes(guard), path);
    assert.ok(code.indexOf(guard) < code.indexOf(query), path);
    assert.match(code, /unavailable while contact privacy is enforced/);
  }
});
test("support roster search excludes phone predicates behind the privacy boundary", () => {
  const code = source("src/app/api/v1/support/students/route.ts");
  assert.match(code, /privacyEnforced \? \[\] : \[/);
  const guarded = code.slice(code.indexOf("privacyEnforced ? [] : ["));
  for (const field of ["phone", "alternatePhone", "fatherPhone", "motherPhone", "guardianPhone"]) {
    assert.ok(guarded.indexOf(field + ": { contains: q") >= 0);
    assert.ok(guarded.indexOf(field + ": { contains: q") < guarded.indexOf("]),"));
  }
});
test("legacy reveal selects only the authorized requested phone column", () => {
  const code = source("src/features/contact-access/service.ts");
  const start = code.indexOf("const row = await tx.student.findFirst");
  assert.ok(start > code.indexOf('if (decision !== "ALLOWED")'));
  const query = code.slice(start, code.indexOf("const phone = ", start));
  for (const field of ["phone", "alternatePhone", "fatherPhone", "motherPhone", "guardianPhone"]) {
    assert.ok(query.includes(field + ': input.field === "' + field + '"'));
  }
});

test("compliance privacy boundary masks student phone responses and preserves masked update values", () => {
  const code = source("src/features/compliance/service.ts");
  assert.ok(code.includes("profile: contactPrivacyPreview ? redactContactPhones(enrollment.student) : enrollment.student"));
  assert.ok(code.includes("student: contactPrivacyPreview ? redactContactPhones(updated) : updated"));
  assert.ok(code.indexOf("delete profile[field]") < code.indexOf("const data: Prisma.StudentUpdateInput"));
  assert.ok(code.includes("...profile,"));
  assert.ok(code.includes('notice.channel === "WHATSAPP" ? null'));
  assert.ok(code.includes('await contactPrivacyEnforced(input.actor.schoolId) && input.channel === "WHATSAPP"'));
});
test("bulk student write paths fail closed behind the privacy boundary before parsing or reading data", () => {
  const code = source("src/features/students/services/student-bulk.service.ts");
  for (const method of ["updateFields", "import"]) {
    const start = code.indexOf("async " + method + "(");
    assert.ok(start >= 0);
    assert.ok(code.slice(start, start + 500).includes("if (await contactPrivacyEnforced(schoolId)) throw new ApiError(403"));
  }
});

test("production policy, activation and emergency hold each fail closed", () => {
  assert.equal(contactPrivacyBoundaryActive({ previewEnabled: false, privacyMode: "STANDARD" }), false);
  assert.equal(contactPrivacyBoundaryActive({ previewEnabled: true, privacyMode: "STANDARD" }), true);
  assert.equal(contactPrivacyBoundaryActive({ previewEnabled: false, privacyMode: "SCHOOL_ENCRYPTED" }), true);
  assert.equal(contactPrivacyBoundaryActive({ previewEnabled: false, privacyMode: "NO_COLLECTION" }), true);
  assert.equal(contactPrivacyBoundaryActive({ previewEnabled: false, privacyMode: "STANDARD", productionEnabled: true }), true);
  assert.equal(contactPrivacyBoundaryActive({ previewEnabled: false, privacyMode: "STANDARD", rolloutState: "EMERGENCY_PROTECTION_HOLD" }), true);
});
test("legacy reveal denies inactive students and bounds finite grant display time", () => {
  const code = source("src/features/contact-access/service.ts");
  assert.ok(code.indexOf('if (!student || student.status !== "ACTIVE")') < code.indexOf("const row = await tx.student.findFirst"));
  assert.ok(code.includes("Math.min(30, Math.floor((grant.expiresAt.getTime() - Date.now()) / 1000))"));
  assert.ok(code.includes("if (hideAfterSeconds < 1)"));
});

test("both preview clients honor the server reveal interval and subtract elapsed request time", () => {
  const web = source("src/features/contact-access/ContactAccessWorkspace.tsx");
  const android = source("android/app/src/main/java/com/schooldb/mobile/privacy/ContactDeliveryClient.kt") + source("android/app/src/main/java/com/schooldb/mobile/privacy/ContactAccessPreviewPanel.kt");
  assert.ok(web.includes("performance.now()-startedAt"));
  assert.ok(web.includes("setTimeout(clear,remainingMs)"));
  assert.ok(web.includes("remainingMs<=0||document.hidden||!document.hasFocus()"));
  assert.ok(android.includes('optInt("hideAfterSeconds", 0)'));
  assert.ok(android.includes("elapsedRealtime() - started"));
  assert.ok(android.includes("delay(remainingMs)"));
  assert.ok(android.includes("Lifecycle.State.RESUMED"));
});
test("historical audit summaries and exports use privacy-safe projections", () => {
  const service = source("src/features/audit-logs/service.ts");
  const route = source("src/app/[schoolSlug]/(app)/audit-logs/export/route.ts");
  assert.match(service, /logs\.map\(privacySafeAuditRow\)/);
  assert.match(route, /rows\.map\(privacySafeAuditRow\)/);
  assert.doesNotMatch(route, /rows: rows/);
});

test("student activity history is restored through a privacy-safe projection", () => {
  const code = source("src/app/api/v1/students/[id]/activity/route.ts");
  assert.match(code, /\.map\(privacySafeStudentActivity\)/);
  assert.doesNotMatch(code, /metadata:/);
});
test("Android student detail masks before deduplication and avoids phone-only parent presence in preview", () => {
  const code = source("src/app/api/v1/mobile/admin/students/[studentId]/route.ts");
  for (const field of ["fatherPhone", "motherPhone", "guardianPhone"]) {
    assert.ok(code.includes("(!preview && student." + field + ")"));
  }
  assert.match(code, /\.map\(parent => preview \? redactContactPhones\(parent\) : parent\)\.filter\(/);
});
test("public school logo storage failures have a fixed non-cacheable response", () => {
  const code = source("src/app/api/v1/public/schools/[schoolSlug]/logo/route.ts");
  assert.match(code, /catch \{[\s\S]*?ApiResponse.error\("School logo temporarily unavailable.", 503\)/);
  assert.match(source("src/lib/response.ts"), /"Cache-Control": "private, no-store"/);
});


test("emergency hold history keeps legacy contacts masked during recovery", () => {
  for (const rolloutState of ["PRIVACY_PREPARATION", "SYNTHETIC_TESTING", "MIGRATION_VERIFICATION", "RESTRICTED_PILOT", "PRODUCTION_READINESS"]) {
    assert.equal(contactPrivacyBoundaryActive({ previewEnabled: false, privacyMode: "STANDARD", productionEnabled: false, rolloutState, emergencyHoldRecorded: true }), true);
  }
  assert.equal(contactPrivacyBoundaryActive({ previewEnabled: false, privacyMode: "STANDARD", rolloutState: "PRIVACY_PREPARATION", emergencyHoldRecorded: false }), false);
  const code = source("src/features/contact-access/enforcement.ts");
  assert.match(code, /where: \{ schoolId, toState: "EMERGENCY_PROTECTION_HOLD" \}/);
  assert.match(code, /emergencyHoldRecorded: emergencyHold !== null/);
});

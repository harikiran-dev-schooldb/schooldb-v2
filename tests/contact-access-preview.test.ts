import assert from "node:assert/strict";
import test from "node:test";
import { redactContactPhones } from "../src/features/contact-access/preview.ts";
import { readFileSync } from "node:fs";
const source = (path: string) => readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("contact masking never changes original phone values",()=>{
  const input={id:"s",phone:"1234567890",fatherPhone:"0987654321",motherPhone:"1122334455",guardianPhone:"3344556677",alternatePhone:"9988776655",name:"Student"};
  assert.deepEqual(redactContactPhones(input),{id:"s",phone:null,fatherPhone:null,motherPhone:null,guardianPhone:null,alternatePhone:null,name:"Student"});
  assert.equal(input.phone,"1234567890");
});
test("preview is explicitly disabled in production",()=>assert.match(source("src/features/contact-access/preview.ts"),/process.env.NODE_ENV !== "production"/));
test("Android refuses contact cache and offline queue and clears v3",()=>{
  const client=source("android/app/src/main/java/com/schooldb/mobile/network/AuthenticatedApiClient.kt");
  const cache=source("android/app/src/main/java/com/schooldb/mobile/network/ApiResponseCache.kt");
  assert.match(client,/if \(isContactSensitivePath\(path\)/);
  assert.match(client,/if \(isContactAccessPath\(path\)\s*(?:\|\||\))/);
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

test("unmediated bulk student contact exports are blocked before querying in preview", () => {
  for (const [path, guard, query] of [
    ["src/app/api/v1/reports/[schoolSlug]/students/route.ts", "contactAccessPreviewEnabled(tenant.schoolId)", "prisma.student.findMany"],
    ["src/features/students/services/student-comprehensive-report.service.ts", "contactAccessPreviewEnabled(schoolId)", "prisma.student.findFirst"],
    ["src/app/api/v1/system/export/route.ts", "contactAccessPreviewEnabled(schoolId)", "prisma.student.findMany"],
  ]) {
    const code = source(path);
    assert.ok(code.includes(guard), path);
    assert.ok(code.indexOf(guard) < code.indexOf(query), path);
    assert.match(code, /unavailable during the contact privacy preview/);
  }
});
test("support roster search excludes phone predicates in the preview tenant", () => {
  const code = source("src/app/api/v1/support/students/route.ts");
  assert.match(code, /contactAccessPreviewEnabled\(actor.schoolId\) \? \[\] : \[/);
  const guarded = code.slice(code.indexOf("contactAccessPreviewEnabled(actor.schoolId) ? [] : ["));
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

test("compliance preview masks student phone responses and preserves masked update values", () => {
  const code = source("src/features/compliance/service.ts");
  assert.ok(code.includes("profile: contactPrivacyPreview ? redactContactPhones(enrollment.student) : enrollment.student"));
  assert.ok(code.includes("student: contactPrivacyPreview ? redactContactPhones(updated) : updated"));
  assert.ok(code.indexOf("delete profile[field]") < code.indexOf("const data: Prisma.StudentUpdateInput"));
  assert.ok(code.includes("...profile,"));
  assert.ok(code.includes('notice.channel === "WHATSAPP" ? null'));
  assert.ok(code.includes('contactAccessPreviewEnabled(input.actor.schoolId) && input.channel === "WHATSAPP"'));
});
test("bulk student write paths fail closed in preview before parsing or reading data", () => {
  const code = source("src/features/students/services/student-bulk.service.ts");
  for (const method of ["updateFields", "import"]) {
    const start = code.indexOf("async " + method + "(");
    assert.ok(start >= 0);
    assert.ok(code.slice(start, start + 500).includes("if (contactAccessPreviewEnabled(schoolId)) throw new ApiError(403"));
  }
});
test("legacy reveal denies inactive students and bounds finite grant display time", () => {
  const code = source("src/features/contact-access/service.ts");
  assert.ok(code.indexOf('if (!student || student.status !== "ACTIVE")') < code.indexOf("const row = await tx.student.findFirst"));
  assert.ok(code.includes("Math.min(30, Math.floor((grant.expiresAt.getTime() - Date.now()) / 1000))"));
  assert.ok(code.includes("if (hideAfterSeconds < 1)"));
});

test("both preview clients honor the server reveal interval and subtract elapsed request time", () => {
  const web = source("src/features/contact-access/ContactAccessWorkspace.tsx");
  const android = source("android/app/src/main/java/com/schooldb/mobile/privacy/ContactAccessPreviewPanel.kt");
  assert.ok(web.includes("performance.now()-startedAt"));
  assert.ok(web.includes("setTimeout(clear,remainingMs)"));
  assert.ok(web.includes("remainingMs<=0||document.hidden||!document.hasFocus()"));
  assert.ok(android.includes('optInt("hideAfterSeconds", 0)'));
  assert.ok(android.includes("elapsedRealtime() - startedAt"));
  assert.ok(android.includes("delay(remainingMs)"));
  assert.ok(android.includes("Lifecycle.State.RESUMED"));
});
test("unreviewed historical audit summaries and exports are held in the preview", () => {
  const page = source("src/app/[schoolSlug]/(app)/audit-logs/page.tsx");
  const route = source("src/app/[schoolSlug]/(app)/audit-logs/export/route.ts");
  assert.ok(page.indexOf("if (contactAccessPreviewEnabled(membership.schoolId))") < page.indexOf("prisma.auditLog.findMany"));
  assert.ok(route.indexOf("if (contactAccessPreviewEnabled(actor.schoolId))") < route.indexOf("prisma.auditLog.findMany"));
});

test("student activity history is held before loading unreviewed free text in preview", () => {
  const code = source("src/app/api/v1/students/[id]/activity/route.ts");
  const guard = code.indexOf("if (contactAccessPreviewEnabled(tenant.schoolId))");
  assert.ok(guard >= 0 && guard < code.indexOf("await studentActivityService.list"));
  assert.match(code, /Student activity history is unavailable during the contact privacy preview.", 403/);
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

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

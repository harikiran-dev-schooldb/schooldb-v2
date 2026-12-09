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

import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { CONTACT_INVENTORY, SCHOOL_CONTACT_INVENTORY, contactInventorySummary } from "../src/features/privacy/contact-inventory-core.ts";

test("explicit contact inventory matches Prisma schema and database guards", () => {
  const schema = readFileSync(new URL("../prisma/schema.prisma", import.meta.url), "utf8");
  const migration = readFileSync(new URL("../prisma/migrations/20261202140000_contact_write_guards/migration.sql", import.meta.url), "utf8");
  assert.equal(CONTACT_INVENTORY.length, 12);
  assert.equal(new Set(CONTACT_INVENTORY.map(row => row.table)).size, 12);
  for (const row of CONTACT_INVENTORY) {
    const block = schema.split("model " + row.table + " {")[1]?.split("\n}")[0];
    assert.ok(block, row.table);
    for (const field of row.fields) {
      assert.match(block, new RegExp("^\\s+" + field + "\\s+String\\??(?:\\s|$)", "m"));
    }
    for (const field of row.required) assert.ok((row.fields as readonly string[]).includes(field));
  }
  for (const row of SCHOOL_CONTACT_INVENTORY) {
    assert.ok(migration.includes('ON "' + row.table + '"'));
    assert.ok(migration.includes("schooldb_guard_contact_write(" + row.fields.map(field => "'" + field + "'").join(", ") + ")"));
  }
});

test("zero explicit contact rows never permits cutover", () => {
  assert.equal(contactInventorySummary([]).cutoverReady, false);
  const summary = contactInventorySummary([{table:"User",label:"Identity",totalRecords:4,plaintextRecords:4,requiredFields:["email"],identityDependency:true}]);
  assert.equal(summary.rowsWithContactFields,4);
  assert.equal(summary.modulesWithRequiredFields,1);
  assert.equal(summary.cutoverReady,false);
});

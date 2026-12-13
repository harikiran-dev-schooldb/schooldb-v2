import assert from "node:assert/strict";
import test from "node:test";
import { schoolNameSearchTerm, schoolDirectorySearchFilters } from "../src/features/auth/school-directory.ts";
import { isPublicPath } from "../src/lib/tenant-context.ts";

test("school search supports names and treats punctuation literally", () => {
  assert.deepEqual(schoolNameSearchTerm("  St.   Mary’s School "), { contains: "St. Mary’s School", mode: "insensitive" });
  assert.deepEqual(schoolNameSearchTerm("ABC_% School"), { contains: "ABC\\_\\% School", mode: "insensitive" });
  assert.deepEqual(schoolNameSearchTerm("विद्यालय"), { contains: "विद्यालय", mode: "insensitive" });
  assert.deepEqual(schoolNameSearchTerm("KV"), { equals: "KV", mode: "insensitive" });
});

test("the Android school search is reachable before authentication", () => {
  assert.equal(isPublicPath("/api/v1/public/schools/search"), true);
});

test("school search rejects empty, overly broad and oversized queries", () => {
  assert.equal(schoolNameSearchTerm("  "), null);
  assert.equal(schoolNameSearchTerm("%_"), null);
  assert.equal(schoolNameSearchTerm("a".repeat(101)), null);
});

test("school directory matches exact school codes without wildcard slug searches", () => {
  assert.deepEqual(schoolDirectorySearchFilters(" DEMO "), [
    { name: { contains: "DEMO", mode: "insensitive" } },
    { slug: { equals: "demo" } },
  ]);
  assert.deepEqual(schoolDirectorySearchFilters("ABC PUBLIC SCHOOL"), [
    { name: { contains: "ABC PUBLIC SCHOOL", mode: "insensitive" } },
  ]);
  assert.equal(schoolDirectorySearchFilters("%_"), null);
  assert.equal(schoolDirectorySearchFilters("demo%")?.length, 1);
});

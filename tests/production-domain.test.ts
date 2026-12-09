import assert from "node:assert/strict";
import test from "node:test";

import { isSchoolDbProductionHost, isSchoolDbStagingHost } from "../src/lib/production-domain.ts";

test("allows the SchoolDB production domain and its subdomains", () => {
  assert.equal(isSchoolDbProductionHost("schooldb.co.in"), true);
  assert.equal(isSchoolDbProductionHost("app.schooldb.co.in"), true);
  assert.equal(isSchoolDbProductionHost("SCHOOLDB.CO.IN."), true);
});

test("rejects Vercel, local, and deceptive hostnames", () => {
  assert.equal(
    isSchoolDbProductionHost("schooldb-v2-example.vercel.app"),
    false,
  );
  assert.equal(isSchoolDbProductionHost("localhost"), false);
  assert.equal(isSchoolDbProductionHost("schooldb.co.in.example.com"), false);
  assert.equal(isSchoolDbProductionHost("evilschooldb.co.in"), false);
});

test("staging requires opt-in, an exact deployment host and the separate staging project name", () => {
  const host = "schooldb-6-staging-example.vercel.app";
  assert.equal(isSchoolDbStagingHost(host, "true", [host]), true);
  assert.equal(isSchoolDbStagingHost(host.toUpperCase() + ".", "true", [host]), true);
  assert.equal(isSchoolDbStagingHost(host, undefined, [host]), false);
  assert.equal(isSchoolDbStagingHost(host, "true", [undefined]), false);
  assert.equal(isSchoolDbStagingHost(host, "true", ["schooldb-6-staging-other.vercel.app"]), false);
  assert.equal(isSchoolDbStagingHost("schooldb-v2-example.vercel.app", "true", ["schooldb-v2-example.vercel.app"]), false);
  assert.equal(isSchoolDbStagingHost("schooldb.co.in", "true", ["schooldb.co.in"]), false);
  assert.equal(isSchoolDbStagingHost(host + ".example.com", "true", [host + ".example.com"]), false);
});

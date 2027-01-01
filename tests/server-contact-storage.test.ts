import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { encryptServerContact, decryptServerContact, contactLookupPrefixes, contactLookupToken, contactKeyring } from "../src/features/privacy/server-contact-crypto.ts";
import { protectContactArgs, revealContactResult } from "../src/features/privacy/server-contact-transform.ts";
import { SERVER_CONTACT_FIELDS, SERVER_CONTACT_JSON_FIELDS } from "../src/features/privacy/server-contact-contract.ts";
import { readFileSync } from "node:fs";
import { CONTACT_MODEL_RELATIONS } from "../src/features/privacy/server-contact-models.ts";
import { clerkErrorLogSummary } from "../src/features/auth/clerk-error.ts";
import { mkdtempSync, readFileSync as read, statSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

function env() { return { SCHOOLDB_SERVER_CONTACT_ACTIVE_KEY: "test1", SCHOOLDB_SERVER_CONTACT_KEYS: JSON.stringify({ test1: randomBytes(32).toString("base64") }), SCHOOLDB_SERVER_CONTACT_LOOKUP_KEY: randomBytes(32).toString("base64") }; }
test("server storage preserves exact contact values, randomizes encryption and fails closed on missing/wrong keys or context", () => {
  const config = env();
  for (const value of ["", "  +91 9000000000  ", "విజయవాడ", "school@example.invalid"]) {
    const a = encryptServerContact("Student", "phone", value, config);
    assert.notEqual(a, encryptServerContact("Student", "phone", value, config));
    assert.equal(decryptServerContact("Student", "phone", a, config), value);
    assert.throws(() => decryptServerContact("Teacher", "phone", a, config));
    assert.throws(() => decryptServerContact("Student", "email", a, config));
    assert.throws(() => decryptServerContact("Student", "phone", a, env()));
    assert.throws(() => encryptServerContact("Student", "phone", a, config));
  }
  assert.throws(() => contactKeyring({}));
  assert.throws(() => contactKeyring({ ...config, SCHOOLDB_SERVER_CONTACT_LOOKUP_KEY: JSON.parse(config.SCHOOLDB_SERVER_CONTACT_KEYS).test1 }));
});
test("lookups normalize full email/mobile without storing raw searchable contacts and support retained decryption keys", () => {
  const config = env();
  assert.equal(contactLookupToken("User", "email", " Principal@Example.invalid ", config), contactLookupToken("User", "email", "principal@example.invalid", config));
  assert.equal(contactLookupToken("Student", "phone", "+91 90000 00000", config), contactLookupToken("Student", "phone", "9000000000", config));
  assert.notEqual(contactLookupToken("Student", "phone", "9000000000", config), contactLookupToken("User", "phone", "9000000000", config));
  const ciphertext = encryptServerContact("User", "email", "p@example.invalid", config);
  const rotated = { ...config, SCHOOLDB_SERVER_CONTACT_ACTIVE_KEY: "test2", SCHOOLDB_SERVER_CONTACT_KEYS: JSON.stringify({ ...JSON.parse(config.SCHOOLDB_SERVER_CONTACT_KEYS), test2: randomBytes(32).toString("base64") }) };
  assert.equal(decryptServerContact("User", "email", ciphertext, rotated), "p@example.invalid");
  assert.equal(contactLookupPrefixes("User", "email", "p@example.invalid", rotated).length, 2);
});
test("Prisma transformation covers nested writes/relations without mutating input and strict reads reject legacy values", () => {
  const config = env(); const previous = { ...process.env };
  Object.assign(process.env, config, { SCHOOLDB_SERVER_CONTACT_ENCRYPTION_ENABLED: "true" });
  try {
    const input = { data: { phone: "9000000000", user: { create: { email: "person@example.invalid", memberships: { create: { loginEmail: "staff@example.invalid" } } } } } };
    const protectedInput = protectContactArgs("Teacher", "create", input) as typeof input;
    assert.ok(protectedInput.data.phone.startsWith("sdbc1:"));
    assert.equal(protectedInput.data.user.create.email, "person@example.invalid");
    // Teacher has no `user` relation: only schema-defined relations are traversed.
    const nested = protectContactArgs("User", "create", { data: { email: "person@example.invalid", memberships: { create: { loginEmail: "staff@example.invalid" } } } }) as { data: { email: string; memberships: { create: { loginEmail: string } } } };
    assert.ok(nested.data.memberships.create.loginEmail.startsWith("sdbc1:"));
    assert.equal(input.data.phone, "9000000000");
    const decoded = revealContactResult("User", { id: "user", email: nested.data.email, memberships: [nested.data.memberships.create] }) as { email: string; memberships: { loginEmail: string }[] };
    assert.equal(decoded.email, "person@example.invalid"); assert.equal(decoded.memberships[0].loginEmail, "staff@example.invalid");
    process.env.SCHOOLDB_SERVER_CONTACT_ENCRYPTION_STRICT = "true";
    assert.throws(() => revealContactResult("User", { email: "legacy@example.invalid" }));
    assert.throws(() => protectContactArgs("User", "findUnique", { where: { email: "person@example.invalid" } }));
  } finally { for (const key of Object.keys(process.env)) if (!(key in previous)) delete process.env[key]; Object.assign(process.env, previous); }
});
test("storage field manifest and generated relation map match the current schema", () => {
  const schema = readFileSync(new URL("../prisma/schema.prisma", import.meta.url), "utf8");
  const sql = readFileSync(new URL("../prisma/migrations/20270101010000_server_managed_contact_storage/migration.sql", import.meta.url), "utf8");
  for (const [model, fields] of Object.entries(SERVER_CONTACT_FIELDS)) {
    const body = schema.split(`model ${model} {`)[1]?.split("\n}")[0]; assert.ok(body, model);
    for (const field of fields) {
      assert.match(body, new RegExp(`^\\s+${field}\\s+String\\??(?:\\s|$)`, "m"));
      assert.doesNotMatch(body, new RegExp(`^\\s+${field}\\s+String[^\\n]*@db\\.VarChar`, "m"));
    }
  }
  for (const model of new Set([...Object.keys(SERVER_CONTACT_FIELDS), ...Object.keys(SERVER_CONTACT_JSON_FIELDS)])) {
    const args = [...(SERVER_CONTACT_FIELDS[model] ?? []), ...(SERVER_CONTACT_JSON_FIELDS[model] ?? [])].map(field => `'${field}'`).join(",");
    assert.ok(sql.includes(`ON "${model}" FOR EACH ROW EXECUTE FUNCTION schooldb_guard_server_contact_storage(${args})`), model);
  }
  const blocks = [...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)];
  const names = new Set(blocks.map(match => match[1]));
  const relations: Record<string, Record<string, string>> = {};
  for (const [, model, body] of blocks) {
    relations[model] = {};
    for (const line of body.split("\n")) { const field = line.match(/^\s+(\w+)\s+(\w+)(?:\[\]|\?)?(?:\s|$)/); if (field && names.has(field[2])) relations[model][field[1]] = field[2]; }
  }
  assert.deepEqual(CONTACT_MODEL_RELATIONS, relations);
});
test("provisioning error log summaries exclude provider contact messages and metadata", () => {
  const safe = clerkErrorLogSummary({ code: "identifier_exists", status: 422, message: "person@example.invalid", errors: [{ longMessage: "9000000000", meta: { email: "person@example.invalid" } }] });
  assert.deepEqual(safe, { code: "identifier_exists", status: 422 });
  assert.equal(JSON.stringify(safe).includes("example.invalid"), false);
});
test("key provisioning writes private independent material outside Git, never stdout or an existing file", () => {
  const directory = mkdtempSync(path.join(tmpdir(), "schooldb-key-fixture-"));
  const script = fileURLToPath(new URL("../scripts/create-server-contact-keys.mjs", import.meta.url));
  const target = path.join(directory, "synthetic.env");
  try {
    const output = execFileSync(process.execPath, [script, target, "synthetic"], { encoding: "utf8", stdio: "pipe" });
    const material = read(target, "utf8");
    assert.equal(statSync(target).mode & 0o777, 0o600);
    const values = Object.fromEntries(material.trim().split("\n").map(line => { const at = line.indexOf("="); return [line.slice(0, at), line.slice(at + 1).replace(/^'|'$/g, "")]; }));
    assert.ok(contactKeyring(values));
    assert.equal(output.includes(values.SCHOOLDB_SERVER_CONTACT_LOOKUP_KEY), false);
    assert.throws(() => execFileSync(process.execPath, [script, target, "synthetic"], { stdio: "pipe" }));
    const link = path.join(directory, "repo-link");
    symlinkSync(fileURLToPath(new URL("..", import.meta.url)), link, "dir");
    assert.throws(() => execFileSync(process.execPath, [script, path.join(link, "must-not-create.env")], { stdio: "pipe" }));
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

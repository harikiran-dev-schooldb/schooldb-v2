import assert from "node:assert/strict";
import test from "node:test";
import { isInitialConnectionFailure, migrateWithRetry } from "../scripts/deploy-migrations.mjs";

const transient = { status: 1, stderr: "Error: P1001: Can't reach database server" };
const success = { status: 0, stdout: "No pending migrations to apply." };
const env = { DIRECT_DATABASE_URL: "postgresql://example.invalid/db", DATABASE_URL: "postgresql://example.invalid/db" };

test("only initial Prisma P1001 is retried", () => {
  assert.equal(isInitialConnectionFailure(transient.stderr), true);
  for (const error of ["P1000", "P1002", "P3009", "P3018", "P1001 Applying migration abc", "P1001 P3018", "P1001 advisory lock"]) {
    assert.equal(isInitialConnectionFailure(error), false, error);
  }
});

test("transient recovery still requires successful migration execution", async () => {
  const calls: number[] = [];
  let attempts = 0;
  const status = await migrateWithRetry({ env, run: () => ++attempts === 2 ? success : transient, sleep: async (ms: number) => { calls.push(ms); }, write: () => {} });
  assert.equal(status, 0);
  assert.equal(attempts, 2);
  assert.deepEqual(calls, [5000]);
});

test("repeated connection failure stops the deployment after bounded retries", async () => {
  const calls: number[] = [];
  let attempts = 0;
  assert.equal(await migrateWithRetry({ env, run: () => { attempts++; return transient; }, sleep: async (ms: number) => { calls.push(ms); }, write: () => {} }), 1);
  assert.equal(attempts, 4);
  assert.deepEqual(calls, [5000, 15000, 30000]);
});

test("missing configuration, schema failures and process termination fail closed", async () => {
  let attempts = 0;
  const run = () => { attempts++; return { status: 1, stderr: "Error: P3018 migration failed" }; };
  const sleep = async () => { assert.fail("unexpected retry"); };
  const write = () => {};
  assert.equal(await migrateWithRetry({ env: {}, run, sleep, write }), 1);
  assert.equal(attempts, 0);
  assert.equal(await migrateWithRetry({ env, run, sleep, write }), 1);
  assert.equal(attempts, 1);
  assert.equal(await migrateWithRetry({ env, run: () => ({ status: null, signal: "SIGTERM", stderr: transient.stderr }), sleep, write }), 1);
});

test("connection strings are redacted in migration output", async () => {
  const messages: string[] = [];
  const status = await migrateWithRetry({ env, run: () => ({status: 1, stderr: "Error: P1000 postgresql://user:example@host/db"}), write: (message: string) => messages.push(message) });
  assert.equal(status, 1);
  assert.ok(messages.join("\n").includes("[redacted database URL]"));
  assert.ok(!messages.join("\n").includes("user:example"));
});

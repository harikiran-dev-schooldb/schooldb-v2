import assert from "node:assert/strict";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { auditExtension } from "../src/lib/audit-extension.ts";
import { withAuditContext } from "../src/lib/audit-context.ts";
const url = new URL(process.env.DATABASE_URL ?? "");
if (url.hostname !== "127.0.0.1" || !/^\/schooldb_phase4_verify_\d+_\d+$/.test(url.pathname)) throw new Error("Temporary local test database required.");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.toString() }) }).$extends(auditExtension);
const pool = new Pool({ connectionString: url.toString() });
try {
  const row = await withAuditContext(() => db.auditLog.create({ data: { schoolId: "p4_school_a", actorUserId: "p4_user_admin_a", actorName: "Audit test", actorRole: "SCHOOL_ADMIN", module: "SYSTEM", action: "AUTHORIZATION_DENIED", entityType: "AUTHORIZATION", summary: "Contact 9876543210 private@example.invalid Bearer test-credential", metadata: { nested: { phone: "9876543210", password: "private-credential", recoverySecret: "recovery-material" }, amount: 100 } } }));
  assert.equal(row.outcome, "DENIED"); assert.ok(row.correlationId); assert.ok(row.actorDesignation);
  const text = JSON.stringify(row);
  for (const secret of ["9876543210", "private@example", "test-credential", "private-credential", "recovery-material"]) assert.ok(!text.includes(secret));
  // Raw SQL/business-trigger inserts must be protected too, without the application extension.
  const raw = await pool.query(`INSERT INTO "AuditLog" (id,"schoolId","actorName","actorRole",module,action,"entityType",summary,metadata) VALUES ('phase6-raw','p4_school_a','Synthetic','SYSTEM','SYSTEM','TEST','TEST','9876543210 private@example.invalid', '{"nested":{"apiKey":"private-key","phone":"9876543210"},"count":1}') RETURNING *`);
  const rawText = JSON.stringify(raw.rows[0]);
  assert.ok(!rawText.includes("private-key")); assert.ok(!rawText.includes("9876543210")); assert.ok(!rawText.includes("private@example"));
  const referenceAudit = await db.auditLog.create({ data: { schoolId: "p4_school_a", actorName: "Synthetic", actorRole: "SYSTEM", module: "SYSTEM", action: "IMPORT", entityType: "inventory", summary: "Synthetic import references", metadata: { createdIds: Array.from({ length: 1000 }, (_, n) => `reference-${n}`) } } });
  assert.equal((referenceAudit.metadata as { createdIds: string[] }).createdIds.length, 1000);
  const denied = (error: unknown) => (error as { code?: string }).code === "42501";
  await assert.rejects(pool.query(`UPDATE "AuditLog" SET summary='changed' WHERE id=$1`, [row.id]), denied);
  await assert.rejects(pool.query(`DELETE FROM "AuditLog" WHERE id=$1`, [row.id]), denied);
  await assert.rejects(pool.query(`TRUNCATE TABLE "AuditLog"`), denied);
  const retained = await db.auditLog.findUniqueOrThrow({ where: { id: row.id } });
  assert.equal(retained.summary, row.summary);
  console.log("PHASE 6 AUDIT PASS: application/raw SQL sanitization, correlation, designation, denied outcome, UPDATE/DELETE/TRUNCATE rejection and retained history.");
} finally { await pool.end(); await db.$disconnect(); }

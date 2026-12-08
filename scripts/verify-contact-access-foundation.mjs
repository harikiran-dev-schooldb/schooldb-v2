import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";

const url = new URL(process.env.DATABASE_URL ?? "");
if (process.env.CI !== "true" || !["localhost", "127.0.0.1"].includes(url.hostname) || url.pathname !== "/schooldb") {
  throw new Error("Contact access fixtures may run only against disposable local CI PostgreSQL.");
}
const client = new pg.Client({ connectionString: url.toString() });
await client.connect();
const a = randomUUID(), b = randomUUID(), user = randomUUID(), principalUser = randomUUID();
const staff = randomUUID(), principal = randomUUID(), request = randomUUID(), grant = randomUUID(), event = randomUUID();
async function rejected(sql, args, code) {
  await client.query("SAVEPOINT expected_failure");
  try {
    await assert.rejects(client.query(sql, args), error => error.code === code);
  } finally {
    await client.query("ROLLBACK TO SAVEPOINT expected_failure");
    await client.query("RELEASE SAVEPOINT expected_failure");
  }
}
try {
  await client.query("BEGIN");
  for (const school of [a, b]) {
    await client.query('INSERT INTO "School" (id,name,slug,"updatedAt") VALUES ($1,$1,$1,now())', [school]);
  }
  for (const id of [user, principalUser]) {
    await client.query('INSERT INTO "User" (id,"clerkUserId",email,"updatedAt") VALUES ($1,$1,$2,now())', [id, id + "@example.invalid"]);
  }
  await client.query(`INSERT INTO "Membership" (id,"userId","schoolId",role,"updatedAt") VALUES ($1,$2,$3,'TEACHER',now())`, [staff,user,a]);
  await client.query(`INSERT INTO "Membership" (id,"userId","schoolId",role,designation,"updatedAt") VALUES ($1,$2,$3,'SCHOOL_ADMIN','Principal',now())`, [principal,principalUser,a]);
  const requestSql = `INSERT INTO "ContactAccessRequest" (id,"schoolId","membershipId","requesterRole",purpose,"requestedScope") VALUES ($1,$2,$3,'TEACHER','Synthetic attendance', '{"kind":"TEACHER_ASSIGNMENTS"}')`;
  await rejected(requestSql, [randomUUID(),b,staff], "23503");
  await client.query(requestSql, [request,a,staff]);
  await rejected(requestSql, [randomUUID(),a,staff], "23505");
  const grantSql = `INSERT INTO "ContactAccessGrant" (id,"schoolId","membershipId","requestId","approvedRole","approvedBy",scope,"expiresAt") VALUES ($1,$2,$3,$4,'TEACHER',$5,$6::jsonb,$7)`;
  const scope = '{"kind":"TEACHER_ASSIGNMENTS"}';
  const expiry = new Date(Date.now()+3600000);
  await rejected(grantSql, [grant,a,staff,request,principal,scope,expiry], "23514");
  await rejected(`UPDATE "ContactAccessRequest" SET status='APPROVED',"resolvedBy"=$1,"resolvedAt"=now() WHERE id=$2`,[staff,request],"23514");
  await client.query(`UPDATE "ContactAccessRequest" SET status='APPROVED',"resolvedBy"=$1,"resolvedAt"=now() WHERE id=$2`,[principal,request]);
  await rejected(grantSql, [grant,b,staff,request,principal,scope,expiry], "23514");
  await rejected(grantSql, [grant,a,staff,request,principal,'{"kind":"SCHOOL_WIDE"}',expiry], "23514");
  await rejected(grantSql, [grant,a,staff,request,principal,scope,new Date(0)], "23514");
  await client.query(grantSql,[grant,a,staff,request,principal,scope,expiry]);
  await rejected(grantSql,[randomUUID(),a,staff,request,principal,scope,expiry],"23505");
  await rejected('UPDATE "ContactAccessGrant" SET "expiresAt"=$1 WHERE id=$2',[new Date(Date.now()+7200000),grant],"23514");
  await client.query('UPDATE "ContactAccessGrant" SET enabled=false,"revokedAt"=now(),"revokedBy"=$1 WHERE id=$2',[principal,grant]);
  await rejected('UPDATE "ContactAccessGrant" SET enabled=true WHERE id=$1',[grant],"23514");
  const eventSql = `INSERT INTO "ContactAccessEvent" (id,"schoolId","actorMembershipId","actorRole","contactField",reason,action,outcome,"grantId","sessionFingerprint") VALUES ($1,$2,$3,'TEACHER','fatherPhone','ATTENDANCE','REVEAL','ALLOW',$4,$5)`;
  await rejected(eventSql,[event,a,staff,grant,"not-a-fingerprint"],"23514");
  await client.query(eventSql,[event,a,staff,grant,"a".repeat(64)]);
  await rejected('UPDATE "ContactAccessEvent" SET outcome=$1 WHERE id=$2',["DENIED",event],"42501");
  await rejected('DELETE FROM "ContactAccessEvent" WHERE id=$1',[event],"42501");
  await rejected('TRUNCATE "ContactAccessEvent"',[],"42501");
  console.log("Contact access persistence, tenant binding, renewal and append-only checks passed.");
} finally {
  await client.query("ROLLBACK");
  await client.end();
}

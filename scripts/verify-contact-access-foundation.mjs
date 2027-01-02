import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
const url = new URL(process.env.DATABASE_URL ?? "");
if (process.env.CI !== "true" || !["localhost","127.0.0.1"].includes(url.hostname) || url.pathname !== "/schooldb") {
  throw new Error("Contact access fixtures require disposable local CI PostgreSQL.");
}
const client = new pg.Client({ connectionString: url.toString() });
await client.connect();
const [a,b,user,principalUser,staff,principal,request,grant,event] = Array.from({length:9},()=>randomUUID());
async function rejected(sql,args,code) {
  await client.query("SAVEPOINT expected_failure");
  try { await assert.rejects(client.query(sql,args), error => error.code === code); }
  finally { await client.query("ROLLBACK TO SAVEPOINT expected_failure"); await client.query("RELEASE SAVEPOINT expected_failure"); }
}
try {
  await client.query("BEGIN");
  for (const school of [a,b]) await client.query('INSERT INTO "School" (id,name,slug,"updatedAt") VALUES ($1,$1,$1,now())',[school]);
  for (const id of [user,principalUser]) await client.query('INSERT INTO "User" (id,"clerkUserId",email,"updatedAt") VALUES ($1,$1,$2,now())',[id,id+"@example.invalid"]);
  await client.query(`INSERT INTO "Membership" (id,"userId","schoolId",role,"updatedAt") VALUES ($1,$2,$3,'TEACHER',now())`,[staff,user,a]);
  await client.query(`INSERT INTO "Membership" (id,"userId","schoolId",role,designation,"isPrivacyAuthority","updatedAt") VALUES ($1,$2,$3,'SCHOOL_ADMIN','Principal',true,now())`,[principal,principalUser,a]);
  const requestSql = `INSERT INTO "ContactAccessRequest" (id,"schoolId","membershipId",purpose,scope) VALUES ($1,$2,$3,'Synthetic attendance','ASSIGNED_CLASSES')`;
  await rejected(requestSql,[randomUUID(),b,staff],"23503");
  // A disabled or inactive staff account must not create a request even
  // if a future caller accidentally bypasses the service policy.
  await client.query('UPDATE "Membership" SET "contactAccessRequestsEnabled"=false WHERE id=$1',[staff]);
  await rejected(requestSql,[randomUUID(),a,staff],"23514");
  await client.query('UPDATE "Membership" SET "contactAccessRequestsEnabled"=true,"isActive"=false WHERE id=$1',[staff]);
  await rejected(requestSql,[randomUUID(),a,staff],"23514");
  await client.query('UPDATE "Membership" SET "isActive"=true WHERE id=$1',[staff]);
  await client.query(requestSql,[request,a,staff]);
  const grantSql = `INSERT INTO "ContactAccessGrant" (id,"schoolId","membershipId","requestId","approvedBy",scope,"expiresAt") VALUES ($1,$2,$3,$4,$5,$6,$7)`;
  await rejected(grantSql,[grant,a,staff,request,principal,"ASSIGNED_CLASSES",null],"23514");
  await rejected(`UPDATE "ContactAccessRequest" SET status='APPROVED',"resolvedBy"=$1,"resolvedAt"=now() WHERE id=$2`,[staff,request],"23514");
  await client.query(`UPDATE "ContactAccessRequest" SET status='APPROVED',"resolvedBy"=$1,"resolvedAt"=now() WHERE id=$2`,[principal,request]);
  await rejected(grantSql,[grant,b,staff,request,principal,"ASSIGNED_CLASSES",null],"23514");
  await rejected(grantSql,[grant,a,staff,request,principal,"SCHOOL_WIDE",null],"23514");
  await rejected(grantSql,[grant,a,staff,request,principal,"ASSIGNED_CLASSES",new Date(0)],"23514");
  await client.query('UPDATE "Membership" SET "contactAccessRequestsEnabled"=false WHERE id=$1',[staff]);
  await rejected(grantSql,[grant,a,staff,request,principal,"ASSIGNED_CLASSES",null],"23514");
  await client.query('UPDATE "Membership" SET "contactAccessRequestsEnabled"=true WHERE id=$1',[staff]);
  await client.query(grantSql,[grant,a,staff,request,principal,"ASSIGNED_CLASSES",null]);
  const saved = await client.query('SELECT "expiresAt" FROM "ContactAccessGrant" WHERE id=$1',[grant]);
  assert.equal(saved.rows[0].expiresAt,null);
  await rejected(grantSql,[randomUUID(),a,staff,request,principal,"ASSIGNED_CLASSES",null],"23505");
  await rejected('UPDATE "ContactAccessGrant" SET "expiresAt"=$1 WHERE id=$2',[new Date(Date.now()+3600000),grant],"23514");
  await rejected('UPDATE "ContactAccessGrant" SET "revokedAt"=now(),"revokedBy"=$1 WHERE id=$2',[staff,grant],"23514");
  await client.query('UPDATE "ContactAccessGrant" SET "revokedAt"=now(),"revokedBy"=$1 WHERE id=$2',[principal,grant]);
  await rejected('UPDATE "ContactAccessGrant" SET "revokedAt"=NULL,"revokedBy"=NULL WHERE id=$1',[grant],"23514");
  const eventSql = `INSERT INTO "ContactAccessEvent" (id,"schoolId","actorMembershipId","actorRole",field,reason,action,"decisionCode","grantId","sessionFingerprint") VALUES ($1,$2,$3,'TEACHER','fatherPhone','ATTENDANCE','REVEALED','ALLOWED',$4,$5)`;
  await rejected(eventSql,[event,a,staff,grant,"not-a-fingerprint"],"23514");
  await client.query(eventSql,[event,a,staff,grant,"a".repeat(64)]);
  for (const [action,decision] of [["STAFF_DISABLED","REQUESTS_DISABLED"],["STAFF_ENABLED","REQUESTS_ENABLED"]]) {
    await client.query(`INSERT INTO "ContactAccessEvent" (id,"schoolId","actorMembershipId","actorRole","targetMembershipId",action,"decisionCode","sessionFingerprint") VALUES ($1,$2,$3,'SCHOOL_ADMIN',$4,$5,$6,$7)`,[randomUUID(),a,principal,staff,action,decision,"b".repeat(64)]);
  }
  await rejected('UPDATE "ContactAccessEvent" SET "decisionCode"=$1 WHERE id=$2',["DENIED",event],"42501");
  await rejected('DELETE FROM "ContactAccessEvent" WHERE id=$1',[event],"42501");
  await rejected('TRUNCATE "ContactAccessEvent"',[],"42501");
  console.log("Contact approval, indefinite expiry, tenant binding, one-way revocation and append-only audit checks passed.");
} finally { await client.query("ROLLBACK"); await client.end(); }

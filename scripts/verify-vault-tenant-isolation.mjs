import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";

const url = new URL(process.env.DATABASE_URL ?? "");
if (process.env.CI !== "true" || !["localhost", "127.0.0.1"].includes(url.hostname) || url.pathname !== "/schooldb") {
  throw new Error("Vault isolation fixtures may run only against disposable local CI PostgreSQL.");
}
const client = new pg.Client({ connectionString: url.toString() });
await client.connect();
const a = randomUUID(), b = randomUUID(), student = randomUUID(), user = randomUUID(), device = randomUUID(), key = randomUUID();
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
  for (const school of [a,b]) {
    await client.query('INSERT INTO "School" (id,name,slug,"updatedAt") VALUES ($1,$1,$1,now())', [school]);
  }
  await client.query('INSERT INTO "User" (id,"clerkUserId",email,"updatedAt") VALUES ($1,$1,$2,now())', [user, user + "@example.invalid"]);
  await client.query('INSERT INTO "Student" (id,"schoolId","admissionNo",gender,dob,"updatedAt") VALUES ($1,$2,$1,\'MALE\',now(),now())', [student,a]);
  await client.query('INSERT INTO "VaultDevice" (id,"schoolId","userId",name,platform,"publicKeyJwk","publicKeyFingerprint","updatedAt") VALUES ($1,$2,$3,\'CI fixture\',\'WEB\',\'{}\'::jsonb,$4,now())', [device,a,user,device]);
  await client.query('INSERT INTO "VaultKeyVersion" (id,"schoolId",category,version) VALUES ($1,$2,\'CONTACT\',1)', [key,b]);
  const recordSql = 'INSERT INTO "EncryptedStudentData" (id,"schoolId","studentId",category,ciphertext,nonce,"keyVersion","updatedAt") VALUES ($1,$2,$3,\'CONTACT\',\'fixture\',\'fixture\',1,now())';
  await rejected(recordSql,[randomUUID(),b,student],"23503");
  const record = randomUUID(), rotationKey = randomUUID();
  await client.query(recordSql,[record,a,student]);
  await client.query('INSERT INTO "VaultKeyVersion" (id,"schoolId",category,version) VALUES ($1,$2,\'CONTACT\',2)',[rotationKey,a]);
  const rotationSql = 'INSERT INTO "VaultKeyRotationRecord" (id,"schoolId","keyVersionId","recordId","studentId",category,ciphertext,nonce,"sourceKeyVersion","sourceUpdatedAt","updatedAt") VALUES ($1,$2,$3,$4,$5,\'CONTACT\',\'fixture\',\'fixture\',1,now(),now())';
  await rejected(rotationSql,[randomUUID(),b,key,record,student],"23503");
  await rejected(rotationSql,[randomUUID(),a,key,record,student],"23503");
  const stageId = randomUUID();
  await client.query(rotationSql,[stageId,a,rotationKey,record,student]);
  await rejected(rotationSql,[randomUUID(),a,rotationKey,record,student],"23505");
  const staged = await client.query('SELECT "verifiedAt" FROM "VaultKeyRotationRecord" WHERE id=$1',[stageId]);
  assert.equal(staged.rows[0].verifiedAt,null);
  await rejected(recordSql,[randomUUID(),a,student],"23505");
  await rejected('INSERT INTO "VaultDeviceKeyEnvelope" (id,"schoolId","deviceId","keyVersionId","wrappedKey") VALUES ($1,$2,$3,$4,\'fixture\')',[randomUUID(),a,device,key],"23503");
  await rejected('INSERT INTO "VaultDeviceKeyEnvelope" (id,"schoolId","deviceId","keyVersionId","wrappedKey") VALUES ($1,$2,$3,$4,\'fixture\')',[randomUUID(),b,device,key],"23503");
  // Standard mode stays fully compatible. Restricted state is simulated only
  // inside this rolled-back disposable database transaction.
  await client.query('UPDATE "Student" SET phone=$1 WHERE id=$2', ["0000000000",student]);
  await client.query('INSERT INTO "SchoolPrivacyPolicy" ("schoolId","updatedAt") VALUES ($1,now())',[a]);
  await rejected('UPDATE "SchoolPrivacyPolicy" SET mode=\'SCHOOL_ENCRYPTED\' WHERE "schoolId"=$1',[a],"23514");
  await rejected('INSERT INTO "SchoolPrivacyPolicy" ("schoolId",mode,"updatedAt") VALUES ($1,\'NO_COLLECTION\',now())',[b],"23514");
  await client.query('ALTER TABLE "SchoolPrivacyPolicy" DISABLE TRIGGER schooldb_privacy_cutover_guard');
  await client.query('UPDATE "SchoolPrivacyPolicy" SET mode=\'SCHOOL_ENCRYPTED\' WHERE "schoolId"=$1',[a]);
  await client.query('ALTER TABLE "SchoolPrivacyPolicy" ENABLE TRIGGER schooldb_privacy_cutover_guard');
  await rejected('UPDATE "Student" SET phone=$1 WHERE id=$2',["0000000001",student],"23514");
  await client.query('UPDATE "Student" SET "updatedAt"=now() WHERE id=$1',[student]);
  await client.query('UPDATE "Student" SET phone=NULL WHERE id=$1',[student]);
  await rejected('UPDATE "Student" SET phone=$1 WHERE id=$2',["0000000000",student],"23514");
  // Student fixture proves tenant separation without depending on visitor required fields.
  const insertStudent = 'INSERT INTO "Student" (id,"schoolId","admissionNo",gender,dob,phone,"updatedAt") VALUES ($1,$2,$1,\'MALE\',now(),\'0000000000\',now())';
  await rejected(insertStudent,[randomUUID(),a],"23514");
  await client.query(insertStudent,[randomUUID(),b]);
  const guards = await client.query("SELECT count(*)::int AS count FROM pg_trigger WHERE tgname='schooldb_contact_write_guard' AND NOT tgisinternal");
  assert.equal(guards.rows[0].count,10);
  const teacher = randomUUID();
  await client.query('INSERT INTO "Teacher" (id,"schoolId","employeeId","fullName",gender,"updatedAt") VALUES ($1,$2,$1,\'Synthetic teacher\',\'MALE\',now())',[teacher,a]);
  const moduleSql = 'INSERT INTO "EncryptedModuleContact" (id,"schoolId","keyVersionId","teacherId",ciphertext,nonce,"sourceUpdatedAt","updatedAt") VALUES ($1,$2,$3,$4,\'fixture\',\'fixture\',now(),now())';
  await rejected(moduleSql,[randomUUID(),b,key,teacher],"23503");
  await rejected(moduleSql,[randomUUID(),a,key,teacher],"23503");
  await rejected(moduleSql,[randomUUID(),a,rotationKey,null],"23514");
  const moduleCopy = randomUUID();
  await client.query(moduleSql,[moduleCopy,a,rotationKey,teacher]);
  await rejected(moduleSql,[randomUUID(),a,rotationKey,teacher],"23505");
  const moduleRow = await client.query('SELECT "verifiedAt" FROM "EncryptedModuleContact" WHERE id=$1',[moduleCopy]);
  assert.equal(moduleRow.rows[0].verifiedAt,null);
  const moduleRotationSql = 'INSERT INTO "ModuleContactRotation" (id,"schoolId","keyVersionId","recordId","sourceKeyVersionId","sourceUpdatedAt",ciphertext,nonce,"updatedAt") VALUES ($1,$2,$3,$4,$5,now(),\'fixture\',\'fixture\',now())';
  await rejected(moduleRotationSql,[randomUUID(),b,key,moduleCopy,rotationKey],"23503");
  await rejected(moduleRotationSql,[randomUUID(),a,key,moduleCopy,rotationKey],"23503");
  const stagedModule = randomUUID();
  await client.query(moduleRotationSql,[stagedModule,a,rotationKey,moduleCopy,rotationKey]);
  await rejected(moduleRotationSql,[randomUUID(),a,rotationKey,moduleCopy,rotationKey],"23505");
  assert.equal((await client.query('SELECT "verifiedAt" FROM "ModuleContactRotation" WHERE id=$1',[stagedModule])).rows[0].verifiedAt,null);
  // Verify a newly covered source, including same-school exact-one-source rules.
  const vehicle=randomUUID();
  await client.query('INSERT INTO "TransportVehicle" (id,"schoolId","registrationNo",capacity,"driverName","driverPhone","updatedAt") VALUES ($1,$2,$1,10,\'Synthetic driver\',\'0000000000\',now())',[vehicle,b]);
  const transportSql='INSERT INTO "EncryptedModuleContact" (id,"schoolId","keyVersionId","transportVehicleId",ciphertext,nonce,"sourceUpdatedAt","updatedAt") VALUES ($1,$2,$3,$4,\'fixture\',\'fixture\',now(),now())';
  await rejected(transportSql,[randomUUID(),a,rotationKey,vehicle],"23503");
  const vehicleCopy=randomUUID();
  await client.query(transportSql,[vehicleCopy,b,key,vehicle]);
  await rejected(transportSql,[randomUUID(),b,key,vehicle],"23505");
  const sameSchoolTeacher=randomUUID();
  await client.query('INSERT INTO "Teacher" (id,"schoolId","employeeId","fullName",gender,"updatedAt") VALUES ($1,$2,$1,\'Synthetic teacher\',\'MALE\',now())',[sameSchoolTeacher,b]);
  await rejected('UPDATE "EncryptedModuleContact" SET "teacherId"=$1 WHERE id=$2',[sameSchoolTeacher,vehicleCopy],"23514");
  const sourceFks=await client.query("SELECT count(*)::int AS count FROM pg_constraint WHERE conrelid=to_regclass($1) AND contype='f'",['"EncryptedModuleContact"']);
  assert.equal(sourceFks.rows[0].count,11);
  const reviewSql='INSERT INTO "StudentContactMigrationReview" (id,"schoolId","recordId","sourceUpdatedAt","recordUpdatedAt","keyVersion",outcome) VALUES ($1,$2,$3,now(),now(),1,$4)';
  await rejected(reviewSql,[randomUUID(),b,record,"MATCH"],"23503");
  await rejected(reviewSql,[randomUUID(),a,record,"INVALID"],"23514");
  await client.query(reviewSql,[randomUUID(),a,record,"MATCH"]);
  await rejected(reviewSql,[randomUUID(),a,record,"MATCH"],"23505");
  const prior=(await client.query('SELECT "updatedAt" FROM "Student" WHERE id=$1',[student])).rows[0].updatedAt;
  await client.query('UPDATE "Student" SET phone=NULL WHERE id=$1',[student]);
  // Clearing a different contact field in restricted mode is allowed and
  // direct SQL with unchanged timestamps must still invalidate receipts.
  await client.query('UPDATE "TransportVehicle" SET "driverPhone"=$1 WHERE id=$2',["0000000001",vehicle]);
  const oldVehicle=(await client.query('SELECT "updatedAt" FROM "TransportVehicle" WHERE id=$1',[vehicle])).rows[0].updatedAt;
  await client.query('UPDATE "TransportVehicle" SET "driverPhone"=$1 WHERE id=$2',["0000000002",vehicle]);
  const newVehicle=(await client.query('SELECT "updatedAt" FROM "TransportVehicle" WHERE id=$1',[vehicle])).rows[0].updatedAt;
  assert.ok(newVehicle.getTime()>oldVehicle.getTime());
  await client.query('UPDATE "Student" SET "updatedAt"=$1 WHERE id=$2',[new Date(0),student]);
  assert.ok((await client.query('SELECT "updatedAt" FROM "Student" WHERE id=$1',[student])).rows[0].updatedAt.getTime()>=prior.getTime());
  for(const [table,id] of [["EncryptedModuleContact",moduleCopy],["ModuleContactRotation",stagedModule],["VaultKeyRotationRecord",stageId]]){
    await client.query('UPDATE "'+table+'" SET "verifiedAt"=now() WHERE id=$1',[id]);
    const revision=(await client.query('SELECT "updatedAt" FROM "'+table+'" WHERE id=$1',[id])).rows[0].updatedAt;
    await client.query('UPDATE "'+table+'" SET ciphertext=$1 WHERE id=$2',["changed-fixture",id]);
    const next=(await client.query('SELECT "verifiedAt","updatedAt" FROM "'+table+'" WHERE id=$1',[id])).rows[0];
    assert.equal(next.verifiedAt,null);
    assert.ok(next.updatedAt.getTime()>revision.getTime());
  }
  const oldCipher=(await client.query('SELECT "updatedAt" FROM "EncryptedStudentData" WHERE id=$1',[record])).rows[0].updatedAt;
  await client.query('UPDATE "EncryptedStudentData" SET ciphertext=$1 WHERE id=$2',["changed-fixture",record]);
  assert.ok((await client.query('SELECT "updatedAt" FROM "EncryptedStudentData" WHERE id=$1',[record])).rows[0].updatedAt.getTime()>oldCipher.getTime());
  console.log("Vault tenant isolation, migration receipts, contact write guards and monotonic revision fences verified.");
} finally {
  await client.query("ROLLBACK");
  await client.end();
}

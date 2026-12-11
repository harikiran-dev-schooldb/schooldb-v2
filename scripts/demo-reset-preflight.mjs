import dotenv from "dotenv";
import pg from "pg";

dotenv.config({path:[".env.local",".env"],quiet:true});
const connectionString=process.env.DATABASE_URL?.trim();
const expectedId=process.env.DEMO_RESET_EXPECTED_SCHOOL_ID?.trim();
if (!connectionString || !expectedId) throw new Error("DATABASE_URL and DEMO_RESET_EXPECTED_SCHOOL_ID are required.");
if (process.env.DEMO_SCHOOL_SLUG && process.env.DEMO_SCHOOL_SLUG !== "demo") throw new Error("This preflight is restricted to /demo.");
const client=new pg.Client({connectionString,application_name:"schooldb-demo-reset-preflight"});
await client.connect();
try {
  await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  const result=await client.query('SELECT id FROM "School" WHERE slug=$1 AND id=$2',["demo",expectedId]);
  if (result.rowCount!==1) throw new Error("Expected demo tenant identity does not match.");
  const inventory=await client.query(`SELECT
 (SELECT count(*)::int FROM "Student" WHERE "schoolId"=$1 AND id LIKE 'demo26-st-%') AS "syntheticStudents",
 (SELECT count(*)::int FROM "Student" WHERE "schoolId"=$1 AND id NOT LIKE 'demo26-st-%') AS "otherStudents",
 (SELECT count(*)::int FROM "StudentExamMark" WHERE "schoolId"=$1 AND id LIKE 'demo26-m-%') AS "syntheticMarks",
 (SELECT count(*)::int FROM "Attendance" WHERE "schoolId"=$1 AND id LIKE 'demo26-%') AS "syntheticAttendance",
 (SELECT count(*)::int FROM "Exam" WHERE "schoolId"=$1 AND "resultsLockedAt" IS NOT NULL) AS "lockedExams",
 (SELECT count(*)::int FROM "AttendanceSession" WHERE "schoolId"=$1 AND locked) AS "lockedSessions",
 (SELECT count(*)::int FROM "FeePayment" WHERE "schoolId"=$1 AND id LIKE 'demo26-%') AS "syntheticPayments"`,[expectedId]);
  await client.query("COMMIT");
  console.log(JSON.stringify({schoolSlug:"demo",inventory:inventory.rows[0],writesPerformed:0,resetAuthorized:false,
    blockers:["A verified tenant-scoped restore snapshot and isolated restore rehearsal are required.","Prefix matching is inventory evidence, not deletion authorization.","Disable external delivery and payment providers in the isolated reset environment."],
    environmentWarnings:[...(process.env.CASHFREE_ENV==="production"?["Live Cashfree configured"]:[]),...(process.env.META_WA_AUTOMATION_ENABLED==="true"?["WhatsApp automation configured"]:[])]},null,2));
} catch (error) {
  await client.query("ROLLBACK").catch(()=>undefined);
  throw error;
} finally { await client.end(); }

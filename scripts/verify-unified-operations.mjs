import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { enrollmentIntegrity, examIntegrity } from "../src/features/unified-operations/integrity.ts";
import { financialEvidence, repeatedFailures } from "../src/features/unified-operations/queries.ts";
import { readImprovementEvidence } from "../src/features/student-follow-ups/improvement-query.ts";

const url = new URL(process.env.DATABASE_URL ?? "");
if (process.env.CI !== "true" || !["localhost","127.0.0.1"].includes(url.hostname) || url.pathname !== "/schooldb") {
  throw Error("Unified fixtures require the isolated CI schooldb database");
}
const client = new pg.Client({connectionString:url.toString()});
await client.connect();
const query = async (strings,...params) => (await client.query(strings.reduce((s,p,i)=>s+(i?"$"+i:"")+p,""),params)).rows;
const day="2026-12-12", first="2026-10-01", second="2026-11-01";
const insert = async (table,data) => {
  // Table and column identifiers come exclusively from the fixed fixture below.
  const row={id:randomUUID(),...data,updatedAt:new Date()};
  const keys=Object.keys(row);
  await client.query('INSERT INTO "'+table+'" ('+keys.map(k=>'"'+k+'"').join(",")+') VALUES ('+keys.map((_,i)=>"$"+(i+1)).join(",")+')',Object.values(row));
  return row.id;
};
async function schoolFixture(label, count) {
  const schoolId=await insert("School",{name:label,slug:"ci-unified-"+randomUUID()});
  const syllabusId=await insert("Syllabus",{schoolId,name:label});
  const branchId=await insert("AcademicBranch",{schoolId,syllabusId,name:label});
  const classId=await insert("Class",{schoolId,branchId,name:"Grade 5"});
  const sectionId=await insert("Section",{classId,name:"A"});
  const academicYearId=await insert("AcademicYear",{schoolId,name:"2026-27",startDate:"2026-06-01",endDate:"2027-05-31",active:true});
  const subjectId=await insert("Subject",{schoolId,name:"Math"});
  const teacherId=await insert("Teacher",{schoolId,employeeId:"T1",fullName:"Fixture teacher",gender:"MALE",resultAccess:true});
  await insert("TeacherAllocation",{schoolId,academicYearId,teacherId,subjectId,classId,sectionId});
  const enrollments=[];
  for(let i=0;i<count;i++){
    const studentId=await insert("Student",{schoolId,admissionNo:"S"+i,gender:"MALE",dob:"2016-01-01"});
    enrollments.push(await insert("StudentEnrollment",{schoolId,studentId,academicYearId,classId,sectionId}));
  }
  const exams=[], schedules=[];
  for(const date of [first,second]){
    const examId=await insert("Exam",{schoolId,academicYearId,name:"Exam "+date,endDate:date,status:"COMPLETED"});
    exams.push(examId);
    schedules.push(await insert("ExamSchedule",{schoolId,examId,classId,sectionId,subjectId,examDate:date,maxMarks:100,passMarks:35}));
  }
  for(let i=0;i<enrollments.length;i++){
    await insert("StudentExamMark",{schoolId,examScheduleId:schedules[0],studentEnrollmentId:enrollments[i],marksObtained:20});
    if(i!==1)await insert("StudentExamMark",{schoolId,examScheduleId:schedules[1],studentEnrollmentId:enrollments[i],marksObtained:25});
  }
  return {schoolId,academicYearId,teacherId,enrollments,exams,schedules};
}
async function followup(s,i,measured=false){
  return insert("StudentFollowUp",{schoolId:s.schoolId,enrollmentId:s.enrollments[i],teacherId:s.teacherId,examId:s.exams[0],source:"EXAM_FAILURE",nextAction:"Fixture review",dueDate:"2026-11-15",...(measured?{improvementScheduleId:s.schedules[0],improvementTarget:60,improvementStartedAt:"2026-10-02"}:{})});
}
try {
  await client.query("BEGIN");
  const a=await schoolFixture("Unified A",3);
  const b=await schoolFixture("Unified B",1);
  assert.deepEqual(await enrollmentIntegrity(query,a.schoolId),{placement:0,promotion:0,missing:0});
  assert.equal(await examIntegrity(query,a.schoolId),0);
  await client.query('UPDATE "StudentExamMark" SET "marksObtained"=120 WHERE "studentEnrollmentId"=$1 AND "examScheduleId"=$2',[b.enrollments[0],b.schedules[0]]);
  assert.equal(await examIntegrity(query,a.schoolId),0);
  assert.equal(await examIntegrity(query,b.schoolId),1);
  await client.query('UPDATE "StudentExamMark" SET "marksObtained"=20 WHERE "studentEnrollmentId"=$1 AND "examScheduleId"=$2',[b.enrollments[0],b.schedules[0]]);
  await followup(a,2);
  assert.equal(await repeatedFailures(query,a.schoolId,day),1,"missing marks and open support are excluded");
  assert.equal(await repeatedFailures(query,b.schoolId,day),1,"other school remains independent");
  assert.equal(await repeatedFailures(query,randomUUID(),day),0);
  const id=await followup(a,0,true);
  assert.equal(await repeatedFailures(query,a.schoolId,day),0,"open support removes review signal");
  const evidence=await readImprovementEvidence(query,{schoolId:a.schoolId,teacherId:a.teacherId});
  assert.equal(evidence.length,1);
  assert.equal(evidence[0].id,id);
  assert.equal(evidence[0].baseline,20);
  assert.equal(evidence[0].reassessment,25);
  assert.deepEqual(await readImprovementEvidence(query,{schoolId:b.schoolId,enrollmentId:a.enrollments[0]}),[]);
  assert.deepEqual(await readImprovementEvidence(query,{schoolId:a.schoolId,teacherId:b.teacherId}),[]);
  await client.query('UPDATE "TeacherAllocation" SET active=false WHERE "teacherId"=$1',[a.teacherId]);
  assert.deepEqual(await readImprovementEvidence(query,{schoolId:a.schoolId,teacherId:a.teacherId}),[]);
  for(const [school,amount] of [[a,100],[b,500]]){
    await insert("FeePayment",{schoolId:school.schoolId,studentEnrollmentId:school.enrollments[0],receiptNo:"CI-1",paymentDate:day,amount,paymentMode:"CASH"});
  }
  assert.deepEqual(await financialEvidence(query,a.schoolId,day),{receipts:1,collected:100,allocationReview:1,gatewayReview:0,unlinkedPaidOrders:0});
  assert.equal((await financialEvidence(query,b.schoolId,day)).collected,500);
  assert.equal((await financialEvidence(query,randomUUID(),day)).receipts,0);
  await client.query('UPDATE "School" SET "automationPaused"=true WHERE id=$1',[a.schoolId]);
  assert.equal((await client.query('SELECT "automationPaused" FROM "School" WHERE id=$1',[b.schoolId])).rows[0].automationPaused,false);
  console.log("PASS: unified financial/academic SQL, missing results, allocation review, teacher access, tenant separation and pause isolation");
} finally {
  await client.query("ROLLBACK");
  await client.end();
}

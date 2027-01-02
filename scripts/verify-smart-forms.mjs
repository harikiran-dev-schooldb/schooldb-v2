import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

// Never run these write fixtures against Neon or any shared database.
const url = new URL(process.env.DATABASE_URL ?? "");
if (process.env.CI !== "true" || !["localhost", "127.0.0.1"].includes(url.hostname) || url.pathname !== "/schooldb") {
  throw Error("Smart Forms fixtures require the disposable CI schooldb database.");
}
// Resolve application aliases and extensionless TypeScript source imports for
// Node's built-in TS runner. Package resolution remains unchanged.
registerHooks({ resolve(specifier, context, nextResolve) {
  let candidate;
  if (specifier.startsWith("@/")) candidate = new URL("../src/" + specifier.slice(2), import.meta.url);
  else if (specifier.startsWith(".") && context.parentURL?.startsWith("file:")) candidate = new URL(specifier, context.parentURL);
  if (candidate) {
    const path = fileURLToPath(candidate);
    const choices = [path + ".ts", path.replace(/\.js$/, ".ts")];
    for (const choice of choices) if (choice !== path && existsSync(choice)) return nextResolve(new URL(choice, "file:").href, context);
  }
  return nextResolve(specifier, context);
}});
const { prisma } = await import("../src/lib/prisma.ts");
const { feePlanRepository } = await import("../src/features/fees/repositories/fee-plan.repository.ts");
const { createIdempotentFeePayment, resolvePendingFeePayment } = await import("../src/features/fee-payments/repositories/fee-payment.repository.ts");
const date = new Date("2026-07-01");
const actor = randomUUID();
async function fixture() {
  const school = await prisma.school.create({data:{name:"CI Smart Forms",slug:"ci-forms-"+randomUUID(),allowPartialTermPayments:true}});
  const schoolId = school.id;
  const syllabus = await prisma.syllabus.create({data:{schoolId,name:"CI syllabus"}});
  const branch = await prisma.academicBranch.create({data:{schoolId,syllabusId:syllabus.id,name:"CI branch"}});
  const klass = await prisma.class.create({data:{schoolId,branchId:branch.id,name:"Grade 5"}});
  const section = await prisma.section.create({data:{classId:klass.id,name:"A"}});
  const year = await prisma.academicYear.create({data:{schoolId,name:"2026-27",startDate:new Date("2026-06-01"),endDate:new Date("2027-05-31"),active:true}});
  const student = await prisma.student.create({data:{schoolId,admissionNo:"CI-1",gender:"MALE",dob:new Date("2016-01-01"),status:"ACTIVE"}});
  const enrollment = await prisma.studentEnrollment.create({data:{schoolId,studentId:student.id,academicYearId:year.id,classId:klass.id,sectionId:section.id}});
  const category = await prisma.feeCategory.create({data:{schoolId,name:"Tuition"}});
  const input = {academicYearId:year.id,name:"CI Plan",appliesToAllClasses:true,classIds:[],items:[{feeCategoryId:category.id,frequency:"CUSTOM",amount:200,mandatory:true,customInstallments:[{name:"Term 1",amount:200,sequence:1,dueDate:"2026-07-01"}]}]};
  const plan = await feePlanRepository.create(schoolId,input);
  const item = plan.items[0];
  const assigned = await prisma.studentFee.create({data:{schoolId,studentEnrollmentId:enrollment.id,feePlanId:plan.id}});
  const feeItem = await prisma.studentFeeItem.create({data:{studentFeeId:assigned.id,feePlanItemId:item.id,feeCategoryId:category.id,amount:200,finalAmount:200}});
  const installment = await prisma.studentFeeInstallment.create({data:{studentFeeItemId:feeItem.id,name:"Term 1",amount:200,payableAmount:200,dueDate:date,sequence:1}});
  return {schoolId,input,plan,item,enrollment,installment};
}
try {
  const a=await fixture(), b=await fixture();
  assert.equal(await prisma.feePlanCustomInstallment.count({where:{feePlanItemId:a.item.id}}),1);
  const invalid={...a.input,name:"Invalid",items:[{...a.input.items[0],customInstallments:[{name:"Bad",amount:200,sequence:1,dueDate:"2029-07-01"}]}]};
  await assert.rejects(feePlanRepository.create(a.schoolId,invalid));
  assert.equal(await prisma.feePlan.count({where:{schoolId:a.schoolId,name:"Invalid"}}),0);
  await assert.rejects(feePlanRepository.create(a.schoolId,{...a.input,name:"Cross tenant",items:b.input.items}));
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const metadata={...a.input,name:"Renamed",items:a.input.items.map(({customInstallments: _schedule,...item})=>item)};
  await feePlanRepository.update(a.plan.id,a.schoolId,metadata);
  assert.equal(await prisma.feePlanCustomInstallment.count({where:{feePlanItemId:a.item.id}}),1);
  await assert.rejects(feePlanRepository.update(a.plan.id,a.schoolId,{...metadata,items:[{...metadata.items[0],amount:201}]}));
  const input={studentEnrollmentId:a.enrollment.id,allocations:[{studentFeeInstallmentId:a.installment.id,amount:25.25}],paymentDate:"2026-07-01",paymentMode:"CASH",remarks:"Partial term payment"};
  const key=randomUUID();
  const [first,second]=await Promise.all([createIdempotentFeePayment(a.schoolId,actor,input,key),createIdempotentFeePayment(a.schoolId,actor,input,key)]);
  assert.equal(first.payment.id,second.payment.id);
  assert.equal(Number(first.replayed)+Number(second.replayed),1);
  assert.equal(await prisma.feePayment.count({where:{schoolId:a.schoolId}}),1);
  assert.equal(Number((await prisma.studentFeeInstallment.findUniqueOrThrow({where:{id:a.installment.id}})).paidAmount),25.25);
  await assert.rejects(createIdempotentFeePayment(a.schoolId,actor,{...input,remarks:"changed"},key));
  await assert.rejects(createIdempotentFeePayment(b.schoolId,actor,input,key));
  await assert.rejects(resolvePendingFeePayment(a.schoolId,randomUUID(),key));
  assert.equal((await resolvePendingFeePayment(a.schoolId,actor,key)).paymentId,first.payment.id);
  const canceled=randomUUID();
  assert.equal((await resolvePendingFeePayment(a.schoolId,actor,canceled)).outcome,"CANCELED");
  await assert.rejects(createIdempotentFeePayment(a.schoolId,actor,input,canceled));
  const failed=randomUUID();
  await assert.rejects(createIdempotentFeePayment(a.schoolId,actor,{...input,allocations:[{studentFeeInstallmentId:a.installment.id,amount:500}]},failed));
  assert.equal(await prisma.offlineMutationReceipt.count({where:{id:failed}}),0);
  const race=randomUUID();
  const [,resolved]=await Promise.allSettled([createIdempotentFeePayment(a.schoolId,actor,input,race),resolvePendingFeePayment(a.schoolId,actor,race)]);
  assert.equal(resolved.status,"fulfilled");
  const final=await resolvePendingFeePayment(a.schoolId,actor,race);
  assert.ok(["RECORDED","CANCELED"].includes(final.outcome));
  assert.equal(await prisma.feePayment.count({where:{schoolId:a.schoolId}}),final.outcome==="RECORDED"?2:1);
  assert.equal(await prisma.feePayment.count({where:{schoolId:b.schoolId}}),0);
  const lifecycle = await fixture();
  const lifecycleActor = await prisma.user.create({data:{clerkUserId:"ci-lifecycle-"+randomUUID(),email:"ci-"+randomUUID()+"@example.invalid"}});
  const { studentEnrollmentService } = await import("../src/features/student-enrollments/services/student-enrollment.service.ts");
  const { archiveAdmissionForReuse } = await import("../src/features/admissions/admission-number-reuse.ts");
  const oldClass = await prisma.class.findUniqueOrThrow({where:{id:lifecycle.enrollment.classId}});
  const newClass = await prisma.class.create({data:{schoolId:lifecycle.schoolId,branchId:oldClass.branchId,name:"Grade 6"}});
  const newSection = await prisma.section.create({data:{classId:newClass.id,name:"A"}});
  await prisma.feePlan.update({where:{id:lifecycle.plan.id},data:{appliesToAllClasses:false,classes:{create:{classId:oldClass.id}}}});
  await prisma.feePlan.create({data:{schoolId:lifecycle.schoolId,academicYearId:lifecycle.enrollment.academicYearId,name:"Corrected plan",appliesToAllClasses:false,classes:{create:{classId:newClass.id}},items:{create:{feeCategoryId:lifecycle.item.feeCategoryId,frequency:"CUSTOM",amount:300,installments:{create:{name:"Term 1",amount:300,dueDate:date,sequence:1}}}}}});
  const posted = await createIdempotentFeePayment(lifecycle.schoolId,lifecycleActor.id,{studentEnrollmentId:lifecycle.enrollment.id,allocations:[{studentFeeInstallmentId:lifecycle.installment.id,amount:80}],paymentDate:"2026-07-01",paymentMode:"CASH",remarks:"Partial term payment"},randomUUID());
  const preview = await studentEnrollmentService.previewClassChange(lifecycle.enrollment.id,lifecycle.schoolId,newClass.id);
  assert.equal(preview.canChange,true,JSON.stringify(preview.blockers));
  assert.equal(preview.paidCorrection.transferredPaise,8000);
  const update={studentId:lifecycle.enrollment.studentId,academicYearId:lifecycle.enrollment.academicYearId,classId:newClass.id,sectionId:newSection.id,active:true,paidClassCorrection:{fingerprint:preview.paidCorrection.fingerprint,reason:"Correct wrong class admission"}};
  await assert.rejects(studentEnrollmentService.update(lifecycle.enrollment.id,lifecycle.schoolId,{...update,paidClassCorrection:{...update.paidClassCorrection,fingerprint:"0".repeat(64)}},lifecycleActor.id));
  assert.equal((await prisma.studentEnrollment.findUniqueOrThrow({where:{id:lifecycle.enrollment.id}})).classId,oldClass.id);
  await studentEnrollmentService.update(lifecycle.enrollment.id,lifecycle.schoolId,update,lifecycleActor.id);
  const preserved=await prisma.feePayment.findUniqueOrThrow({where:{id:posted.payment.id},include:{allocations:true}});
  assert.equal(preserved.receiptNo,posted.payment.receiptNo);
  assert.equal(Number(preserved.amount),80);
  assert.equal(preserved.receiptContext.className,oldClass.name);
  assert.equal(preserved.status,"SUCCESS");
  assert.equal(Number((await prisma.studentFeeInstallment.findUniqueOrThrow({where:{id:lifecycle.installment.id}})).paidAmount),0);
  const corrected=await prisma.studentFeeInstallment.findUniqueOrThrow({where:{id:preserved.allocations[0].studentFeeInstallmentId}});
  assert.equal(Number(corrected.paidAmount),80);
  assert.equal(Number(corrected.payableAmount),300);
  const captured=await prisma.feeTermBalanceSnapshot.create({data:{schoolId:lifecycle.schoolId,academicYearId:lifecycle.enrollment.academicYearId,academicYearName:"2026-27",termName:"Term 1",capturedByUserId:lifecycleActor.id,rowCount:1,rows:[{outstanding:220}]}});
  await assert.rejects(prisma.feeTermBalanceSnapshot.update({where:{id:captured.id},data:{rows:[{outstanding:0}]}}));
  const archived=await prisma.$transaction(async tx=>{
    await tx.student.update({where:{id:lifecycle.enrollment.studentId},data:{status:"INACTIVE"}});
    await tx.studentEnrollment.update({where:{id:lifecycle.enrollment.id},data:{active:false}});
    await tx.studentFee.updateMany({where:{schoolId:lifecycle.schoolId,studentEnrollmentId:lifecycle.enrollment.id},data:{active:false}});
    const event=await tx.studentActivity.create({data:{schoolId:lifecycle.schoolId,studentId:lifecycle.enrollment.studentId,enrollmentId:lifecycle.enrollment.id,type:"STATUS_CHANGED",title:"Cancelled",sourceType:"ADMISSION_CANCELLATION",sourceId:lifecycle.enrollment.id,metadata:{admissionNoAtCancellation:"CI-1"}}});
    await archiveAdmissionForReuse(tx,{schoolId:lifecycle.schoolId,admissionNo:"CI-1",expectedCancellationId:event.id,reason:"Approved new admission",actorUserId:lifecycleActor.id});
    return tx.student.create({data:{schoolId:lifecycle.schoolId,admissionNo:"CI-1",admissionNumberReused:true,gender:"FEMALE",dob:new Date("2017-01-01")}});
  },{isolationLevel:"Serializable"});
  assert.notEqual(archived.id,lifecycle.enrollment.studentId);
  assert.equal((await prisma.student.findUniqueOrThrow({where:{id:lifecycle.enrollment.studentId}})).archivedAdmissionNo,"CI-1");
  assert.equal((await prisma.feePayment.findUniqueOrThrow({where:{id:posted.payment.id}})).studentEnrollmentId,lifecycle.enrollment.id);
  await assert.rejects(prisma.student.update({where:{id:lifecycle.enrollment.studentId},data:{status:"ACTIVE"}}));
  await assert.rejects(prisma.studentEnrollment.update({where:{id:lifecycle.enrollment.id},data:{active:true}}));
  assert.equal((await prisma.feeTermBalanceSnapshot.findUniqueOrThrow({where:{id:captured.id}})).rows[0].outstanding,220);
  console.log("PASS: real fee-plan/payment repositories, concurrent retries, tenant isolation, cancellation race, rollback, paid-class allocation correction, immutable historical snapshot and distinct reused admission identity.");
} finally {
  await prisma.$disconnect();
}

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
  const school = await prisma.school.create({data:{name:"CI Smart Forms",slug:"ci-forms-"+randomUUID()}});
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
  const metadata={...a.input,name:"Renamed",items:a.input.items.map(({customInstallments: _schedule,...item})=>item)};
  await feePlanRepository.update(a.plan.id,a.schoolId,metadata);
  assert.equal(await prisma.feePlanCustomInstallment.count({where:{feePlanItemId:a.item.id}}),1);
  await assert.rejects(feePlanRepository.update(a.plan.id,a.schoolId,{...metadata,items:[{...metadata.items[0],amount:201}]}));
  const input={studentEnrollmentId:a.enrollment.id,allocations:[{studentFeeInstallmentId:a.installment.id,amount:25.25}],paymentDate:"2026-07-01",paymentMode:"CASH"};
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
  console.log("PASS: real fee-plan and payment repositories, concurrent retries, tenant isolation, cancellation race and rollback.");
} finally {
  await prisma.$disconnect();
}

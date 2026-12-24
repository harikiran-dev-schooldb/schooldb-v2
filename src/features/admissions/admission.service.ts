import { writeAuditLog, type AuditActor } from "@/lib/audit";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { isRouteAllowed } from "@/lib/route-access";
import { ADMISSION_APPROVAL, approvalDueAt, approvalPendingKey, canDecideApproval, sameApprovalRevision } from "@/features/governance/policy";
import { finalApprovalError } from "./approval-policy";
import { notifyAdmissionEvent } from "@/features/admissions/event-alerts";
import { randomBytes } from "node:crypto";

import type { AdmissionApplicationStatus, Prisma } from "@/generated/prisma/client";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { archiveAdmissionForReuse } from "./admission-number-reuse";
import { publicSchoolLogoUrl } from "@/lib/school-branding";
import { queueAdmissionWhatsappUpdate } from "@/features/whatsapp/service";

import type { PublicAdmissionInput } from "./admission.schema";
import { assessAge } from "./age-policy";
import { stagesReady } from "./intake-policy";
import { documentsReady, usableFeePlan } from "./lifecycle-policy";
import { readAdmissionAgePolicy } from "./age-policy.schema";
import { readPlanning } from "./planning-policy";
import { requiresSeatWaitlist } from "./pipeline-policy";

function applicationNumber() {
  return `APP-${new Date().getFullYear()}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

function contactNumbers(input: PublicAdmissionInput) {
  return [input.fatherPhone, input.motherPhone, input.guardianPhone].filter(
    (value): value is string => Boolean(value),
  );
}

import {
  findActiveClassesByIds,
  findAdmissionPrintApplication,
  findAdmissionsAnalyticsCounts,
  findAdmissionsDashboardMetrics,
  findAdmissionsEnabledYears,
  findAdmissionsPipelineData,
  findAdmissionsSetupCounts,
  findAllSchoolAcademicYears,
  findOpenAdmissionEnquiryForUndertaking,
  findPublicEnquirySchool,
  findPublicTrackSchool,
  findSchoolAdmissionSetting,
  groupAdmissionApplicationsByStatus,
} from "./admission.repository";
import { admissionWorkspaceOptions } from "./workspace.service";
import {
  calculateExactAge,
  eligibleClassIds,
  validCalendarDate,
} from "./age-policy";

export async function admissionPublicEnquiryOptions(schoolSlug: string) {
  return findPublicEnquirySchool(schoolSlug);
}

export async function admissionPublicTrackSchool(schoolSlug: string) {
  return findPublicTrackSchool(schoolSlug);
}

export async function getAdmissionSeatCounts(schoolId: string) {
  const groups = await groupAdmissionApplicationsByStatus(schoolId);
  const counts: Record<
    string,
    { admitted: number; pending: number; reserved: number }
  > = {};
  for (const row of groups) {
    const key = `${row.academicYearId}:${row.applyingClassId}`;
    const entry = counts[key] ?? { admitted: 0, pending: 0, reserved: 0 };
    if (row.status === "CONVERTED") entry.admitted += row._count._all;
    else if (row.status === "APPROVED") entry.reserved += row._count._all;
    else if (
      ["DRAFT", "SUBMITTED", "UNDER_REVIEW", "WAITLISTED"].includes(row.status)
    ) {
      entry.pending += row._count._all;
    }
    counts[key] = entry;
  }
  return counts;
}

export async function getAdmissionsDashboardData(
  schoolId: string,
  requestedYearId: string | undefined,
  now: Date,
) {
  const years = await findAdmissionsEnabledYears(schoolId);
  const year = years.find((item) => item.id === requestedYearId) ?? years[0];
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const dashboard = year
    ? await findAdmissionsDashboardMetrics(schoolId, year.id, now, weekAgo)
    : null;
  return { years, year, dashboard };
}

export async function getAdmissionsAnalyticsData(
  schoolId: string,
  requestedYearId?: string,
) {
  const years = await findAdmissionsEnabledYears(schoolId);
  const year = years.find((item) => item.id === requestedYearId) ?? years[0];
  if (!year) return { years, year: null, data: null };
  const [enquiries, applications, classes, sources, lostReasons] =
    await findAdmissionsAnalyticsCounts(schoolId, year.id);
  return {
    years,
    year,
    data: { enquiries, applications, classes, sources, lostReasons },
  };
}

export async function getAdmissionsPipelineData(params: {
  schoolId: string;
  academicYearId: string;
  classId?: string;
  admin: boolean;
  actorMemberId: string;
  now: Date;
}) {
  const [columns, openEnquiries, groups, dueTasks] =
    await findAdmissionsPipelineData(params);
  return { columns, openEnquiries, groups, dueTasks };
}

export async function getAdmissionsSettingsData(schoolId: string) {
  const [options, setting, allYears] = await Promise.all([
    admissionWorkspaceOptions(schoolId),
    findSchoolAdmissionSetting(schoolId),
    findAllSchoolAcademicYears(schoolId),
  ]);
  return { options, setting, allYears };
}

export async function getAdmissionsSetupData(schoolId: string) {
  const [options, [syllabi, branches, activeSections, staff, setting]] =
    await Promise.all([
      admissionWorkspaceOptions(schoolId),
      findAdmissionsSetupCounts(schoolId),
    ]);
  return { options, syllabi, branches, activeSections, staff, setting };
}

export async function getAdmissionPrintApplication(
  schoolId: string,
  id: string,
) {
  return findAdmissionPrintApplication(schoolId, id);
}

export async function getAdmissionEnquiryUndertakingData(
  schoolId: string,
  id: string,
) {
  const record = await findOpenAdmissionEnquiryForUndertaking(schoolId, id);
  if (!record) return null;
  const dob = record.dob?.toISOString().slice(0, 10) ?? "";
  const policy = readAdmissionAgePolicy(record.academicYear.admissionAgePolicy);
  if (
    !policy ||
    !policy.rules[record.classId] ||
    (dob &&
      (!validCalendarDate(dob) ||
        assessAge(dob, policy, record.classId).status !== "INELIGIBLE"))
  ) {
    return null;
  }
  const age = calculateExactAge(dob, policy.ageAsOfDate);
  const classes = await findActiveClassesByIds(
    schoolId,
    eligibleClassIds(dob, policy),
  );
  return {
    record,
    dob,
    policy,
    age,
    classes,
    rule: policy.rules[record.classId],
  };
}

export async function admissionPublicOptions(schoolSlug: string) {
  const school = await prisma.school.findUnique({
    where: { slug: schoolSlug },
    select: {
      id: true,
      name: true,
      logo: true,
      academicYears: {
        where: { active: true, admissionsEnabled: true },
        orderBy: { startDate: "desc" },
        take: 1,
        select: { id: true, name: true, admissionAgePolicy: true },
      },
      classes: {
        where: { active: true },
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          sections: {
            where: { active: true },
            orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
            select: { id: true, name: true },
          },
        },
      },
    },
  });
  if (!school) throw new ApiError(404, "School not found.");
  return {
    ...school,
    academicYears: school.academicYears.map((year) => ({ ...year, admissionAgePolicy: readAdmissionAgePolicy(year.admissionAgePolicy) })),
    logo: publicSchoolLogoUrl(schoolSlug, school.logo),
  };
}

export async function submitAdmission(schoolSlug: string, input: PublicAdmissionInput) {
  const school = await prisma.school.findUnique({ where: { slug: schoolSlug }, select: { id: true, name: true } });
  if (!school) throw new ApiError(404, "School not found.");

  const [academicYear, applyingClass, preferredSection] = await Promise.all([
    prisma.academicYear.findFirst({ where: { id: input.academicYearId, schoolId: school.id, active: true, admissionsEnabled: true }, select: { id: true, admissionAgePolicy: true } }),
    prisma.class.findFirst({ where: { id: input.applyingClassId, schoolId: school.id, active: true }, select: { id: true } }),
    input.preferredSectionId
      ? prisma.section.findFirst({ where: { id: input.preferredSectionId, classId: input.applyingClassId, active: true }, select: { id: true } })
      : Promise.resolve(null),
  ]);
  if (!academicYear || !applyingClass || (input.preferredSectionId && !preferredSection)) {
    throw new ApiError(400, "Admissions are closed or the selected year, class, or section is unavailable.");
  }

  const agePolicy = readAdmissionAgePolicy(academicYear.admissionAgePolicy);
  if (academicYear.admissionAgePolicy !== null && !agePolicy) throw new ApiError(503, "Age eligibility policy needs school administrator review.");
  const age = assessAge(input.dob, agePolicy, applyingClass.id);
  if (age.status === "INVALID_DATE" || age.status === "INELIGIBLE") {
    throw new ApiError(400, "The date of birth does not meet the selected class's age limits. Contact the school for guidance.");
  }

  const phones = contactNumbers(input);
  const duplicateFilters: Prisma.AdmissionApplicationWhereInput[] = [];
  if (input.studentAadhar) duplicateFilters.push({ studentAadhar: input.studentAadhar });
  if (phones.length) {
    duplicateFilters.push({
      studentName: { equals: input.studentName, mode: "insensitive" },
      dob: new Date(`${input.dob}T00:00:00`),
      OR: [
        { fatherPhone: { in: phones } },
        { motherPhone: { in: phones } },
        { guardianPhone: { in: phones } },
      ],
    });
  }

  if (duplicateFilters.length) {
    const duplicate = await prisma.admissionApplication.findFirst({
      where: { schoolId: school.id, status: { notIn: ["REJECTED", "CONVERTED"] }, OR: duplicateFilters },
      select: { applicationNo: true },
    });
    if (duplicate) throw new ApiError(409, `An application already exists (${duplicate.applicationNo}).`);
  }
  if (input.studentAadhar) {
    const existingStudent = await prisma.student.findFirst({ where: { schoolId: school.id, studentAadhar: input.studentAadhar }, select: { admissionNo: true } });
    if (existingStudent) throw new ApiError(409, "This Aadhaar number already belongs to an enrolled student.");
  }

  const { website: _website, applicationConsent: _applicationConsent, ...data } = input;
  void _website;
  void _applicationConsent;
  const application = await prisma.admissionApplication.create({
    data: {
      ...data,
      applicationNo: applicationNumber(),
      schoolId: school.id,
      dob: new Date(`${input.dob}T00:00:00`),
      history: { create: { toStatus: "SUBMITTED", changedBy: "Family application" } },
    },
    select: { id: true, applicationNo: true, studentName: true, status: true, submittedAt: true },
  });
  await notifyAdmissionEvent(school.id,"APPLICATION",application.id);
  await queueAdmissionWhatsappUpdate({ schoolId: school.id, applicationId: application.id, applicationNo: application.applicationNo, studentName: application.studentName, phone: input.fatherPhone || input.motherPhone || input.guardianPhone, status: application.status, schoolName: school.name });
  return application;
}

const transitions: Record<AdmissionApplicationStatus, AdmissionApplicationStatus[]> = {
  DRAFT: ["SUBMITTED"],
  SUBMITTED: ["UNDER_REVIEW", "APPROVED", "WAITLISTED", "REJECTED"],
  UNDER_REVIEW: ["APPROVED", "WAITLISTED", "REJECTED"],
  APPROVED: ["UNDER_REVIEW", "WAITLISTED", "REJECTED"],
  WAITLISTED: ["UNDER_REVIEW", "APPROVED", "REJECTED"],
  REJECTED: ["UNDER_REVIEW"],
  CONVERTED: [],
};

export async function changeAdmissionStatus(input: {
  id: string;
  schoolId: string;
  status: AdmissionApplicationStatus;
  note: string | null;
  changedBy: string;
  actor: AuditActor;
  approvalRequestId?: string;
  decisionNote?: string;
}) {
  if(input.actor.schoolId!==input.schoolId)throw new ApiError(403,"School scope mismatch.");
  if(input.approvalRequestId && (input.status!=="APPROVED" || !input.decisionNote?.trim()))throw new ApiError(400,"A decision reason is required.");
  const application = await runSerializableTransaction(async tx=>{
  const member=await tx.membership.findFirst({where:{schoolId:input.schoolId,userId:input.actor.userId,isActive:true,role:{in:["SUPER_ADMIN","SCHOOL_ADMIN","RECEPTIONIST"]}},include:{school:true}});
  if(!member||!hasModuleAccess(member,"ADMISSIONS","MANAGE")||!isRouteAllowed(member.school,"admissions"))throw new ApiError(403,"Admissions management access required.");
  const current = await tx.admissionApplication.findFirst({ where: { id: input.id, schoolId: input.schoolId }, select: { status: true, academicYearId:true, applyingClassId:true, entranceStage: true, interviewStage: true, updatedAt: true, ageUndertaking:true, documentReviewRequired:true, documents:{where:{schoolId:input.schoolId},select:{reviewStatus:true}} } });
  if (!current) throw new ApiError(404, "Application not found.");
  if (!transitions[current.status].includes(input.status)) throw new ApiError(400, "This status change is not allowed.");
  if (input.status === "APPROVED" && !stagesReady(current.entranceStage, current.interviewStage)) throw new ApiError(400, "Complete or waive required entrance and interview stages before approval.");
  if (input.status === "APPROVED" && !documentsReady(current.documentReviewRequired,current.documents)) throw new ApiError(400,"Complete required document verification before approval.");
  const governance=input.status==="APPROVED"?await tx.governancePolicy.findUnique({where:{schoolId_kind:{schoolId:input.schoolId,kind:ADMISSION_APPROVAL}}}):null;
  const submitting=Boolean(governance?.enabled&&!input.approvalRequestId);
  if(input.status==="APPROVED"){
    const policy=await tx.schoolAdmissionSetting.findUnique({where:{schoolId:input.schoolId},select:{adminFinalApproval:true,reviewBeforeApproval:true}});
    const approvalError=finalApprovalError(!submitting&&(policy?.adminFinalApproval??false),policy?.reviewBeforeApproval??false,member.role,current.status);
    if(!submitting&&current.ageUndertaking!=null&&!["SUPER_ADMIN","SCHOOL_ADMIN"].includes(member.role))throw new ApiError(403,"Administrator approval is required for an age-undertaking application.");
    if(approvalError)throw new ApiError(403,approvalError);
    const year=await tx.academicYear.findFirst({where:{id:current.academicYearId,schoolId:input.schoolId},select:{admissionPlanning:true,admissionsEnabled:true}});
    if(!year?.admissionsEnabled)throw new ApiError(400,"Admissions are not enabled for this academic year.");
    const plan=readPlanning(year.admissionPlanning)[current.applyingClassId];
    if(plan?.enforceCapacity){const scope={schoolId:input.schoolId,academicYearId:current.academicYearId,applyingClassId:current.applyingClassId};const occupied=await tx.admissionApplication.count({where:{...scope,status:{in:["APPROVED","CONVERTED"]}}});if(requiresSeatWaitlist(plan.seatCapacity,true,occupied,0))throw new ApiError(409,"Class admission limit reached. Move this application to the waitlist.");}
  }
  if(input.status==="APPROVED"){
    const pending=await tx.governanceRequest.findUnique({where:{schoolId_pendingKey:{schoolId:input.schoolId,pendingKey:approvalPendingKey(input.id)}}});
    if(input.approvalRequestId){
      if(!governance?.enabled||!pending||pending.id!==input.approvalRequestId||pending.entityId!==input.id||pending.kind!==ADMISSION_APPROVAL||!canDecideApproval({actorUserId:member.userId,actorRole:member.role,makerUserId:pending.makerUserId,checkerUserId:pending.checkerUserId,status:pending.status}))throw new ApiError(403,"A different authorized checker is required.");
      if(!sameApprovalRevision(pending.entityRevision,current.updatedAt))throw new ApiError(409,"Application changed. Reject or cancel the request and resubmit.");
      const claimed=await tx.governanceRequest.updateMany({where:{id:pending.id,schoolId:input.schoolId,status:"PENDING"},data:{status:"APPROVED",pendingKey:null,decisionUserId:member.userId,decisionName:input.changedBy,decisionNote:input.decisionNote!.trim(),decidedAt:new Date()}});
      if(claimed.count!==1)throw new ApiError(409,"This request is no longer pending.");
      await writeAuditLog(tx,{actor:input.actor,module:"ADMISSIONS",action:"UPDATE",entityType:"GOVERNANCE_REQUEST",entityId:pending.id,summary:"Independent admission approval recorded.",metadata:{applicationId:input.id,makerUserId:pending.makerUserId}});
    }else if(governance?.enabled||pending){
      if(!governance?.enabled)throw new ApiError(409,"Resolve the pending approval first.");
      const target=await tx.admissionApplication.findFirstOrThrow({where:{id:input.id,schoolId:input.schoolId},select:{id:true,applicationNo:true,studentName:true,status:true,updatedAt:true}});
      if(pending){
        if(pending.makerUserId!==member.userId)throw new ApiError(409,"Approval already pending. Open the Approval Inbox.");
        if(!sameApprovalRevision(pending.entityRevision,current.updatedAt))throw new ApiError(409,"Application changed. Cancel the stale request and resubmit.");
        return {...target,approvalRequested:true};
      }
      const eligible=await tx.membership.count({where:{schoolId:input.schoolId,isActive:true,role:{in:["SUPER_ADMIN","SCHOOL_ADMIN"]},userId:governance.checkerUserId?{equals:governance.checkerUserId,not:member.userId}:{not:member.userId}}});
      if(!eligible)throw new ApiError(409,"No independent active checker is available.");
      const request=await tx.governanceRequest.create({data:{schoolId:input.schoolId,kind:ADMISSION_APPROVAL,entityId:input.id,entityLabel:target.applicationNo,entityRevision:current.updatedAt,makerUserId:member.userId,makerName:input.changedBy,checkerUserId:governance.checkerUserId,requestNote:input.note,pendingKey:approvalPendingKey(input.id),dueAt:approvalDueAt(new Date(),governance.dueHours)}});
      await writeAuditLog(tx,{actor:input.actor,module:"ADMISSIONS",action:"CREATE",entityType:"GOVERNANCE_REQUEST",entityId:request.id,summary:"Submitted admission for independent approval.",metadata:{applicationId:input.id}});
      return {...target,approvalRequested:true};
    }
  }
  const updated=await tx.admissionApplication.update({
    where: { id: input.id, schoolId: input.schoolId, status: current.status, updatedAt: current.updatedAt },
    data: {
      status: input.status,
      notes: input.note,
      reviewedAt: new Date(),
      history: { create: { fromStatus: current.status, toStatus: input.status, note: input.note, changedBy: input.changedBy } },
    },
    select: { id: true, applicationNo: true, studentName: true, status: true, updatedAt:true },
  });
  if(input.approvalRequestId)await writeAuditLog(tx,{actor:input.actor,module:"ADMISSIONS",action:"UPDATE",entityType:"ADMISSION_APPLICATION",entityId:updated.id,summary:"Approved admission through maker-checker workflow.",metadata:{before:current.status,after:updated.status,requestId:input.approvalRequestId}});
  return {...updated,approvalRequested:false};
  });
  if(application.approvalRequested)return application;
  if (application.status !== "DRAFT") await notifyAdmissionEvent(input.schoolId,application.status,application.id,application.updatedAt.toISOString());
  const details = await prisma.admissionApplication.findUnique({ where: { id: application.id }, select: { fatherPhone: true, motherPhone: true, guardianPhone: true, whatsappOptIn: true, school: { select: { name: true } } } });
  if (details?.whatsappOptIn) await queueAdmissionWhatsappUpdate({ schoolId: input.schoolId, applicationId: application.id, applicationNo: application.applicationNo, studentName: application.studentName, phone: details.fatherPhone || details.motherPhone || details.guardianPhone, status: application.status, schoolName: details.school.name });
  return application;
}

export async function convertAdmission(input: {
  id: string;
  schoolId: string;
  admissionNo: string;
  reuse?: { cancellationId: string; reason: string };
  reuseActorRole?: string;
  sectionId: string;
  rollNo: number | null;
  feePlanId?: string;
  isRte?: boolean;
  changedBy: string;
  performedByUserId: string;
}) {
  const application = await prisma.admissionApplication.findFirst({
    where: { id: input.id, schoolId: input.schoolId },
    include: { school: { select: { name: true } }, documents:{select:{reviewStatus:true}} },
  });
  if (!application) throw new ApiError(404, "Application not found.");
  if (application.status !== "APPROVED") throw new ApiError(400, "Approve the application before converting it.");
  if (!stagesReady(application.entranceStage, application.interviewStage)) throw new ApiError(400, "Complete required review stages before conversion.");

  if (!documentsReady(application.documentReviewRequired,application.documents)) throw new ApiError(400,"Complete required document verification before conversion.");
  const [section, duplicateAadhar] = await Promise.all([
    prisma.section.findFirst({ where: { id: input.sectionId, classId: application.applyingClassId, active: true }, select: { id: true } }),
    application.studentAadhar
      ? prisma.student.findFirst({ where: { schoolId: input.schoolId, studentAadhar: application.studentAadhar }, select: { id: true } })
      : Promise.resolve(null),
  ]);
  if (!section) throw new ApiError(400, "Choose a valid section for the applying class.");
  if (duplicateAadhar) throw new ApiError(409, "A student with this Aadhaar number already exists.");

  const primaryPhone = application.fatherPhone || application.motherPhone || application.guardianPhone;
  const result = await prisma.$transaction(async (tx) => {
    const claimed = await tx.admissionApplication.updateMany({
      where: { id: application.id, schoolId: input.schoolId, status: "APPROVED", updatedAt:application.updatedAt, studentId: null, entranceStage: { in: ["NOT_REQUIRED","PASSED"] }, interviewStage: { in: ["NOT_REQUIRED","PASSED"] } },
      data: { status: "CONVERTED", convertedAt: new Date() },
    });
    if (claimed.count !== 1) throw new ApiError(409, "This application has already been converted.");
    if(application.documentReviewRequired){const docs=await tx.admissionDocument.findMany({where:{applicationId:application.id,schoolId:input.schoolId},select:{reviewStatus:true}});if(!documentsReady(true,docs))throw new ApiError(409,"Document verification changed.");}
    const plan=input.feePlanId?await tx.feePlan.findFirst({where:{id:input.feePlanId,schoolId:input.schoolId,academicYearId:application.academicYearId,active:true,OR:[{appliesToAllClasses:true},{classes:{some:{classId:application.applyingClassId}}}]},include:{items:{include:{installments:true}}}}):null;
    if(input.feePlanId&&(!plan||!usableFeePlan(plan)))throw new ApiError(400,"Choose an active fee plan for this year and class with all installments generated.");
    const setting = await tx.schoolAdmissionSetting.upsert({
      where: { schoolId: input.schoolId },
      create: { schoolId: input.schoolId },
      update: {},
    });
    let admissionNo = input.admissionNo.trim();
    if (setting.automaticNumbering && input.reuse) throw new ApiError(409, "Reuse is available only in manual numbering mode.");
    if (setting.automaticNumbering) {
      const allocated = await tx.schoolAdmissionSetting.update({ where: { schoolId: input.schoolId }, data: { nextNumber: { increment: 1 } } });
      admissionNo = `${allocated.admissionPrefix}${String(allocated.nextNumber - 1).padStart(allocated.numberPadding, "0")}`;
    }
    if (!admissionNo) throw new ApiError(400, "Admission number is required when automatic numbering is disabled.");
    if (admissionNo.toUpperCase().startsWith("ARCHIVED-")) throw new ApiError(400, "Reserved admission number prefix.");
    if (input.reuse && !["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(input.reuseActorRole ?? "")) throw new ApiError(403, "Number reuse approval required.");
    const reused = input.reuse ? await archiveAdmissionForReuse(tx, { schoolId: input.schoolId, admissionNo, expectedCancellationId: input.reuse.cancellationId, reason: input.reuse.reason, actorUserId: input.performedByUserId }) : null;
    if (reused) admissionNo = reused.originalAdmissionNo;
    const duplicateAdmission = await tx.student.findFirst({ where: { schoolId: input.schoolId, admissionNo: { equals: admissionNo, mode: "insensitive" } }, select: { id: true } });
    if (duplicateAdmission) throw new ApiError(409, "Admission number already exists.");
    const student = await tx.student.create({
      data: {
        schoolId: input.schoolId,
        admissionNo,
        username: `STD_${admissionNo}`,
        admissionNumberReused: Boolean(reused),
        fullName: application.studentName,
        gender: application.gender,
        dob: application.dob,
        isRte: input.isRte ?? false,
        joinedDate: new Date(),
        phone: primaryPhone,
        email: application.email,
        studentAadhar: application.studentAadhar,
        apaarId: application.apaarId,
        fatherName: application.fatherName,
        fatherPhone: application.fatherPhone,
        motherName: application.motherName,
        motherPhone: application.motherPhone,
        guardianName: application.guardianName,
        guardianPhone: application.guardianPhone,
        guardianRelation: application.guardianRelation,
        address: application.address,
        city: application.city,
        district: application.district,
        state: application.state,
        pincode: application.pincode,
        medicalConditions: application.medicalConditions,
        transportRequired: application.transportRequired,
        whatsappOptIn: application.whatsappOptIn,
        whatsappOptInAt: application.whatsappOptIn ? new Date() : null,
      },
      select: { id: true, admissionNo: true, fullName: true },
    });
    if (reused) {
      await tx.studentActivity.create({ data: { schoolId: input.schoolId, studentId: student.id, type: "PROFILE_UPDATED", title: "Reused admission number assigned to new student", sourceType: "ADMISSION_NUMBER_REUSE", sourceId: reused.cancellationId, performedByUserId: input.performedByUserId, metadata: { previousStudentId: reused.previousStudentId, cancellationId: reused.cancellationId, admissionNo, reason: input.reuse!.reason } } });
      await tx.auditLog.create({ data: { schoolId: input.schoolId, actorUserId: input.performedByUserId, actorName: input.changedBy, actorRole: input.reuseActorRole!, module: "ADMISSIONS", action: "CORRECT", entityType: "ADMISSION_NUMBER_REUSE", entityId: student.id, summary: "Reused a cancelled admission number for a distinct new student; prior financial and academic records retained.", metadata: { previousStudentId: reused.previousStudentId, cancellationId: reused.cancellationId, admissionNo, reason: input.reuse!.reason } } });
    }
    await tx.accountProvisionJob.create({data:{schoolId:input.schoolId,kind:"STUDENT",subjectId:student.id,requestedByUserId:input.performedByUserId}});
    const enrollment=await tx.studentEnrollment.create({
      data: {
        schoolId: input.schoolId,
        studentId: student.id,
        academicYearId: application.academicYearId,
        classId: application.applyingClassId,
        sectionId: input.sectionId,
        rollNo: input.rollNo,
        admissionDate: new Date(),
      },
    });
    if(plan){const rte=input.isRte??false;const fee=await tx.studentFee.create({data:{schoolId:input.schoolId,studentEnrollmentId:enrollment.id,feePlanId:plan.id,items:{create:plan.items.map(item=>({feePlanItemId:item.id,feeCategoryId:item.feeCategoryId,amount:item.amount,rteWaiver:rte?item.amount:0,concession:0,finalAmount:rte?0:item.amount,installments:{create:item.installments.map(i=>({feeInstallmentId:i.id,name:i.name,amount:i.amount,rteWaiver:rte?i.amount:0,concession:0,payableAmount:rte?0:i.amount,paidAmount:0,dueDate:i.dueDate,status:rte?"WAIVED":"PENDING",sequence:i.sequence,periodStart:i.periodStart,periodEnd:i.periodEnd}))}}))}},select:{id:true}});await tx.studentActivity.create({data:{schoolId:input.schoolId,studentId:student.id,enrollmentId:enrollment.id,type:"FEE_ASSIGNED",title:"Fee plan assigned at admission",description:plan.name,sourceType:"STUDENT_FEE",sourceId:fee.id,performedByUserId:input.performedByUserId}});}
    await tx.studentActivity.create({
      data: { schoolId: input.schoolId, studentId: student.id, type: "STUDENT_CREATED", title: "Converted from online admission", description: `Application ${application.applicationNo} was approved and converted into a student profile.`, performedByUserId: input.performedByUserId },
    });
    await tx.admissionApplication.update({
      where: { id: application.id },
      data: {
        studentId: student.id,
        history: { create: { fromStatus: "APPROVED", toStatus: "CONVERTED", note: `Student admission ${admissionNo} created.`, changedBy: input.changedBy } },
      },
    });
    return student;
  },{isolationLevel:"Serializable"});

  await notifyAdmissionEvent(input.schoolId,"CONVERTED",application.id);
  const loginAccess = { status: "SKIPPED" as const, accounts: [], message: "Login setup queued automatically." };
  if (application.whatsappOptIn) {
    await queueAdmissionWhatsappUpdate({
      schoolId: input.schoolId,
      applicationId: application.id,
      applicationNo: application.applicationNo,
      studentName: application.studentName,
      phone: application.fatherPhone || application.motherPhone || application.guardianPhone,
      status: "CONVERTED",
      schoolName: application.school.name,
    });
  }
  return { ...result, loginAccess };
}

import { prisma } from "@/lib/prisma";

import { sendAnnouncementPush } from "./push";
import { appointmentKey } from "@/features/admissions/reminder-policy";

const MAX_PUSH_ATTEMPTS = 3;
const STALE_JOB_MS = 10 * 60 * 1000;
const RETRY_DELAYS_MS = [60_000, 5 * 60_000, 30 * 60_000] as const;

type QueueableAnnouncement = {
  id: string;
  schoolId: string;
  publishedAt?: Date;
};

function retryAt(attempts: number, now = new Date()) {
  const delay = RETRY_DELAYS_MS[Math.min(Math.max(attempts - 1, 0), RETRY_DELAYS_MS.length - 1)];
  return new Date(now.getTime() + delay);
}

export async function queueAnnouncementPush(announcement: QueueableAnnouncement) {
  try {
    return await prisma.pushDeliveryJob.create({
      data: {
        schoolId: announcement.schoolId,
        announcementId: announcement.id,
        nextAttemptAt: announcement.publishedAt ?? new Date(),
      },
    });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return prisma.pushDeliveryJob.findUnique({
        where: { announcementId: announcement.id },
      });
    }
    throw error;
  }
}

export async function processPushDeliveryJob(jobId: string) {
  const now = new Date();
  const claimed = await prisma.pushDeliveryJob.updateMany({
    where: {
      id: jobId,
      status: { in: ["QUEUED", "FAILED"] },
      attempts: { lt: MAX_PUSH_ATTEMPTS },
      nextAttemptAt: { lte: now },
    },
    data: {
      status: "PROCESSING",
      attempts: { increment: 1 },
      startedAt: now,
      lastError: null,
    },
  });
  if (claimed.count !== 1) return null;

  const job = await prisma.pushDeliveryJob.findUnique({
    where: { id: jobId },
    include: { announcement: true },
  });
  if (!job) return null;

  try {
    const a=job.announcement;
    let cancelled=a.archived || Boolean(a.expiresAt && a.expiresAt<=now);
    if(a.sourceType==="ADMISSION_REMINDER"||a.sourceType==="ADMISSION_STAFF_REMINDER"){
      const setting=await prisma.schoolAdmissionSetting.findUnique({where:{schoolId:job.schoolId},select:{admissionRemindersEnabled:true}});
      cancelled ||= !setting?.admissionRemindersEnabled;
    }
    if(a.sourceType==="ADMISSION_STAFF_REMINDER"){
      cancelled ||= process.env.ADMISSION_STAFF_REMINDERS_ENABLED!=="true";
      if(a.sourceId){
        const app=await prisma.admissionApplication.findFirst({where:{id:a.sourceId,schoolId:job.schoolId,academicYear:{schoolId:job.schoolId,admissionsEnabled:true},status:{in:["SUBMITTED","UNDER_REVIEW","WAITLISTED"]}},select:{id:true,entranceAt:true,entranceStage:true,entranceMemberId:true,interviewAt:true,interviewStage:true,interviewMemberId:true}});
        const valid=app&&((app.entranceStage==="SCHEDULED"&&app.entranceAt&&app.entranceMemberId&&app.entranceAt>now&&appointmentKey(job.schoolId,app.id,"entrance",app.entranceMemberId,app.entranceAt)===a.dedupeKey)||(app.interviewStage==="SCHEDULED"&&app.interviewAt&&app.interviewMemberId&&app.interviewAt>now&&appointmentKey(job.schoolId,app.id,"interview",app.interviewMemberId,app.interviewAt)===a.dedupeKey));
        cancelled ||= !valid;
      }
    }
    if(cancelled){
      await prisma.pushDeliveryJob.update({where:{id:job.id},data:{status:"COMPLETED",completedAt:now,lastError:"Notice expired, archived or disabled."}});
      return null;
    }
    const delivery = await sendAnnouncementPush(job.announcement);
    if (delivery.skipped) {
      throw new Error("Push provider delivery did not complete.");
    }
    await prisma.pushDeliveryJob.update({
      where: { id: job.id },
      data: {
        status: "COMPLETED",
        completedAt: new Date(),
        lastError: null,
      },
    });
    return delivery;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Push delivery failed";
    await prisma.pushDeliveryJob.update({
      where: { id: job.id },
      data: {
        status: "FAILED",
        nextAttemptAt: retryAt(job.attempts),
        lastError: message.slice(0, 1000),
      },
    });
    console.error("PUSH DELIVERY JOB FAILED", { jobId: job.id, error });
    return null;
  }
}

export async function deliverAnnouncementPushDurably(
  announcement: QueueableAnnouncement,
) {
  const job = await queueAnnouncementPush(announcement);
  if (!job || job.nextAttemptAt > new Date()) {
    return { sent: 0, failed: 0, skipped: false, queued: true };
  }
  const delivery = await processPushDeliveryJob(job.id);
  return delivery ?? { sent: 0, failed: 0, skipped: true, queued: true };
}

export async function processPendingPushDeliveries(limit = 20) {
  const staleBefore = new Date(Date.now() - STALE_JOB_MS);
  await prisma.pushDeliveryJob.updateMany({
    where: {
      status: "PROCESSING",
      startedAt: { lt: staleBefore },
      attempts: { lt: MAX_PUSH_ATTEMPTS },
    },
    data: {
      status: "QUEUED",
      nextAttemptAt: new Date(),
      lastError: "Recovered after an interrupted worker.",
    },
  });
  await prisma.pushDeliveryJob.updateMany({
    where: {
      status: "PROCESSING",
      startedAt: { lt: staleBefore },
      attempts: { gte: MAX_PUSH_ATTEMPTS },
    },
    data: {
      status: "FAILED",
      lastError: "Delivery worker was interrupted on its final attempt.",
    },
  });

  const jobs = await prisma.pushDeliveryJob.findMany({
    where: {
      status: { in: ["QUEUED", "FAILED"] },
      attempts: { lt: MAX_PUSH_ATTEMPTS },
      nextAttemptAt: { lte: new Date() },
    },
    orderBy: [{ nextAttemptAt: "asc" }, { createdAt: "asc" }],
    take: limit,
    select: { id: true },
  });

  let completed = 0;
  for (const job of jobs) {
    const result = await processPushDeliveryJob(job.id);
    if (result && !result.skipped) completed += 1;
  }
  return { selected: jobs.length, completed };
}

export const pushDeliveryQueuePolicy = {
  maxAttempts: MAX_PUSH_ATTEMPTS,
  staleJobMs: STALE_JOB_MS,
  retryDelaysMs: RETRY_DELAYS_MS,
};

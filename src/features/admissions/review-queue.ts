import type { Prisma } from "@/generated/prisma/client";
import { schoolDayBounds, type ReviewQueueFilter } from "./review-queue-policy";
export function admissionReviewWhere(filter: ReviewQueueFilter | undefined, now: Date): Prisma.AdmissionApplicationWhereInput {
  const {start,end} = schoolDayBounds(now);
  const active = {status:{in:["SUBMITTED","UNDER_REVIEW","WAITLISTED"] as const}};
  switch(filter) {
    case "entrance-today": return {status:{in:[...active.status.in]},entranceStage:"SCHEDULED",entranceAt:{gte:start,lt:end}};
    case "interview-today": return {status:{in:[...active.status.in]},interviewStage:"SCHEDULED",interviewAt:{gte:start,lt:end}};
    case "documents": return {status:{in:[...active.status.in]},documentReviewRequired:true,OR:[{documents:{none:{}}},{documents:{some:{reviewStatus:{not:"VERIFIED"}}}}]};
    case "stalled": return {status:{in:[...active.status.in,"DRAFT"]},updatedAt:{lt:new Date(now.getTime()-3*86400000)}};
    case "approved": return {status:"APPROVED"};
    case "waitlisted": return {status:"WAITLISTED"};
    default: return {};
  }
}

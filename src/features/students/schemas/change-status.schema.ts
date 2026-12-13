import { z } from "zod";

export const changeStudentStatusSchema = z.object({
  status: z.enum([
    "ACTIVE",
    "TC_ISSUED",
    "ALUMNI",
    "DROPPED",
    "NOT_COMING",
    "INACTIVE",
  ]),

  remarks: z.string().optional(),
  admissionCancellation: z.boolean().optional(),
}).refine(data => !data.admissionCancellation || (data.status === "INACTIVE" && !!data.remarks?.trim() && data.remarks.trim().length <= 500), { message: "Cancellation requires a reason of up to 500 characters and inactive status.", path: ["remarks"] });
import { z } from "zod";

export const ALUMNI_ENGAGEMENT_STATUSES = [
  "UNCONTACTED",
  "CONTACTED",
  "ENGAGED",
  "MENTOR",
  "DONOR",
  "DO_NOT_CONTACT",
] as const;

const optionalText = (length: number) =>
  z.string().trim().max(length).nullable().transform((value) => value || null).optional();

export const listAlumniSchema = z.object({
  search: z.string().trim().max(100).optional().default(""),
  studentId: z.string().trim().min(1).max(100).optional(),
  graduationYear: z.coerce.number().int().min(1950).max(2200).optional(),
  engagementStatus: z.enum(ALUMNI_ENGAGEMENT_STATUSES).optional(),
});

export const createAlumniSchema = z.object({
  studentId: z.string().trim().min(1),
  graduationYear: z.coerce.number().int().min(1950).max(2200),
  graduationClass: optionalText(120),
  contactConsent: z.boolean().optional().default(false),
});

export const updateAlumniSchema = z.object({
  graduationYear: z.coerce.number().int().min(1950).max(2200).optional(),
  graduationClass: optionalText(120),
  currentCity: optionalText(120),
  higherEducation: optionalText(300),
  occupation: optionalText(160),
  organization: optionalText(160),
  linkedinUrl: z.union([z.literal(""), z.string().trim().url().max(500)]).nullable()
    .transform((value) => value || null).optional(),
  contactConsent: z.boolean().optional(),
  engagementStatus: z.enum(ALUMNI_ENGAGEMENT_STATUSES).optional(),
  lastContactedAt: z.union([z.literal(""), z.string().datetime()]).nullable()
    .transform((value) => value ? new Date(value) : null).optional(),
  notes: optionalText(2000),
}).refine((value) => Object.keys(value).length > 0, "Provide at least one update.");

export const updateOwnAlumniSchema = z.object({
  currentCity: optionalText(120),
  higherEducation: optionalText(300),
  occupation: optionalText(160),
  organization: optionalText(160),
  linkedinUrl: z.union([z.literal(""), z.string().trim().url().max(500)]).nullable()
    .transform((value) => value || null).optional(),
  contactConsent: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "Provide at least one update.");

export function engagementLabel(status: typeof ALUMNI_ENGAGEMENT_STATUSES[number]) {
  return status.split("_").map((part) => part.charAt(0) + part.slice(1).toLowerCase()).join(" ");
}

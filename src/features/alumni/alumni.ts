import { z } from "zod";
import { compareRoster } from "../../lib/roster-order.ts";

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
  graduationClass: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export function canContactAlumnus(profile: { contactConsent: boolean; engagementStatus: string }) {
  return profile.contactConsent && profile.engagementStatus !== "DO_NOT_CONTACT";
}

export function compareAlumniRegister(
  first: { id: string; graduationYear: number; graduationClass: string | null; student: { admissionNo: string } },
  second: { id: string; graduationYear: number; graduationClass: string | null; student: { admissionNo: string } },
) {
  const roster = (item: typeof first) => {
    const label = item.graduationClass?.trim() ?? "";
    const parts = label.split(/\s*[-–·]\s*/);
    const combined = parts.length === 1 ? label.match(/^(.*?)\s+([A-Z])$/) : null;
    return { id: item.id, className: combined?.[1] ?? parts[0], sectionName: combined?.[2] ?? parts[1] ?? "\uffff", admissionNo: item.student.admissionNo };
  };
  return second.graduationYear - first.graduationYear || compareRoster(roster(first), roster(second));
}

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

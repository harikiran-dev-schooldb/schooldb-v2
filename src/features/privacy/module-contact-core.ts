import { z } from "zod";
import { SCHOOL_CONTACT_INVENTORY } from "./contact-inventory-core.ts";

export const MODULE_CONTACT_TYPES = ["Teacher", "AdmissionApplication", "AdmissionEnquiry", "TransportVehicle", "StudentHealthRecord", "PickupAuthorization", "VisitorLog", "SupportTicket", "WhatsappRecipient"] as const;
export const moduleContactType = z.enum(MODULE_CONTACT_TYPES);
export type ModuleContactType = z.infer<typeof moduleContactType>;

export const MODULE_CONTACT_SOURCE_COLUMNS = {
  Teacher: "teacherId",
  AdmissionApplication: "admissionApplicationId",
  AdmissionEnquiry: "admissionEnquiryId",
  TransportVehicle: "transportVehicleId",
  StudentHealthRecord: "studentHealthRecordId",
  PickupAuthorization: "pickupAuthorizationId",
  VisitorLog: "visitorLogId",
  SupportTicket: "supportTicketId",
  WhatsappRecipient: "whatsappRecipientId",
} as const;

export function moduleContactFields(type: ModuleContactType): readonly string[] {
  return SCHOOL_CONTACT_INVENTORY.find(entry => entry.table === type)!.fields;
}

export function moduleContactPreviewEnabled(env: Record<string, string | undefined>) {
  return env.SCHOOLDB_STAGING_ENABLED === "true" && env.SCHOOLDB_MODULE_CONTACT_PREVIEW_ENABLED === "true";
}

export function moduleContactFixtureAllowed(env: Record<string, string | undefined>, type: ModuleContactType, sourceId: string) {
  return moduleContactPreviewEnabled(env) && (env.SCHOOLDB_MODULE_CONTACT_FIXTURES ?? "").split(",").map(value => value.trim()).includes(type + ":" + sourceId);
}

export function moduleContactPayload(type: ModuleContactType, source: Record<string, unknown>) {
  const result: Record<string, string> = {};
  for (const field of moduleContactFields(type)) {
    const value = source[field];
    if (value === null) continue;
    if (typeof value !== "string") throw new Error("Unexpected module contact field.");
    result[field] = value;
  }
  return result;
}

export function moduleContactMatches(expected: Record<string, string>, actual: unknown) {
  if (!actual || typeof actual !== "object" || Array.isArray(actual)) return false;
  const record = actual as Record<string, unknown>;
  return Object.keys(record).length === Object.keys(expected).length && Object.keys(expected).every(field => Object.hasOwn(record, field) && record[field] === expected[field]);
}

export function moduleContactAad(input: { schoolId: string; type: ModuleContactType; sourceId: string; recordId: string; keyVersion: number }) {
  return JSON.stringify(["schooldb:module-contact:v1", input.schoolId, input.type, input.sourceId, input.recordId, input.keyVersion]);
}

export const moduleContactScopeSchema = z.object({ type: moduleContactType, sourceId: z.string().min(1).max(100) }).strict();
export const moduleContactCopySchema = moduleContactScopeSchema.extend({
  id: z.string().uuid(), sourceUpdatedAt: z.string().datetime(), keyVersion: z.number().int().positive(),
  ciphertext: z.string().regex(/^[A-Za-z0-9_-]+$/).min(24).max(20000),
  nonce: z.string().regex(/^[A-Za-z0-9_-]{16}$/), formatVersion: z.literal(1),
}).strict();
export const moduleContactReviewSchema = moduleContactScopeSchema.extend({
  action: z.literal("review"), id: z.string().uuid(), sourceUpdatedAt: z.string().datetime(),
  recordUpdatedAt: z.string().datetime(), keyVersion: z.number().int().positive(),
  ciphertext: moduleContactCopySchema.shape.ciphertext, nonce: moduleContactCopySchema.shape.nonce,
}).strict();

// Re-copy only an explicitly selected synthetic fixture. Both revisions are
// required; a fresh copy must be reviewed again before being counted.
export const moduleContactRefreshSchema = moduleContactCopySchema.extend({
  action: z.literal("refresh"),
  expectedRecordUpdatedAt: z.string().datetime(),
}).strict();

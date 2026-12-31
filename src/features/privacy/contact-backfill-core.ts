import { z } from "zod";
import { MODULE_CONTACT_TYPES } from "./module-contact-core.ts";

export const CONTACT_BACKFILL_TYPES = ["Student", ...MODULE_CONTACT_TYPES] as const;
export const contactBackfillType = z.enum(CONTACT_BACKFILL_TYPES);
export type ContactBackfillType = z.infer<typeof contactBackfillType>;

// Separate from the privacy-mode release gate: this enables copy-only migration
// for exact school IDs. No default school, wildcard, deletion or cutover switch.
export function contactBackfillEnabled(env: Record<string, string | undefined>, schoolId: string) {
  return env.SCHOOLDB_CONTACT_BACKFILL_ENABLED === "true" && !!schoolId &&
    (env.SCHOOLDB_CONTACT_BACKFILL_SCHOOL_IDS ?? "").split(",").map(id => id.trim()).includes(schoolId);
}

const identity = z.object({
  type: contactBackfillType, sourceId: z.string().min(1).max(100),
  sourceUpdatedAt: z.string().datetime(), id: z.string().uuid(),
  keyVersion: z.number().int().positive(),
});
export const contactBackfillInput = z.discriminatedUnion("action", [
  identity.extend({
    action: z.literal("copy"),
    ciphertext: z.string().regex(/^[A-Za-z0-9_-]+$/).min(24).max(20000),
    nonce: z.string().regex(/^[A-Za-z0-9_-]{16}$/),
  }).strict(),
  identity.extend({
    action: z.literal("review"), recordUpdatedAt: z.string().datetime(),
    outcome: z.enum(["MATCH", "MISMATCH", "UNREADABLE"]),
  }).strict(),
]);
export type ContactBackfillInput = z.infer<typeof contactBackfillInput>;

export type BackfillRecord = {
  sourceId: string; sourceUpdatedAt: string; recordId: string;
  payload: Record<string, string>;
  copy: null | { id: string; ciphertext: string; nonce: string; keyVersion: number;
    updatedAt: string; formatVersion: number; algorithm: string };
};
export type BackfillPage = {
  schoolId: string; type: ContactBackfillType; keyVersion: number;
  records: BackfillRecord[]; nextCursor: string | null;
};

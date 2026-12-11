import { createHash } from "node:crypto";

export function sensitiveSessionFingerprint(schoolId: string, sessionId: string) {
  return createHash("sha256").update(JSON.stringify(["schooldb:sensitive-session:v1", schoolId, sessionId])).digest("hex");
}

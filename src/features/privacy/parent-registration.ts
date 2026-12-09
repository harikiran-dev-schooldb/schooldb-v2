import { createHash, randomBytes } from "node:crypto";

export const DEFAULT_PARENT_INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function createParentInvitationToken() {
  return randomBytes(32).toString("base64url");
}

export function parentInvitationTokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function isParentInvitationToken(value: string) {
  return /^[A-Za-z0-9_-]{43}$/.test(value);
}

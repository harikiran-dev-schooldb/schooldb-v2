import { z } from "zod";
import { normalizeLoginEmail, normalizeIndianMobile, emailHash, phoneHash } from "./otp-identifiers.ts";

export const registeredEmailInput = z.string().trim().max(254).refine(value => value === "" || (!!normalizeLoginEmail(value) && !value.toLowerCase().endsWith("@schooldb.example.com")), "Enter a real registered email address.").optional();

export function staffEmailDisplay(input: { loginEmailManaged: boolean; loginEmail: string | null; loginEmailVerifiedAt: Date | null; user: { email: string } }) {
  const legacy = normalizeLoginEmail(input.user.email);
  const email = input.loginEmailManaged ? input.loginEmail : legacy && !legacy.endsWith("@schooldb.example.com") ? legacy : null;
  return { email: email ?? "", emailStatus: !email ? "NOT_REGISTERED" : !input.loginEmailManaged ? "EXISTING" : input.loginEmailVerifiedAt ? "VERIFIED" : "PENDING" };
}

/** Re-check managed staff credentials against the original login challenge at redemption. */
export function managedStaffChallengeMatches(schoolId:string, hash:string, membership:{loginEmailManaged:boolean;loginEmail:string|null;loginEmailVerifiedAt:Date|null}, phone:string|null) {
  if(!membership.loginEmailManaged)return true;
  const digits=normalizeIndianMobile(phone??"");
  return (!!digits && phoneHash(schoolId,digits)===hash) || (!!membership.loginEmail && !!membership.loginEmailVerifiedAt && emailHash(schoolId,membership.loginEmail)===hash);
}

/** Retry explicit registration if the contact was saved but the login email was not. */
export function teacherEmailNeedsRegistration(
  value: string | undefined,
  contact: string | null,
  registered: string | null,
) {
  if (value === undefined) return false;
  const normalized = (email: string | null) => (email ?? "").trim().toLowerCase();
  return normalized(value) !== normalized(contact) || normalized(value) !== normalized(registered);
}

/** Call only after the original email OTP has been validated. */
export function pendingStaffEmailMatches(schoolId: string, hash: string, membership: {loginEmailManaged: boolean; loginEmail: string | null; loginEmailVerifiedAt: Date | null}) {
  return membership.loginEmailManaged && !membership.loginEmailVerifiedAt && !!membership.loginEmail && emailHash(schoolId, membership.loginEmail) === hash;
}

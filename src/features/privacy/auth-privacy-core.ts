import { createHmac } from "node:crypto";
import { normalizeIndianMobile, normalizeLoginEmail } from "../auth/otp-identifiers.ts";

const STAFF_ROLES = new Set(["SUPER_ADMIN","SCHOOL_ADMIN","TEACHER","ACCOUNTANT","RECEPTIONIST"]);

export function emailOtpConfigured(env:Record<string,string|undefined>) {
  return Boolean(env.RESEND_API_KEY?.trim() && env.AUTH_EMAIL_FROM?.trim() && env.CLERK_SECRET_KEY?.trim());
}

export function schoolDbEmailOtpEnabled(env:Record<string,string|undefined>) {
  const explicitlyEnabled = env.SCHOOLDB_EMAIL_OTP_ENABLED === "true" || env.SCHOOLDB_STAGING_ENABLED === "true";
  return explicitlyEnabled && emailOtpConfigured(env);
}

export function emailFallbackStatus(member:{role:string;loginEmailManaged:boolean;loginEmail:string|null;loginEmailVerifiedAt:Date|null}) {
  if(!STAFF_ROLES.has(member.role)) return "FAMILY_PATH_UNVERIFIED" as const;
  if(!member.loginEmailManaged) return "LEGACY_PATH_UNVERIFIED" as const;
  const email=normalizeLoginEmail(member.loginEmail??"");
  if(!email || email.endsWith("@schooldb.example.com")) return "NO_REGISTERED_EMAIL" as const;
  if(!member.loginEmailVerifiedAt) return "EMAIL_NOT_VERIFIED" as const;
  return "VERIFIED_STAFF_EMAIL" as const;
}

// Foundation only: deliberately NOT used to resolve live OTP accounts.
// A dedicated 256-bit secret must be stored outside PostgreSQL. A keyed lookup
// is pseudonymization, not school-controlled encryption.
export function privateMobileLookupToken(input:{schoolId:string;phone:string;secret:Uint8Array;keyVersion:number}) {
  const phone=normalizeIndianMobile(input.phone);
  if(!phone || !input.schoolId || input.secret.byteLength!==32 || !Number.isSafeInteger(input.keyVersion) || input.keyVersion<1) throw new Error("Invalid private mobile lookup configuration.");
  return createHmac("sha256",input.secret).update(JSON.stringify(["schooldb:mobile-lookup:v1",input.keyVersion,input.schoolId,phone])).digest("hex");
}

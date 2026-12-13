import { createHash } from "node:crypto";

export function normalizeIndianMobile(value: string) {
  const digits = value.replace(/\D/g, "");
  const national =
    digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
  return /^[6-9]\d{9}$/.test(national) ? national : null;
}

export function normalizeLoginEmail(value: string) {
  const email = value.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

export type ManagedPhoneIdentifierMode = "CLERK" | "SCHOOLDB_OTP";

export function managedClerkPhoneIdentifier(
  phone: string | null | undefined,
  mode: ManagedPhoneIdentifierMode,
) {
  return mode === "CLERK" ? normalizeIndianMobile(phone ?? "") : null;
}

export function managedClerkIdentifiers(input: {
  externalId: string;
  email?: string | null;
  phone?: string | null;
}) {
  const email = normalizeLoginEmail(input.email ?? "");
  const phone = normalizeIndianMobile(input.phone ?? "");
  const identity = createHash("sha256")
    .update(input.externalId)
    .digest("hex")
    .slice(0, 20);
  const fallbackEmail = `account_${identity}@schooldb.example.com`;

  return {
    emails: email ? [email, fallbackEmail] : [fallbackEmail],
    phones: phone ? [`+91${phone}`] : [],
  };
}

export function phoneHash(schoolId: string, phone: string) {
  return createHash("sha256").update(`${schoolId}:${phone}`).digest("hex");
}

export function emailHash(schoolId: string, email: string) {
  return createHash("sha256")
    .update(`${schoolId}:email:${email}`)
    .digest("hex");
}

/** New student identities use SchoolDB's verified OTP/Google flow, not
 * globally unique Clerk contact identifiers. Preserve legacy native accounts. */
export function shouldUseSchoolDbStudentIdentifiers(input: {
  role: string;
  existingEmails?: readonly string[];
  existingPhones?: readonly string[];
}) {
  if (input.role !== "STUDENT") return false;
  return !(input.existingPhones ?? []).length &&
    (input.existingEmails ?? []).every((email) =>
      /^account_[a-f0-9]{20}@schooldb\.example\.com$/i.test(email),
    );
}

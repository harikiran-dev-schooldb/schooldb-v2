import { z } from "zod";
import { normalizeLoginEmail } from "@/features/auth/otp-identifiers";

export const registeredEmailInput = z.string().trim().max(254).refine(value => value === "" || (!!normalizeLoginEmail(value) && !value.toLowerCase().endsWith("@schooldb.example.com")), "Enter a real registered email address.").optional();

export function staffEmailDisplay(input: { loginEmailManaged: boolean; loginEmail: string | null; loginEmailVerifiedAt: Date | null; user: { email: string } }) {
  const legacy = normalizeLoginEmail(input.user.email);
  const email = input.loginEmailManaged ? input.loginEmail : legacy && !legacy.endsWith("@schooldb.example.com") ? legacy : null;
  return { email: email ?? "", emailStatus: !email ? "NOT_REGISTERED" : !input.loginEmailManaged ? "EXISTING" : input.loginEmailVerifiedAt ? "VERIFIED" : "PENDING" };
}

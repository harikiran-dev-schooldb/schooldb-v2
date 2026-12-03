export type PrivacyPolicyRecord = {
  mode: "STANDARD" | "SCHOOL_ENCRYPTED" | "NO_COLLECTION";
  googleSignInEnabled: boolean;
  passkeyEnabled: boolean;
  emailOtpEnabled: boolean;
  mobileOtpEnabled: boolean;
  parentSelfRegistrationEnabled: boolean;
  accountMigrationStatus: "NOT_STARTED" | "READY" | "IN_PROGRESS" | "VERIFIED" | "BLOCKED";
  contactMigrationStatus: "NOT_STARTED" | "READY" | "IN_PROGRESS" | "VERIFIED" | "BLOCKED";
};

export const EXISTING_SCHOOL_PRIVACY_DEFAULTS: PrivacyPolicyRecord = {
  mode: "STANDARD",
  googleSignInEnabled: true,
  passkeyEnabled: false,
  emailOtpEnabled: true,
  mobileOtpEnabled: true,
  parentSelfRegistrationEnabled: false,
  accountMigrationStatus: "NOT_STARTED",
  contactMigrationStatus: "NOT_STARTED",
};

export const NEW_SCHOOL_PRIVACY_DEFAULTS: PrivacyPolicyRecord = {
  ...EXISTING_SCHOOL_PRIVACY_DEFAULTS,
  mobileOtpEnabled: false,
};

export function normalizeDesignation(value: string | null | undefined) {
  return (value ?? "").normalize("NFKC").trim().replace(/[^a-z0-9]+/gi, "_").replace(/^_+|_+$/g, "").toUpperCase();
}

export function isPrincipalDesignation(value: string | null | undefined) {
  return normalizeDesignation(value) === "PRINCIPAL";
}

export function canManageSchoolPrivacy(actor: { role: string; designation?: string | null }) {
  return actor.role === "SUPER_ADMIN" || (actor.role === "SCHOOL_ADMIN" && isPrincipalDesignation(actor.designation));
}

export function canOwnSchoolVault(actor: { role: string; designation?: string | null }) {
  return actor.role === "SCHOOL_ADMIN" && isPrincipalDesignation(actor.designation);
}

export function platformMobileOtpEnabled() {
  return process.env.PLATFORM_MOBILE_OTP_ENABLED !== "false";
}

export function platformGoogleSignInEnabled() {
  return Boolean(process.env.GOOGLE_SIGN_IN_ENABLED === "true" && process.env.GOOGLE_OAUTH_CLIENT_ID && process.env.GOOGLE_OAUTH_CLIENT_SECRET);
}

export function effectivePrivacyPolicy(policy: Partial<PrivacyPolicyRecord> | null | undefined) {
  const merged = { ...EXISTING_SCHOOL_PRIVACY_DEFAULTS, ...(policy ?? {}) };
  return {
    ...merged,
    googleSignInAvailable: merged.googleSignInEnabled && platformGoogleSignInEnabled(),
    // Clerk passkeys require a paid production plan. This instance intentionally
    // does not expose the feature, even if an older school policy stored `true`.
    passkeyAvailable: false,
    emailOtpAvailable: merged.emailOtpEnabled,
    mobileOtpAvailable: merged.mode === "STANDARD" && merged.mobileOtpEnabled && platformMobileOtpEnabled(),
    whatsappAvailable: merged.mode === "STANDARD",
  };
}

export function isAuthenticationMethodAvailable(
  policy: ReturnType<typeof effectivePrivacyPolicy>,
  method: "MOBILE_OTP" | "EMAIL_OTP" | "GOOGLE",
) {
  if (method === "MOBILE_OTP") return policy.mobileOtpAvailable;
  if (method === "EMAIL_OTP") return policy.emailOtpAvailable;
  return policy.googleSignInAvailable;
}

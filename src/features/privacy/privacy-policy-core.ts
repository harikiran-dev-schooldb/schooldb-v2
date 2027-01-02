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

/**
 * Display helper only. Designation strings MUST NEVER be used as an
 * authorization source for privacy governance or Contact Vault ownership.
 */
export function normalizeDesignation(value: string | null | undefined) {
  return (value ?? "").normalize("NFKC").trim().replace(/[^a-z0-9]+/gi, "_").replace(/^_+|_+$/g, "").toUpperCase();
}

/** Display helper only — non-authoritative for security decisions (CV-01). */
export function isPrincipalDesignation(value: string | null | undefined) {
  return normalizeDesignation(value) === "PRINCIPAL";
}

export type PrivacyAuthorityActor = {
  role: string;
  designation?: string | null;
  isActive?: boolean | null;
  isPrivacyAuthority?: boolean | null;
};

/**
 * Platform-level privacy configuration and non-sensitive operational status
 * (e.g., global feature flags, onboarding preflight). Never grants school
 * Contact Vault ownership or contact-request approval authority (CV-02).
 */
export function canConfigurePlatformPrivacy(actor: {
  role: string;
  isActive?: boolean | null;
}) {
  return actor.isActive !== false && actor.role === "SUPER_ADMIN";
}

/**
 * School-controlled privacy governance authority (CV-01 & CV-02).
 * Strictly requires an active SCHOOL_ADMIN explicitly holding
 * `isPrivacyAuthority === true`. Neither SUPER_ADMIN nor a display designation
 * named "Principal" confers this authority.
 */
export function canManageSchoolPrivacy(actor: PrivacyAuthorityActor) {
  return (
    actor.isActive !== false &&
    actor.role === "SCHOOL_ADMIN" &&
    actor.isPrivacyAuthority === true
  );
}

/**
 * School-controlled cryptographic Contact Vault ownership (CV-01 & CV-02).
 * Strictly requires an active SCHOOL_ADMIN with explicit `isPrivacyAuthority`.
 */
export function canOwnSchoolVault(actor: PrivacyAuthorityActor) {
  return (
    actor.isActive !== false &&
    actor.role === "SCHOOL_ADMIN" &&
    actor.isPrivacyAuthority === true
  );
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

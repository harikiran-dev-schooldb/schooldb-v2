const SCHOOL_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const RESERVED_PATH_SEGMENTS = new Set([
  "account-deletion",
  "about",
  "api",
  "contact",
  "faq",
  "choose-school",
  "login",
  "marketing",
  "onboarding",
  "pay",
  "privacy-policy",
  "refund-policy",
  "register",
  "security",
  "terms",
  "workspaces",
]);

const PUBLIC_PATH_PATTERNS = [
  /^\/$/,
  /^\/(?:account-deletion|about|contact|faq|privacy-policy|refund-policy|security|terms)\/?$/,
  // Only the public brand landing and demo are anonymous; business pages require Clerk and the platform-owner guard.
  /^\/marketing(?:\/demo)?\/?$/,
  /^\/choose-school\/?$/,
  /^\/login(?:\/.*)?$/,
  /^\/register(?:\/.*)?$/,
  /^\/onboarding\/?$/,
  /^\/api\/v1\/onboarding\/school\/?$/,
  /^\/pay\/cashfree\/[^/]+\/[^/]+(?:\/complete)?$/,
  /^\/[^/]+\/login(?:\/.*)?$/,
  /^\/[^/]+\/apply(?:\/.*)?$/,
  /^\/[^/]+\/parent-query(?:\/qr)?\/?$/,
  /^\/api\/v1\/public\/business\/enquiry$/,
  /^\/api\/health$/,
  /^\/api\/cron\/business-renewals$/,
  /^\/api\/cron\/whatsapp$/,
  /^\/api\/cron\/cashfree-reconciliation$/,
  /^\/api\/cron\/account-provisioning$/,
  /^\/api\/cron\/compliance$/,
  /^\/api\/cron\/reports$/,
  /^\/api\/cron\/push-delivery$/,
  /^\/api\/cron\/fee-reminders$/,
  /^\/api\/cron\/admissions-appointments$/,
  /^\/api\/cron\/communications$/,
  /^\/api\/v1\/public\/whatsapp\/webhook$/,
  /^\/api\/v1\/webhooks\/virtual-account$/,
  /^\/api\/v1\/webhooks\/communications\/email$/,
  /^\/api\/v1\/public\/payments\/cashfree\/webhook$/,
  /^\/api\/v1\/public\/payments\/cashfree\/orders\/[^/]+\/verify$/,
  /^\/api\/v1\/public\/auth\/(?:send-otp|verify-otp)$/,
  /^\/api\/v1\/public\/auth\/google\/(?:start|callback|redeem)$/,
  /^\/api\/v1\/public\/schools\/search\/?$/,
  /^\/api\/v1\/public\/schools\/[^/]+\/(?:branding|logo)\/?$/,
  /^\/api\/v1\/public\/admissions\/[^/]+(?:\/(?:track|documents|enquire))?$/,
  /^\/api\/v1\/public\/support\/[^/]+(?:\/(?:students|verify-otp))?\/?$/,
];

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATH_PATTERNS.some((pattern) => pattern.test(pathname));
}

export function isSchoolSlug(value: string): boolean {
  return SCHOOL_SLUG_PATTERN.test(value) && !RESERVED_PATH_SEGMENTS.has(value);
}

export function schoolSlugFromPath(pathname: string): string | null {
  const segment = pathname.split("/").filter(Boolean)[0];

  return segment && isSchoolSlug(segment) ? segment : null;
}

export function schoolSlugFromSameOriginReferer(
  referer: string | null,
  requestOrigin: string,
): string | null {
  if (!referer) return null;

  try {
    const url = new URL(referer);

    if (url.origin !== requestOrigin) return null;

    return schoolSlugFromPath(url.pathname);
  } catch {
    return null;
  }
}

export function requireSchoolSlug(value: string | null | undefined): string {
  const slug = value?.trim();

  if (!slug) {
    throw new Error("School context is required");
  }

  if (!isSchoolSlug(slug)) {
    throw new Error("Invalid school context");
  }

  return slug;
}

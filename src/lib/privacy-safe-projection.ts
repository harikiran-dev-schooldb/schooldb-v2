const REDACTED = "[protected]";

// Historical free text predates the Contact Vault. It is untrusted output: never
// return it verbatim from activity or audit APIs while privacy controls are active.
const SENSITIVE_PATTERNS: RegExp[] = [
  /\b(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g,
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
  /\b(?:recovery\s*code|otp|one[- ]time\s*(?:password|code)|private\s*key|encryption\s*key)\s*[:=-]\s*\S+/gi,
];

export function privacySafeText(value: string | null | undefined, fallback = "Activity recorded") {
  if (!value) return fallback;
  const normalized = value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 1000);
  if (!normalized) return fallback;
  return SENSITIVE_PATTERNS.reduce((text, pattern) => text.replace(pattern, REDACTED), normalized);
}

export function privacySafeReference(value: string | null | undefined) {
  if (!value || !/^[A-Za-z0-9_-]{1,128}$/.test(value)) return null;
  return value;
}

export function privacySafeAuditRow<T extends {
  summary: string;
  entityId: string | null;
  metadata?: unknown;
}>(row: T) {
  const { summary, entityId, metadata: _metadata, ...safe } = row;
  return {
    ...safe,
    summary: privacySafeText(summary, "Security activity recorded"),
    entityId: privacySafeReference(entityId),
    metadata: undefined,
  } as Omit<T, "summary" | "entityId" | "metadata"> & { summary: string; entityId: string | null; metadata: undefined };
}

export function privacySafeStudentActivity<T extends {
  title: string;
  description: string | null;
  metadata?: unknown;
  sourceId: string | null;
}>(row: T) {
  const { title, description, sourceId, metadata: _metadata, ...safe } = row;
  return {
    ...safe,
    title: privacySafeText(title),
    description: description ? privacySafeText(description, "") || null : null,
    sourceId: privacySafeReference(sourceId),
    metadata: undefined,
  } as Omit<T, "title" | "description" | "sourceId" | "metadata"> & { title: string; description: string | null; sourceId: string | null; metadata: undefined };
}

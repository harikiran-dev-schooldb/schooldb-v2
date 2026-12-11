import { createEventNotification } from "./events";
import { privacyNotificationContent, type PrivacyEventKind } from "./privacy-events-core";

export * from "./privacy-events-core";

export async function notifyPrivacyEvent(input: { schoolId: string; membershipId: string; kind: PrivacyEventKind; sourceId: string; eventKey: string }) {
  const copy = privacyNotificationContent(input.kind);
  return createEventNotification({
    schoolId: input.schoolId,
    ...copy,
    category: "PRIVACY_SECURITY",
    priority: input.kind === "SUSPICIOUS_ACCESS" || input.kind === "UNAUTHORIZED_DEVICE" ? "URGENT" : "NORMAL",
    targetType: "MEMBERSHIP",
    targetId: input.membershipId,
    targetLabel: "Protected school account",
    sourceType: "PRIVACY_EVENT",
    sourceId: input.sourceId,
    dedupeKey: `PRIVACY:${input.schoolId}:${input.membershipId}:${input.kind}:${input.eventKey}`,
  });
}

export async function queuePrivacyEvent(input: Parameters<typeof notifyPrivacyEvent>[0]) {
  try { return await notifyPrivacyEvent(input); }
  catch (error) {
    console.error("PRIVACY NOTIFICATION QUEUE FAILED", { schoolId: input.schoolId, kind: input.kind, sourceId: input.sourceId, error });
    return null;
  }
}

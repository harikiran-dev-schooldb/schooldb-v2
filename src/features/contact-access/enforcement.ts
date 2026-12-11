import { prisma } from "@/lib/prisma";

import { contactAccessPreviewEnabled, contactPrivacyBoundaryActive } from "./preview";

/**
 * Authoritative school boundary for every legacy contact path. This intentionally
 * performs a fresh lookup so activation, revocation and emergency hold take effect
 * without waiting for an application cache to expire.
 */
export async function contactPrivacyEnforced(schoolId: string) {
  const [policy, rollout, emergencyHold] = await Promise.all([
    prisma.schoolPrivacyPolicy.findUnique({ where: { schoolId }, select: { mode: true } }),
    prisma.schoolPrivacyRollout.findUnique({
      where: { schoolId },
      select: { productionEnabled: true, state: true },
    }),
    prisma.privacyRolloutEvent.findFirst({
      where: { schoolId, toState: "EMERGENCY_PROTECTION_HOLD" },
      select: { id: true },
    }),
  ]);
  return contactPrivacyBoundaryActive({
    previewEnabled: contactAccessPreviewEnabled(schoolId),
    privacyMode: policy?.mode,
    productionEnabled: rollout?.productionEnabled,
    rolloutState: rollout?.state,
    emergencyHoldRecorded: emergencyHold !== null,
  });
}

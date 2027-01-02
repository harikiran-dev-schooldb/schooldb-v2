import type { Prisma } from "@/generated/prisma/client";
import { ApiError } from "../../lib/errors.ts";
import { canOwnSchoolVault } from "./privacy-policy-core.ts";

/** Revalidate mutable authorization in the transaction that reads or writes Vault data. */
export async function requireCurrentVaultDevice(
  tx: Prisma.TransactionClient,
  actor: { id?: string; schoolId: string; userId: string },
  deviceId: string,
) {
  const [membership, device, vault] = await Promise.all([
    tx.membership.findFirst({
      where: { ...(actor.id ? { id: actor.id } : {}), schoolId: actor.schoolId, userId: actor.userId, isActive: true },
      select: { id: true, role: true, designation: true, isActive: true, isPrivacyAuthority: true, authorizationVersion: true },
    }),
    tx.vaultDevice.findFirst({
      where: { id: deviceId, schoolId: actor.schoolId, userId: actor.userId, status: "APPROVED", revokedAt: null },
      select: { id: true },
    }),
    tx.schoolVault.findUnique({ where: { schoolId: actor.schoolId }, select: { status: true, activeKeyVersion: true, ownerMembershipId: true } }),
  ]);
  if (!membership || !canOwnSchoolVault(membership) || !device) throw new ApiError(403, "Principal or Vault device authorization changed. Lock and sign in again.");
  if (!vault || vault.status !== "ACTIVE") throw new ApiError(409, "The Contact Vault is not active.");
  if (!vault.ownerMembershipId || vault.ownerMembershipId !== membership.id) {
    throw new ApiError(403, "Contact Vault ownership is missing or does not match the current Privacy Authority.");
  }
  const key = await tx.vaultKeyVersion.findUnique({
    where: { schoolId_category_version: { schoolId: actor.schoolId, category: "CONTACT", version: vault.activeKeyVersion } },
    select: { id: true, status: true },
  });
  if (!key || key.status !== "ACTIVE" || !await tx.vaultDeviceKeyEnvelope.findUnique({
    where: { schoolId_deviceId_keyVersionId: { schoolId: actor.schoolId, deviceId: device.id, keyVersionId: key.id } }, select: { id: true },
  })) throw new ApiError(403, "Current Vault key authorization required.");
  return { deviceId: device.id, keyVersion: vault.activeKeyVersion, keyVersionId: key.id };
}

export async function requireCurrentVaultPrincipal(tx: Prisma.TransactionClient, actor: { schoolId: string; userId: string }) {
  const [membership, vault] = await Promise.all([
    tx.membership.findFirst({
      where: { schoolId: actor.schoolId, userId: actor.userId, isActive: true },
      select: { id: true, role: true, designation: true, isActive: true, isPrivacyAuthority: true },
    }),
    tx.schoolVault.findUnique({
      where: { schoolId: actor.schoolId },
      select: { status: true, ownerMembershipId: true },
    }),
  ]);
  if (!membership || !canOwnSchoolVault(membership)) throw new ApiError(403, "Principal authorization changed. Sign in again.");
  if (vault && vault.status === "ACTIVE" && (!vault.ownerMembershipId || vault.ownerMembershipId !== membership.id)) {
    throw new ApiError(403, "Contact Vault ownership is missing or does not match the current Privacy Authority.");
  }
  return membership;
}

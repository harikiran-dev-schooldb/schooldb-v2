import { apiHandler } from "@/lib/api";
import { requireMembership } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { requireAuthorizedVaultDevice } from "@/features/privacy/vault.service";

export async function GET(request: Request) {
  return apiHandler(async () => {
    const actor = await requireMembership();
    const device = await requireAuthorizedVaultDevice(actor, request.headers.get("x-vault-device-id"));
    const vault = await prisma.schoolVault.findUnique({ where: { schoolId: actor.schoolId } });
    if (!vault || vault.status !== "ACTIVE") throw new ApiError(409, "The school vault is not active.");
    const keyVersion = await prisma.vaultKeyVersion.findUnique({ where: { schoolId_category_version: { schoolId: actor.schoolId, category: "CONTACT", version: vault.activeKeyVersion } }, select: { id: true, version: true, status: true } });
    if (!keyVersion || keyVersion.status !== "ACTIVE") throw new ApiError(409, "The Contact Vault key is not active.");
    const envelope = await prisma.vaultDeviceKeyEnvelope.findUnique({ where: { schoolId_deviceId_keyVersionId: { schoolId: actor.schoolId, deviceId: device.id, keyVersionId: keyVersion.id } }, select: { wrappedKey: true, wrappingAlgorithm: true } });
    if (!envelope) throw new ApiError(403, "This device has no Contact Vault key envelope.");
    const response = ApiResponse.success({ schoolId: actor.schoolId, deviceId: device.id, keyVersion: keyVersion.version, ...envelope });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  });
}

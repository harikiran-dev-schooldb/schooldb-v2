import { apiHandler } from "@/lib/api";
import { requireMembership } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { requireCurrentVaultDevice } from "@/features/privacy/vault-authorization";
import { requireAuthorizedVaultDevice } from "@/features/privacy/vault.service";

export async function GET(request: Request) {
  return apiHandler(async () => {
    const actor = await requireMembership();
    const device = await requireAuthorizedVaultDevice(actor, request.headers.get("x-vault-device-id"));
    const result = await prisma.$transaction(async tx => {
      const current = await requireCurrentVaultDevice(tx, actor, device.id);
      const envelope = await tx.vaultDeviceKeyEnvelope.findUniqueOrThrow({
        where: { schoolId_deviceId_keyVersionId: { schoolId: actor.schoolId, deviceId: current.deviceId, keyVersionId: current.keyVersionId } },
        select: { wrappedKey: true, wrappingAlgorithm: true },
      });
      return { schoolId: actor.schoolId, deviceId: current.deviceId, keyVersion: current.keyVersion, ...envelope };
    }, { isolationLevel: "Serializable" });
    const response = ApiResponse.success(result);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  });
}

import { z } from "zod";

const base64url = z.string().regex(/^[A-Za-z0-9_-]+$/);

export const vaultDevicePublicJwkSchema = z.object({
  kty: z.literal("RSA"),
  n: base64url.length(512),
  e: z.literal("AQAB"),
  alg: z.literal("RSA-OAEP-256").optional(),
  ext: z.literal(true).optional(),
  key_ops: z.tuple([z.literal("encrypt")]).optional(),
});

export const requestVaultDeviceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  platform: z.string().trim().min(2).max(40),
  publicKeyJwk: vaultDevicePublicJwkSchema,
  publicKeyFingerprint: base64url.length(43),
});

export const approveVaultDeviceSchema = z.object({
  wrappedKey: base64url.length(512),
  publicKeyFingerprint: base64url.length(43),
  keyVersion: z.number().int().positive(),
});

export function approvalMatchesPendingDevice(input: {
  storedFingerprint: string;
  calculatedFingerprint: string;
  submittedFingerprint: string;
}) {
  return input.storedFingerprint === input.calculatedFingerprint
    && input.storedFingerprint === input.submittedFingerprint;
}

import { z } from "zod";

import { VAULT_RECOVERY_ITERATIONS } from "./vault-contract.ts";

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

export const vaultRecoveryEnvelopeSchema = z.object({
  label: z.string().trim().min(3).max(120),
  ciphertext: base64url.length(64),
  nonce: base64url.length(16),
  salt: base64url.length(22),
  iterations: z.literal(VAULT_RECOVERY_ITERATIONS),
  proofCommitment: base64url.length(43),
});

const replacementRecoveryEnvelopesSchema = z.array(vaultRecoveryEnvelopeSchema).length(2).refine(
  (items) => new Set(items.map((item) => item.label.toLowerCase())).size === 2
    && new Set(items.map((item) => item.proofCommitment)).size === 2,
  "Recovery labels and proof commitments must be different.",
);

export const recoverVaultDeviceSchema = z.object({
  recoveryEnvelopeId: z.string().min(1),
  keyVersion: z.number().int().positive(),
  keyVerifier: base64url.length(43),
  proof: base64url.length(43),
  device: requestVaultDeviceSchema.extend({ wrappedKey: base64url.length(512) }),
  replacementRecoveryEnvelopes: replacementRecoveryEnvelopesSchema,
  replacementProofs: z.tuple([base64url.length(43), base64url.length(43)]),
});

export const rotateVaultRecoverySchema = z.object({
  keyVersion: z.number().int().positive(),
  keyVerifier: base64url.length(43),
  replacementRecoveryEnvelopes: replacementRecoveryEnvelopesSchema,
  replacementProofs: z.tuple([base64url.length(43), base64url.length(43)]),
});

export function approvalMatchesPendingDevice(input: {
  storedFingerprint: string;
  calculatedFingerprint: string;
  submittedFingerprint: string;
}) {
  return input.storedFingerprint === input.calculatedFingerprint
    && input.storedFingerprint === input.submittedFingerprint;
}

export const regeneratePendingRecoverySchema = rotateVaultRecoverySchema.extend({
  expectedRecoveryIds: z.tuple([z.string().min(1).max(128), z.string().min(1).max(128)])
    .refine(ids => ids[0] !== ids[1], "Two distinct current recovery IDs are required."),
}).strict();

export function pendingRecoveryIdsMatch(expected: readonly string[], actual: readonly string[]) {
  return expected.length === 2 && actual.length === 2
    && new Set(expected).size === 2 && new Set(actual).size === 2
    && expected.every(id => actual.includes(id));
}

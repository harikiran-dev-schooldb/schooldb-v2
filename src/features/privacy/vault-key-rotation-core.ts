import { z } from "zod";

import { VAULT_ALGORITHM, VAULT_FORMAT_VERSION } from "./vault-contract.ts";
import { vaultRecoveryEnvelopeSchema } from "./vault-device-enrollment-core.ts";

const base64url = z.string().regex(/^[A-Za-z0-9_-]+$/);

export const rotationDeviceEnvelopeSchema = z.object({
  deviceId: z.string().min(1),
  publicKeyFingerprint: base64url.length(43),
  wrappedKey: base64url.length(512),
});

const replacementRecoveryEnvelopesSchema = z.array(vaultRecoveryEnvelopeSchema).length(2).refine(
  (items) => new Set(items.map((item) => item.label.toLowerCase())).size === 2
    && new Set(items.map((item) => item.proofCommitment)).size === 2,
  "Recovery labels and proof commitments must be different.",
);

export const startVaultKeyRotationSchema = z.object({
  currentKeyVersion: z.number().int().positive(),
  keyVerifier: base64url.length(43),
  deviceEnvelopes: z.array(rotationDeviceEnvelopeSchema).min(1).refine(
    (items) => new Set(items.map((item) => item.deviceId)).size === items.length,
    "Each device can receive only one key envelope.",
  ),
  recoveryEnvelopes: replacementRecoveryEnvelopesSchema,
});

export const stagedRotationRecordSchema = z.object({
  id: z.string().uuid(),
  studentId: z.string().min(1),
  ciphertext: base64url.min(24).max(20_000),
  nonce: base64url.length(16),
  algorithm: z.literal(VAULT_ALGORITHM),
  formatVersion: z.literal(VAULT_FORMAT_VERSION),
  sourceKeyVersion: z.number().int().positive(),
  sourceUpdatedAt: z.string().datetime(),
});

export const stageVaultKeyRotationSchema = z.object({
  targetKeyVersion: z.number().int().positive(),
  records: z.array(stagedRotationRecordSchema).min(1).max(25).refine(
    (items) => new Set(items.map((item) => item.id)).size === items.length,
    "Each encrypted record can be staged only once per batch.",
  ),
});

export const confirmVaultRotationBatchSchema = z.object({
  action: z.literal("confirm"),
  targetKeyVersion: z.number().int().positive(),
  records: z.array(stagedRotationRecordSchema.extend({ stagedUpdatedAt: z.string().datetime() })).min(1).max(25).refine(items => new Set(items.map(item => item.id)).size === items.length, "Duplicate verification record."),
});

export const finishVaultKeyRotationSchema = z.object({
  targetKeyVersion: z.number().int().positive(),
});

export function rotationHasExactDeviceCoverage(
  expected: Array<{ id: string; publicKeyFingerprint: string }>,
  submitted: Array<{ deviceId: string; publicKeyFingerprint: string }>,
) {
  if (expected.length !== submitted.length) return false;
  const submittedById = new Map(submitted.map((item) => [item.deviceId, item.publicKeyFingerprint]));
  return expected.every((device) => submittedById.get(device.id) === device.publicKeyFingerprint);
}

export function rotationReady(input: { totalRecords: number; readyRecords: number; incompatibleRecords: number; verifiedRecoveryCopies: number }) {
  return input.incompatibleRecords === 0
    && input.readyRecords === input.totalRecords
    && input.verifiedRecoveryCopies >= 2;
}

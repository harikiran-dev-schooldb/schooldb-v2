-- Additive only: existing vaults retain their previous verification state.
ALTER TABLE "VaultRecoveryEnvelope" ADD COLUMN "proofCommitment" VARCHAR(43);

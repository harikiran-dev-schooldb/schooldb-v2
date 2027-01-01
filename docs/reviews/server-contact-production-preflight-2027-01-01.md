# Server-managed contacts: production preflight, 2027-01-01 UTC

**Decision: activation blocked. No production schema, contact, key, flag, ownership or deployment changes were made.** This report is not a security approval or a completed encrypted-data recovery drill.

## Production inspection

- Neon project `cool-wildflower-93956355`, protected production branch `br-rough-rain-ayzcl2os`, database `neondb`.
- Read-only inspection at `2027-01-01T00:13:29.188Z`: 2,136 students, 13 users and three schools. `ServerContactEncryptionState` does not exist; the new storage schema is not deployed.
- The repository `.env` points to localhost, not production. Do not use its URL as the production migration target.
- Chrome successfully opened the demo dashboard and Privacy & Security with the existing Super Admin session. It is not the designated Principal session. The live page reports legacy migration unverified and Standard mode.
- Vercel's existing desktop dashboard is accessible. The Vercel CLI is absent, no CLI token was found, and GitHub CLI authentication is invalid. No release was published.
- The demo school has one active designated Principal. The previously supplied email/mobile does not identify that Principal. No duplicate Principal was created; ownership changes must use the current Principal's authorized succession workflow.

## Isolated provider recovery check

- Created `contact-encryption-recovery-preflight-20270101`, branch `br-sparkling-tree-ayqhfynj`, from production at WAL position `0/6F72EA48`.
- Parent and child counts matched: Student 2,136; User 13; School 3; Membership 15; SchoolVault 2; VaultDevice 2; VaultRecoveryEnvelope 4; EncryptedStudentData 3; EncryptedModuleContact 0.
- This demonstrates point-in-time branch recovery and matching counts for those tables. It does not verify every value, cover every table, or demonstrate recovery/decryption after the new server-managed migration. The branch has not been migrated or connected to app notification/cron workers.
- The branch remains available for further rehearsal, with 0.25 CU and a 300-second idle suspend timeout. It contains production data and must retain production handling restrictions. It is not a substitute for separately retained, verified backups and keys.

## Fresh automated and Android checks

- Reran `scripts/verify-server-contact-storage.mjs` against a newly initialized, disposable localhost PostgreSQL cluster. Passed: 2,000 synthetic student exact migration, all covered models, write fence, interruption/resume, independent readback, manifest enforcement, phone/email OTP lookup, scoped approval/reveal/revocation without Principal devices, nested writes/reads, normalized uniqueness, rollback, Android API JSON contract and data-key rotation. No messages were sent and the fixture did not access production.
- `:app:assembleRelease :app:testDebugUnitTest` passed. The signed release APK updated the existing Pixel emulator installation successfully with `adb install -r`; no uninstall or app-data clear was performed. The earlier debug APK was correctly rejected because its signature differed.
- The supported computer-use interface could not bind the running emulator window. Therefore a real authenticated Android UI walkthrough, contact edit/reload, expiry/revocation and school switching are **not verified**. Build/API/unit results must not be described as that walkthrough.

## Remaining requirements before any production contact conversion

1. Obtain a scoped security review and resolve findings. The user confirmed no approved review currently exists; no evidence reference was invented.
2. Establish managed backend key custody and a separately protected recovery copy. Provision the data-key ring and independent stable lookup key without exposing them in chat, logs, Git or Neon. Verify actual recovery in an isolated environment. No production keys were generated into temporary storage during this preflight.
3. Rehearse pending schema migrations and exact before/after preservation on an isolated production-derived branch; perform encrypted database-and-key recovery and readback. Today's count comparison alone does not satisfy this requirement.
4. Deploy compatible staging backend/web and signed Android clients; complete real Principal/staff/student role checks, contact creation/edit/search/reload, approval/reveal/expiry/revoke, school switching, OTP delivery and authorized notification delivery. Retain concrete evidence.
5. Publish the verified compatible production read layer with valid keys and encryption flags false. Confirm all replicas and integrations before maintenance conversion.
6. Only then execute the reviewed production prepare → migrate → verify → enforce procedure and coordinated strict writer enablement described in `../server-managed-contact-storage.md`. Retain all required historical keys and backups. Do not use fabricated review references, bypass guards or remove legacy data as a shortcut.

The user's instruction authorizes completing setup and eventual activation; its requirement to verify the full web/Android flow **before** enabling production remains unsatisfied.

## Follow-up observations, 00:30 UTC

- Repository HEAD is now `559f0f23` (`Add server-managed encrypted contact storage`). The live Principal page displays the server-managed activation card, and the production schema migration is now present. This supersedes the earlier schema-not-deployed observation. `ServerContactEncryptionState` has zero rows: conversion has not been prepared or enforced.
- Found the existing Eswari Principal session in the in-app browser. Its sensitive-session authorization has expired; the page explicitly requires a fresh sign-in before approvals or security changes. No freshness check, Principal identity, device ownership or OTP was bypassed.
- An existing AWS assumed role is authenticated, but Secrets Manager in `us-east-2` rejects metadata access with `SubscriptionRequiredException` (the access key needs a subscription for the service). Account/service access must be resolved by the owner before using that location. This is an AWS service error, not an application defect or an automatic approval-review rejection. No production keys were generated or imported.
- Added a read-only isolated-restore verifier and a synthetic encrypted `pg_dump`/`pg_restore` drill with fresh-process recovered-key verification. The full 2,000-student fixture passed again, including rejection of missing/wrong data and lookup keys, mismatched manifests and source-target reuse. The restored ENFORCED state stayed unchanged. Targeted unit tests, TypeScript checks and lint passed. CI was updated to run the drill but has not been executed remotely by this task.
- These synthetic recovery keys were temporary, outside Git, private to the local test and removed afterward. They are not production keys, independent operator recovery custody or an externally approved report.
- Proposed external assessment scope: [server-contact-security-review-scope.md](server-contact-security-review-scope.md). This scope is not evidence that the review happened.

The remaining live web/Android checks still need fresh existing-Principal authentication and a supported Android UI connection, plus a compatible isolated environment containing encrypted records. Ordinary UI access to an unconverted production database cannot establish post-migration behavior.

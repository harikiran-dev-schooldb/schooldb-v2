# Server-managed contacts: production preflight, 2027-01-01 UTC

**Decision: encryption activation remains blocked; production contacts and storage phase are unchanged.** The initial inspection below is historical. Vercel keys and disabled flags have since been provisioned, with an encrypted Google Drive copy uploaded; see the latest custody update. This report is not a security approval or a completed encrypted-database recovery drill.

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

## AWS subscription diagnosis and Principal recheck

- STS authentication succeeds for the existing role in AWS account ending `3084` (account display name `New Project`). Secrets Manager `ListSecrets` fails with `SubscriptionRequiredException` in both `us-east-2` and `us-east-1`. No secret values were requested.
- `freetier:GetAccountPlanState` reports `accountPlanType=FREE`, `accountPlanStatus=NOT_STARTED`. This is an account-plan observation, not proof of the exact activation prerequisite or a requirement to upgrade to paid. The owner must inspect the AWS account activation/plan notices or resolve the service entitlement with AWS Support.
- `account:GetRegionOptStatus` is explicitly denied by an organization service control policy. This establishes a restriction on that diagnostic operation; it does not establish that the same policy caused the Secrets Manager subscription error. No IAM or organization policy was changed.
- The AWS console tab requires sign-in. The account owner must complete authentication and any identity/payment/contract step personally. Do not create a second account, upgrade the plan, change organization policy or generate production keys merely to work around this error. After the account/service is active, retry the metadata check in the intended account before provisioning secrets.
- The user's current in-app session is Eswari, the designated Principal. Reopening Privacy & Security still shows an expired sensitive-session check. Read-only authentication-event inspection finds no new Principal login proof: the latest event is EMAIL_OTP at `2026-12-31T17:04:37.571Z`, expired at `17:19:37.571Z`. No session IDs, fingerprints, keys or OTPs were disclosed or modified. A genuine new sign-out/sign-in through the supported OTP/Google flow is still needed; reopening an existing authenticated session does not refresh the 15-minute proof.

Relevant AWS documentation: [Secrets Manager service errors](https://docs.aws.amazon.com/secretsmanager/latest/apireference/CommonErrors.html), [account-plan status API](https://docs.aws.amazon.com/aws-cost-management/latest/APIReference/API_freetier_GetAccountPlanState.html), [account plan options and upgrade procedure](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html). The paid-plan procedure is a possible owner action only if appropriate; it was not executed or asserted as the diagnosed fix.

## Vercel and encrypted Google Drive recovery preparation

- The user explicitly chose to stop AWS setup and authorized an encrypted Google Drive recovery archive. AWS is not an application dependency for server-managed contact encryption. No AWS activation, billing, secret or organization-policy changes were made.
- Vercel CLI 69.12.0 was obtained from the official npm package. The user approved the matching device authorization in Chrome and completed Vercel MFA directly. The CLI reported successful login. No MFA values or tokens were read or copied into this report.
- Authenticated metadata inspection of the linked project `prj_bYVRMQEMctGlwZnhvFxEVZMgNbSG`, team `team_Kirbs5bMiAIS72aNwnNi2lAc`, found 73 environment entries and **no** `SCHOOLDB_SERVER_CONTACT_*` entries. Only names/types/targets were emitted; existing environment values were not disclosed. No runtime variables have been added yet.
- Created the owner-held SchoolDB Private Recovery folder in the user's existing My Drive through Chrome. Its sharing dialog showed one owner and General access **Restricted**. At this preparation stage it was empty; the subsequent upload is recorded below. The private backup location is retained in the owner's custody record.
- Validated native AES-256 encrypted disk-image creation using synthetic data, a temporary generated test password and `hdiutil isencrypted` metadata. The test image was deleted. This was not a test with production keys or the owner's recovery password.
- The intended archive is a Mac encrypted disk image. The owner must choose and retain its unlock password outside Drive and Vercel. Production key generation/import, upload, download/reopen/recovered-key verification, full authenticated web/Android checks and external security review remain outstanding. Do not treat an empty encrypted image or an empty restricted folder as a completed recovery backup.
- The first real command-line password-agent attempt did not complete. Disk Utility subsequently created an empty APFS/RAW image, but its encrypted-header check was unavailable while mounted; it has not been accepted for key custody and contains no production keys. Do not infer container encryption from the UI selection or APFS filesystem status alone.
- Prepared a private local helper at `/private/tmp/schooldb-contact-custody-20270101/prepare-recovery.py` to use the same AES-256 UDIF creation path that passed the synthetic test. It requires a real Terminal, reads/compares a user-chosen password without echo, passes it only over child-process stdin, verifies the encrypted header, reopens the image and records nonsecret staging metadata. The helper neither generates nor imports production contact keys. Its password-entry step remains a user action; no password is requested in chat or placed in command arguments.

## Key provisioning and encrypted Drive copy

- The owner ran the private preparation helper and confirmed successful encrypted-image creation/reopen using a locally entered password. The matching mounted image was checked before any key generation.
- Generated independent backend encryption and lookup keys inside that encrypted volume with the existing exclusive-create key helper. Active key ID: `contacts_20270101`. No existing keyring was replaced and no values were printed, added to Git, sent to Neon or included in Android.
- The batch API import stopped without creating any contact settings. The supported Vercel CLI then created the two key settings as Secret (`type=sensitive`, `visibility=secret`), active key ID as Config, and both activation flags as Config set to `false`. The two flags were independently verified with the single-variable decrypted Config API; listing metadata alone returned encrypted values and was not treated as proof of their plaintext settings. No deployment was triggered by these commands.
- The closed encrypted image is `SchoolDB-Contact-Recovery-20270101.encrypted.dmg`, 33,676,800 bytes, ciphertext SHA-256 `681de5790607d5c7c6870eb4b12b1410d45f98b4fe53e14f225edf958264ab96`. It contains the key file, recovery instructions, a nonsecret custody manifest and a synthetic-text canary encrypted using the actual backend keyring. Optional school-held Vault keys are not included.
- Uploaded only that closed encrypted image to the authorized Drive folder. Chrome showed upload completion and the file's sharing dialog showed one owner with General access Restricted. The plaintext mounted folder/key file was not uploaded.
- Downloaded the stored image through Chrome. Its byte count and ciphertext checksum match the original. An owner-password unlock and fresh-process recovered-key/canary check remains required; the helper `/private/tmp/schooldb-contact-custody-20270101/verify-drive-recovery.py` is prepared for the owner to run locally. No production keys can be recovered through the write-only Vercel Secret API as a substitute.
- The current reviewed-code production deployment observed before any redeploy was `dpl_XsFnpAbPYxjU2X68BEK1668FFnb9`, commit `1a06447c24a04b157d73864407b993e1b49b3a7b`. New environment settings require a compatible deployment before runtime behavior is verified. Disabled flags, an uploaded archive and a canary do not attest the remaining real encrypted-database restore, authenticated web/Android walkthrough or external security assessment.

## Recovery and deployed session fix: resumed verification

This update supersedes the pending archive-unlock and deployment statements above.

- The owner ran the downloaded-archive verification helper and reported success. Its local custody record confirms the downloaded encrypted image passed the checksum check, password unlock, recovered key-file check and a fresh-process canary decryption using the recovered backend keyring (`recoveredAt: 2027-01-01T02:49:30.890848+00:00`). This verifies key recovery, not restoration of an encrypted production database. The owner must retain the archive password separately from Drive and Vercel.
- Commit `c61d5a66` fixes native Principal contact-session binding. A genuine recent authentication event can bind only to the matching active Clerk user/session with trusted session creation time. Original expiry is unchanged; an old session or unavailable provider evidence fails closed. Principal contact API context now establishes that binding for web and native requests.
- Vercel inspection confirmed deployment `dpl_8fpURVHNGs7PVbMbsAKiPnW7pgsz` is **Ready**, with both `schooldb.co.in` and `www.schooldb.co.in` aliases. Chrome reloaded the updated server-managed storage summary, showing **Activation pending**, and correctly required a fresh sign-in for the expired sensitive session.
- The existing Android Principal session loads the live Contact privacy centre and its staff access panel. Chrome's attempted switch to Receptionist Demo reached the supported sign-in screen. Fresh requester and Principal authentication is required before completing the live request/approval/reveal/revocation walkthrough; the successful automated fixture is not substituted for this check.
- Read-only production check at `2027-01-01T05:48:09.385Z`: zero storage-state rows, zero pending demo requests and zero active demo grants. No production prepare, contact migration or enforcement command has been run.
- The session-fix checks passed: 697 unit tests, typecheck, targeted lint and the isolated 2,000-student migration/backup/restore fixture, including native-like proof binding, old-session rejection and provider-failure rejection. These use fixture identity/provider adapters and do not certify real authentication or notification delivery.

Remaining release gates are the authenticated live web/Android walkthrough, exact preservation and encrypted database/key recovery on an isolated production-derived branch, an approved external security review with findings resolved, and the coordinated reviewed maintenance/migration/enforcement procedure. Production activation flags remain disabled; ordinary existing contacts are not claimed as encrypted-only.

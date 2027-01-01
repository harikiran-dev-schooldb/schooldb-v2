# Server-managed contact storage

Latest production preflight: [2027-01-01 activation blockers and verification evidence](reviews/server-contact-production-preflight-2027-01-01.md). Production activation remains blocked; the isolated recovery branch is not an encrypted-data recovery certification.

Implemented against `3951b9da` plus the local Vault hardening and this change. The default storage model is server-managed application encryption. Activation is deliberately separate from implementation. See the latest preflight report for subsequent key provisioning and backup work; those steps do not activate encryption or prove production data migration.

## Behavior and scope

Prisma encrypts covered fields before writing PostgreSQL and decrypts them for the existing application on reads. Authorized web/Android responses retain their current JSON shape. Storage keys stay on the backend, outside Neon and outside Android. Existing authentication, role, school, grant, expiry, revocation and audit rules remain in force. At-rest encryption does not make every historical contact view approval-gated.

Covered storage is defined in `src/features/privacy/server-contact-contract.ts`:

- Student contacts (15 fields), teacher contacts, admissions applications/enquiries, transport contacts, health contact fields, pickup authorizations, visitor phones, support parent phones and WhatsApp recipient contacts.
- User email/phone and school membership login email.
- Communication sender/reply-to emails, message sender email, email integration mailbox email, platform business contact email/phone and billing contact email.
- The entire school-administration profile JSON, including its embedded office contacts and branding/settings.

This is 53 string fields across 17 models plus one JSON profile field. It is not an all-data encryption claim. Student/staff names outside the listed contact fields, academics, fees/results, documents, arbitrary free text/JSON, message bodies, existing log contents, provider copies, exports and historical backups are outside this feature. Login providers such as Clerk and delivery providers have their own identifier/storage responsibilities; this application migration does not remove their copies.

School-controlled Contact Vault remains separate. Its ciphertext, device/recovery envelopes, revisions and keys are not converted or disclosed to the server-managed keyring. A record explicitly saved in school-held Vault still follows its existing stricter delivery path. Different ordinary-source and Vault values remain separate; this migration does not silently merge or replace either version.

## Implementation boundaries

- Node AES-256-GCM uses a fresh random nonce per encryption call. Authenticated context includes the format domain, model, field, encryption-key ID and keyed lookup token. This is application field encryption, not a claim of cryptographic per-school/per-row key isolation. School isolation still relies on the existing authorization queries, membership checks and database constraints.
- A separate independent 32-byte secret produces HMAC lookup tokens. Phone/email normalization permits full-value matching while preserving the original contact formatting inside ciphertext. Equality patterns remain observable in lookup tokens. These are pseudonymous indexes, not anonymous data.
- Prisma's query extension transforms nested writes, filters and selected relation results while retaining the original Prisma query/transaction connection. It never starts a second client query to complete a write. Generated relation metadata is checked against the schema and regenerated during builds.
- Full phone/email exact matching works for ordinary queries and OTP/public-support raw SQL. Contact `findUnique`/compound unique inputs, contact sorting/grouping and unsupported filter operators fail closed; current affected call sites use scoped `findFirst` and ID-based writes instead. Contact partial-search branches do not match; name/admission/ID search remains available, and the UI asks for full numbers/emails.
- Database expression indexes enforce normalized encrypted identity uniqueness. Preflight rejects normalization collisions before changing contacts. A maintenance fence prevents mixed legacy/encrypted application writes during conversion.
- Raw SQL source-copy workflows explicitly decode known contact fields. Dashboard completion checks recognize encrypted empty/blank values. The contact inventory no longer counts marked server ciphertext as plaintext.
- API logging avoids raw Prisma/provider exception messages; known provisioning logs keep only safe codes/status. This is targeted log hardening, not proof that every historic or third-party log is clean.
- Android receives no storage keys. Its controlled reveal stays online-only, observes server expiry and clears on lifecycle changes. Structured email/address fields are now excluded from the API cache alongside phone fields. Cache v5 removes prior v2–v4 API caches on initialization. Other app/provider storage and free-text detection require separate coverage; do not claim guaranteed memory erasure or prevention of screenshots/copies.

## Keys and deployment configuration

Use a managed secret service/deployment secret store to inject these values. No key material belongs in Neon, source control, logs, screenshots, support tickets or chat:

```text
SCHOOLDB_SERVER_CONTACT_ACTIVE_KEY=<nonsecret key ID>
SCHOOLDB_SERVER_CONTACT_KEYS=<JSON object mapping retained key IDs to random 32-byte base64 encryption keys>
SCHOOLDB_SERVER_CONTACT_LOOKUP_KEY=<independent random 32-byte base64 lookup key>
SCHOOLDB_SERVER_CONTACT_ENCRYPTION_ENABLED=false
SCHOOLDB_SERVER_CONTACT_ENCRYPTION_STRICT=false
```

`scripts/create-server-contact-keys.mjs` can write fresh independent key material to an explicitly chosen file outside the repository, using exclusive creation and mode 0600. It never prints values. It was not used to create production keys. Import the file through the proper secret-management workflow, verify protected recovery copies, and securely handle the temporary file under that workflow. The application consumes injected secrets; no AWS/Azure KMS API integration or provider key-custody verification is claimed.

Retain every decryption key needed by active data, exports and backups. Losing the required keyring or lookup key can make encrypted data unreadable. Database backups alone are insufficient. Never prune old keys simply because a live-table rotation completed. The lookup key is intentionally stable; replacing it requires a separately reviewed identity-index rekey migration. The current tool rejects an unexpected lookup-key replacement.

## Maintenance migration runbook

Schema migration `20270101010000_server_managed_contact_storage` widens bounded ciphertext columns, adds uniqueness indexes and inactive storage guards/state. Applying that schema does not encrypt, clear, pause or activate existing contacts.

Before running any production data command, obtain an approved maintenance window and verification evidence: deployed compatible web/backend/Android clients, actual key recovery, provider database restore/PITR and security review. Test real Clerk/OTP and notification delivery as well as role/device switching. This task's synthetic fixtures do not attest those external facts.

1. Back up the database and separately verify recovery of its required secrets. Inventory other contact-bearing copies and pre-existing school-held Vault records. Resolve normalized identity collisions without dropping accounts or replacing contact values.
2. Deploy the compatible read layer with valid key configuration and both flags still false. Keep the old keys available. Verify real signed-in roles and ordinary workflows. Do not deploy an old application that lacks ciphertext decoding after conversion starts.
3. For non-local commands, set `SCHOOLDB_SERVER_CONTACT_MIGRATION_APPROVED=true` and `SCHOOLDB_SERVER_CONTACT_MIGRATION_TARGET` to the exact database `hostname/pathname`. This is an operational target acknowledgement, not proof of independent review. Remote operations were not invoked by this task.
4. Run `npm run contacts:storage -- prepare`. This sets the global state to MIGRATING and pauses changed/new contact writes across covered tables. Account provisioning and some sign-in actions may also need to pause. Existing non-contact operations/read compatibility are not a substitute for a planned maintenance window.
5. Run `npm run contacts:storage -- migrate`. Each serializable bounded batch uses a transaction-local conversion marker, checks original field values, encrypts, independently reads back and decrypts, and compares exact values. Failed batches roll back. IDs and logical source timestamps are retained; no contact is cleared. Resume safely from the beginning; completed current-key conversions are verified and skipped.
6. Run `npm run contacts:storage -- verify` and retain its JSON report/manifest in the release record. Verification rejects plaintext, malformed/unreadable ciphertext and incomplete data-key rotation. A keyed manifest binds the covered stored rows/fields; contacts never appear in the report. Verification is a consistent snapshot while contact writes are fenced.
7. Prepare a reviewed JSON evidence file containing `manifest` and `evidence.clientVerificationReference`, `evidence.keyRecoveryReference`, `evidence.restoreDrillReference`, `evidence.securityReviewReference`. Use evidence record references, never contacts, passwords or recovery keys. The tool validates presence and the current manifest; it cannot validate whether external evidence is truthful.
8. Run `npm run contacts:storage -- enforce /private/path/reviewed-evidence.json`. This re-verifies in a serializable transaction and changes the database guard to ENFORCED. Raw/plaintext contact writes and wrong-active-key writes are then rejected. Missing evidence or a changed manifest prevents enforcement.
9. Complete the coordinated application configuration change to `SCHOOLDB_SERVER_CONTACT_ENCRYPTION_ENABLED=true` and `SCHOOLDB_SERVER_CONTACT_ENCRYPTION_STRICT=true`. Complete the live role/OTP/messaging/reveal/expiry/revocation/switch walkthrough before ending maintenance. A stale client with plaintext writes fails rather than downgrading storage. Health reports active only for matching keys, verified database state and strict enabled clients.

Encryption writes before preparing the database are rejected. During migration, ordinary writers cannot set the internal maintenance marker through an application API. It is a privileged database operation, not a defense against someone already controlling the database/application administration role.

Do not delete the migration state or flip flags as a rollback shortcut. Retain the fence while resolving a failed batch. Roll back to a ciphertext-compatible application or restore a reviewed database/key snapshot together. A plaintext downgrade is not implemented or implicitly authorized.

### Encryption-key rotation

Predeploy all required decryption keys, retain the independent lookup key, and use a new active encryption-key ID in the maintenance tool. Repeat prepare → migrate → verify → enforce during a coordinated window, then deploy the matching active-key selection. Old clients fail writes until they match the active database key. The primary data is re-encrypted and independently checked; old backups still require their original keys. Lookup-key rotation is not part of this operation.

## Verification recorded for this implementation

### Independent-process backup and recovered-key check

`npm run contacts:recovery -- /private/path/backup-manifest.json` verifies an isolated restored database without changing storage state. Supply `RESTORE_VERIFY_DATABASE_URL`, the recovered data-key ring/active ID and independent lookup key through the approved secret-management workflow. The command does not automatically load the repository `.env`. If source `DATABASE_URL`/`DIRECT_DATABASE_URL` are supplied, it rejects the same database, including the common pooled/direct hostname variant. For a remote restored branch, also set `SCHOOLDB_CONTACT_RECOVERY_TARGET` to its exact `hostname/pathname`; this is a target acknowledgement, not proof that it is an isolated restore.

The manifest file must contain the `manifest` from the matching backup's verification record. Generate/capture the manifest and backup under a coordinated write fence or consistent snapshot; a manifest from a different point in time cannot validate a live-changing backup. The verifier runs a repeatable-read, read-only transaction, checks every covered stored contact with recovered keys, checks the manifest and leaves MIGRATING/ENFORCED unchanged. It prints model counts and verification metadata, never contacts or keys. A failed check is not permission to reset the phase or bypass the guard. Full backup verification must also cover schema, non-contact records, optional school-held Vault recovery and external integrations separately.

The disposable 2,000-student fixture now performs an actual encrypted `pg_dump`/`pg_restore`, then starts new Node processes without inherited contact keys. Only the separately supplied ephemeral recovered key file passes. Missing keys, wrong data keys, wrong lookup keys, wrong manifests and source-target reuse fail. The restored ENFORCED state remains unchanged. Local verification passed; CI now includes this check using its existing PostgreSQL container. This proves recovery mechanics with synthetic data, not production secret custody, provider recovery objectives or an independent security assessment.

The local fixture requires compatible `pg_dump` and `pg_restore` on PATH, or explicit `PG_DUMP_BIN`/`PG_RESTORE_BIN` paths. CI uses `POSTGRES_CONTAINER` to invoke those utilities inside the matching PostgreSQL service container. Temporary recovery files are private, outside the repository, and removed after the fixture.

- 2,000 synthetic students and fixtures in every covered model passed conversion, independent readback and exact source/timestamp preservation in a separately created local database. Interruption/resume and no-op reruns passed; the database was removed after the fixture.
- The fixture passed phone/email OTP account resolution, normalized uniqueness, nested writes/read relations, cross-school filtering, transaction rollback, disabled-writer rejection, manifest/evidence enforcement, blank-value quality checks, health state and encryption-key rotation.
- Actual scoped access services/API passed denial before approval, temporary server reveal after Principal approval and denial after revocation, with zero registered Principal Vault devices. No Principal browser/key was required for this server-managed path. Existing explicitly school-held records were not reassigned to that path.
- The actual Android student-detail API returned the existing decoded JSON contact contract from encrypted storage. Android unit/interoperability tests and debug assembly are recorded with the final checks. This is not a newly installed, real-account physical-device walkthrough.
- Existing Vault/backfill/recovery/delivery regression checks passed on the final preparation schema. A slow reconciliation outer join exposed by accumulated test schools was corrected by materializing current-school metadata before joining.
- Test authentication identity, provider notifications and rate-limit storage use fixture adapters. No OTP email/SMS, WhatsApp message or production secret operation was sent. Real auth/delivery-provider behavior and provider recovery remain rollout checks.
- All 696 web tests passed. Targeted lint, standalone TypeScript checking, Prisma schema validation and the final production build passed. The key-file helper test verified private permissions, independent valid key material, no secret stdout, exclusive creation and rejection of a Git/symlink target.
- Android unit tests (including contact-content cache checks and web/native recipient interoperability) and debug APK assembly passed. The actual server-managed status card was inspected in the localhost synthetic browser harness with simulated ENFORCED health. This was UI rendering verification, not activation of the production page. Existing Vault API/database regression checks passed separately.
- Secret scanning passed for tracked files and the untracked task files. CI was updated to run the isolated server-managed fixture, but that GitHub workflow itself has not run during this task.

Vercel runtime keys, independently recovered encrypted Drive key backup and the compatible contact-flow deployment are prepared. The live audited contact request/approval/reveal/hide/revocation flow has been verified in Chrome and Android; see the dated preflight for limits and evidence. Production encryption remains disabled pending the production-derived encrypted migration/database-and-key restore rehearsal, approved external security review and the reviewed maintenance run. No all-record no-loss guarantee is inferred from synthetic tests or the contact UI walkthrough alone.

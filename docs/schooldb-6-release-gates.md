# SchoolDB 6.0 — Security, Privacy & Production Stability

## Initial release candidate

- Reject stale and competing encrypted contact writes; keep record identity bound to ciphertext.
- Audit encrypted writes transactionally without storing contact values in audit metadata.
- Validate vault enrollment key and envelope sizes and recheck device authorization.
- Disable caching of successful vault contact and unlock responses.
- Extend read-only restore verification to privacy and encrypted-data tables, exact counts and completed migration checksums.

## Required before release

- CI: lint, typecheck, unit tests, Prisma validation and migration against disposable PostgreSQL, dependency audit, production build, both Android builds and emulator tests.
- Staging: verify existing Google and WhatsApp OTP authentication, parent invitations and role restrictions; test cross-school API access and concurrent first saves and edits with two browser sessions.
- Verify vault activation, both recovery arrangements, browser restart and unlock. Recovery verification currently relies on a reusable verifier and is not an independent cryptographic proof of each recovery code; stronger recovery and device lifecycle controls remain required.
- Verify a Neon restore on an isolated database at a matching snapshot. Counts and migration checksums are not a full content integrity or decryptability check. School-controlled recovery material must be tested separately.
- Verify performance with staging workloads; do not claim a measured speed improvement without results.
- Device rotation, revocation lifecycle, Android vault interoperability and existing plaintext migration remain incomplete. Do not enable new privacy modes or remove existing contact values on the strength of this release candidate.
- Reconcile old pull requests against main before merging; do not blindly merge overlapping feature branches.

## Deployment and rollback

Do not merge until CI and staging acceptance pass. Apply the additive `20261202050000_vault_recovery_proof` migration on an isolated staging database before deploying this candidate; production deployment must use a migration-capable direct database role. Keep existing school policy settings unchanged. Deploy the vault client and API together because the save request now requires an expected revision. In a rollback, revert the candidate code as a unit; preserve the additive column, encrypted data and audit history. Never restore over production as a routine test.

## Release acceptance

Record the exact commit, CI run, staging evidence, restore drill and responsible approver. This document is a checklist, not evidence that the checks have passed.

## RC2 additions and remaining constraints

- Device revocation is scoped to the Principal's school and serialized; it refuses to remove the last usable Principal device. This does not erase previously obtained keys or plaintext. Additional device enrollment and key rotation remain required.
- Recovery code re-entry is a client-side ceremony. The reusable server verifier does not independently prove possession of each recovery code. Do not claim otherwise.
- The database integration script checks tenant foreign keys and record uniqueness with rolled-back synthetic fixtures in local CI only. It is not an authenticated API penetration test.
- CI restores a disposable migrated PostgreSQL database, not a live Neon backup. A production-equivalent isolated restore with encrypted sample records is still required.
- All seven older open feature branches diverge from main. Reconcile their unique changes individually, preserving newer authentication and privacy code.
- Android vault interoperability and measured performance improvements remain unimplemented.


## 6.1 migration preview (copy-only, staging fixtures)

- The preview is disabled by default. It requires both SCHOOLDB_STAGING_ENABLED=true and SCHOOLDB_CONTACT_MIGRATION_PREVIEW_ENABLED=true. SCHOOLDB_CONTACT_MIGRATION_FIXTURE_IDS must explicitly list synthetic student IDs; an empty list selects no records. Never enable this preview on live school data or allowlist production-cloned contacts.
- Only the designated Principal with recent SchoolDB authentication, private-student permission, a current authorized device, active key and two recorded recovery checks may use the endpoint. The scope includes all statuses of allowlisted students.
- The browser copies the 15 supported contact fields exactly, verifies the local encryption round trip and decrypts the persisted ciphertext returned from the server. Batches are limited to ten. The server checks the source revision, tenant, device and key and refuses to overwrite an existing encrypted record. The original plaintext is retained, including if verification fails. Counts of existing copies do not establish equivalence or recovery; session-local verification is not durable attestation.
- No plaintext is deleted, no privacy policy is marked VERIFIED, and no new production mode is enabled by the preview. Audit entries contain only record identifiers and key version, not contact values. Migration responses are no-store.
- Remaining blockers before any destructive migration: independently proven recovery and replacement device enrollment, durable per-record verification tied to source revisions and encrypted revisions, review of existing encrypted records, atomic cutover and write fences across every intake/import/update path, complete inventory of contact duplicates (including users, admission, support, health, payment and communication records), tested alternative login and notification flows, and retention/backup treatment. Validate staging fixtures and authenticated tenant-boundary tests before any deployment or merge.

### Existing-copy review

The fixture-only preview now pages through existing encrypted copies, decrypts under the active browser key, and records MATCH, MISMATCH or UNREADABLE as a browser assertion. Audit receipts are bound to both source and ciphertext revisions and device ID; stale assertions are rejected in a serializable transaction. Receipts are not independent cryptographic attestations and never authorize deletion. New transitions to SCHOOL_ENCRYPTED remain explicitly blocked server-side and in the UI until actual cutover protections exist. Existing encrypted policies are not rewritten.

### Recovery proof hardening

New vault initialization creates two distinct envelope-bound HMAC proofs derived from random recovery codes, stores only their SHA-256 commitments and requires the matching proof plus the shared key verifier. This prevents one recovery proof from satisfying both new envelopes. The browser still checks decryption; the server cannot independently establish that an adversarial client generated or stored recovery material correctly. Legacy envelopes retain their existing behavior, but cannot satisfy the copy-preview's new proof requirement. The additive Prisma migration has not been applied to any hosted database; test on a disposable database and then the isolated staging branch before deploying this candidate. Replacement-device recovery and key rotation are still required before removing plaintext.

## 6.2 device lifecycle and rotation candidate

- Device recovery and active-code replacement now hold existing recovery arrangements until the browser saves and re-enters both replacement codes and the server validates their commitments in the same transaction. The browser never sends raw recovery codes. A failed local persistence after server commit can still require recovery with the new offline codes; verify this scenario in staging.
- Contact writes re-read the active key and device authorization inside serializable transactions. Rotation stages records, returns their persisted ciphertext for browser decryption comparison, then confirms exact ciphertext and both source and staging revisions. Only confirmed, current copies count toward activation. These are browser assertions, not independent cryptographic proof against a malicious client.
- Cancelled key versions become retired tombstones rather than reusing version numbers. Retired live device envelopes are removed; retired recovery envelopes are retained for controlled backup recovery and excluded from active readiness. Define retention and revocation policy before live deployment; no automated post-cutover rollback is implemented.
- Apply additive migrations 20261202120000_vault_key_rotation and 20261202130000_vault_rotation_verification only after CI passes, initially to isolated staging. Exercise two-browser concurrent edits/rotation, lost-device recovery, failed re-entry, cancellation, restored encrypted fixtures and old-key rejection. Never test live contact deletion. No production cutover or all-module plaintext migration is approved.

## 6.3 contact privacy foundation

- Read-only, permission-checked, recently authenticated inventory returns school-scoped aggregate counts for 12 explicitly tracked tables. Shared User records are counted via membership existence, not duplicated by joins. Counts include non-null empty strings and repeated contact values; no values are returned. The inventory is not exhaustive for free text, JSON, external providers, logs or backups.
- Additive database migration 20261202140000_contact_write_guards rejects new or changed non-null contact fields in ten school-scoped tables for restricted modes, including SQL imports. Existing unchanged values and clearing nullable values are allowed. Standard-mode schools are unaffected. Direct creation or transition to restricted modes is blocked pending a complete cutover protocol. Database owners can bypass triggers; this is an integrity control, not encryption or protection from privileged administrators.
- Shared User identity and Membership loginEmail are inventory-only, not write-fenced or encrypted; their authentication dependencies require separate design. Required contact columns need compatible schema and feature changes before migration. The student vault remains the only implemented contact encryption category. No new production privacy mode is enabled. No plaintext purge, cross-module encryption, Android integration or external delivery changes have been implemented.
- CI validates inventory/schema/trigger alignment and disposable PostgreSQL guards with rolled-back fixtures. Apply the migration to staging only after CI and 6.2 acceptance. Continue with per-module encrypted storage, key rotation coverage, login identity separation, provider compatibility and end-to-end recovery before any plaintext deletion.

## 6.3 phase 2 — synthetic staff/admission copies

- Additive migration 20261202150000_module_contact_storage creates tenant-bound ciphertext copies for Teacher, AdmissionApplication and AdmissionEnquiry, with exactly one source enforced by a database CHECK and composite foreign keys. AAD binds the school, source type, source ID, encrypted record ID and key version. Source records are not modified. The preview is disabled unless both SCHOOLDB_STAGING_ENABLED and SCHOOLDB_MODULE_CONTACT_PREVIEW_ENABLED are true, and SCHOOLDB_MODULE_CONTACT_FIXTURES explicitly lists type:ID pairs for synthetic records only. Do not allowlist real student, staff or applicant data.
- Recent Principal/device authorization, two committed recovery copies and serializable source revision checks are required. Browser readback compares exact plaintext to stored ciphertext; recorded verification is a client assertion, not independent cryptographic proof. Stale source copies cannot be silently overwritten. No plaintext purge or live module edit/read cutover is implemented.
- Student-only key rotation start and activation fail closed if module copies exist. Preview copying fails while a key rotation is pending. This temporary restriction prevents orphaning encrypted module data; implement unified rotation and safe preview cleanup before expanding to any live data. The preview has no cleanup UI. Backups must include the module table; restore count checks are not proof of decryptability.
- Remaining: multi-module rotation and recovery acceptance, live encrypted module editing, health/transport/support/visitor/WhatsApp coverage, shared account authentication and notifications, revision-bound atomic cutover, backup retention and all-module plaintext removal. Do not deploy to production.

## 6.3 phase 3 — unified key rotation (supersedes phase 2 rotation restriction)

- Additive migration 20261202160000_module_contact_rotation creates tenant-bound staging rows for module ciphertext. Student and module rotation readiness now counts every current encrypted record; incompatible versions block activation. Module copy/review remains paused during pending rotation.
- Authorized Principal browser re-encrypts module records with module-specific AAD and verifies persisted ciphertext before confirming. Confirmation checks exact bytes, source key identity, source revision and staged revision. A serializable activation transaction updates both student and module copies, checks the total affected row count, clears staging, and switches the active key. Cancellation and recovery-driven cancellation discard pending module stages without touching live copies.
- CI covers module rotation tenant constraints, uniqueness, default unverified state, cryptographic old-key rejection and restore counts. Browser-reported readback is not independent verification; real mixed-module recovery/rotation, concurrency, cancellation and encrypted backup restore still need synthetic staging acceptance. Module rotation requires a fresh Principal authentication event. No production migration or plaintext deletion is authorized. Other modules, identity/contact separation, live reads/writes and notifications remain pending.

## 6.3 phase 4 — remaining school-scoped contact modules

- Migration 20261202170000_remaining_module_contacts adds six source relations to the encrypted module table: transport, emergency/physician contact fields, pickup phone, visitor phone, support parent phone, and WhatsApp recipient name/phone. Together with student and the first three module tables, all ten explicit school-scoped contact inventories have a copy-only encryption path. The exact-one-source CHECK and composite tenant foreign keys are extended accordingly. Original columns, existing application reads/writes and required fields are unchanged.
- All nine module source types use the same synthetic allowlist, recent Principal/device authorization, browser encryption and revision-bound readback, and unified rotation. CI fixtures check source uniqueness, cross-school rejection and exactly one source. The change does not encrypt medical notes, support message bodies, other free text, shared User/Membership identities or provider logs. Do not enable previews for real data. WhatsApp delivery still uses existing plaintext workflows; no notification or OTP compatibility is claimed.
- Remaining gates: latest CI, 6.2 staging acceptance, synthetic copies and rotation/recovery for each new module, authentication and notification design, application read/write migration, atomic verified cutover, backup retention and plaintext removal. Production stays locked.

## 6.3 phase 5 — authentication and communication safeguards

- Account migration readiness now conservatively requires managed, verified staff email registration and configured Resend/from/Clerk values before mobile access is removed. Legacy and family accounts are blocked pending a compatible, verified account-specific path; existing Google and email OTP login flows are unchanged. Configuration presence is not proof of deliverability. The save rechecks membership and readiness in a serializable transaction. Account creation, later credential changes and provider outages need their own availability safeguards before cutover. No forced email registration or new user verification step is introduced.
- A versioned, school-scoped HMAC mobile lookup token helper is tested but not integrated into live authentication. A dedicated external 256-bit key, credential binding, dual lookup migration, key rotation, revocation and collision handling are prerequisites. This is pseudonymization, not encryption; existing OTP hashes, User phone/email and student-family lookup still use their original paths.
- Plaintext WhatsApp campaign queue and worker entry points now respect restricted privacy modes, with another check before each provider delivery. Existing Standard schools continue to use the original queue; no recipient deletion, provider sends or consent changes were made. Raw provider message strings are no longer saved by this worker; OTP send logs omit contact fragments and raw error messages. Other delivery paths, webhooks, historical error text, free text and provider retention require separate review. A provider call already in flight cannot be recalled by a mode switch.
- Restricted-mode cutover remains disabled. A safe production rollout requires actual account-specific email proof for families and legacy identities, credential mutation fences, notification alternatives, complete live module reads/writes and a revision-bound atomic purge protocol. Do not remove contact plaintext or rotate live lookup credentials in this phase.

## 6.3 phase 6 — revision-aware migration readiness

- Additive migration 20261202180000_student_migration_review stores the latest browser-reported outcome keyed by the school and encrypted student record, with source and ciphertext revisions and key version. Student copy readback persists a matching receipt immediately; later review replaces it atomically with the audit record. A source edit, ciphertext revision change or rotation invalidates the old student receipt for readiness. Module coverage uses the existing source revision, active key and verifiedAt; module failures without successful review remain unverified or stale. No source values are stored in these receipts.
- A counts-only school readiness endpoint and dashboard report missing, stale, unverified, failed and matching copies across ten school-scoped tables, using a repeatable-read snapshot. Recovery counts use current active key commitments; approved device counts require current Principal membership and an active envelope. Account fallback readiness and pending rotation are reported. Counts are for tracked non-null fields, not unique people; shared identity columns are excluded from coverage. Browser review is not independent cryptographic proof. Direct privileged SQL can bypass application revision conventions; these checks are not sufficient to authorize deletion.
- Synthetic module batch discovery uses a fixed module type, explicit fixture allowlist, current school and bounded cursor of at most ten IDs. Browser processing rechecks scope, copies and reviews individually. Previously verified copies are skipped; stale copies are not overwritten. Batches can be restarted; successful receipts persist across refresh. Student batches remain synthetic-only. All plaintext is retained.
- CI includes receipt FK/uniqueness/outcome tests, readiness arithmetic and fail-closed cutover tests, and restore counts. Latest CI and staging tests are required. Live reads/writes, credential mutation and notification compatibility, full source revision fencing, encrypted restore and atomic cutover remain unresolved. CutoverReady is deliberately always false. No production migration or purge authorized.

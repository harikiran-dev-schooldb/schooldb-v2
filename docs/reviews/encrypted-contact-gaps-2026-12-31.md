# Encrypted-only contact gap review

**Historical school-held Vault phase.** The requester subsequently selected server-managed storage as the default. See [the implemented server-managed design and runbook](../server-managed-contact-storage.md) for the current decision, broader field coverage, maintenance conversion and verification. The custody discussion and cutover gaps below describe the earlier school-controlled phase; they are not the current default-selection status.

Base: `3951b9da` (resumable backfill), plus the local changes in this review. This is an implementation and synthetic verification report, not production activation evidence. No production schema, contact, key custody or privacy mode was changed.

## Implemented independently of the default-custody decision

- Added `/api/v1/vault/module-record` and the Principal workspace at `/{schoolSlug}/privacy-security/contacts`. All nine module contact formats can be read and edited as ciphertext without using the ordinary contact fields as fallback. The browser performs encryption, decryption, exact local comparison and a separate persisted readback. This is not a native Principal key-custody implementation.
- Each API transaction checks current authenticated session, Principal membership, approved device and active key envelope. Writes additionally reject pending rotation, stale ciphertext revisions and wrong key versions. Source IDs are resolved within the current school. Static module identifiers only; no contact values in audits or raw exception logging.
- Module editor sessions clear on lock, hiding, page exit and unmount, reject late asynchronous results, and expire after five minutes. Missing fields remain distinct from empty strings. User edits never silently pull a value from the ordinary source record.
- Android has an explicit approved-browser module-workspace handoff. The existing private Vault path policy makes the new endpoint live-only, excluding response-cache fallback and offline mutation queues. Native student field delivery remains the established ephemeral-recipient protocol; the app does not receive the school key.
- Rollout reconciliation now uses the actual source-to-copy coverage calculation. It previously checked `VERIFIED` outcomes although student reviews store `MATCH`, and did not detect missing source copies. Active recovery/device eligibility and real account-fallback readiness are now taken from the current reconciliation report, with existing release/evidence gates still false.
- Enforced response projections now mask contact emails, postal address fields and module phones in addition to the original phone fields. Nested projection preserves unrelated workflow state and Date instances. The mobile teacher profile now applies the same current boundary. This is a targeted projection improvement, not an attestation of every API/SSR/export path.
- WhatsApp/SMS channel selection now respects an enforced contact boundary even in Standard mode and even when the message is marked non-sensitive. Automation fallback cannot route around this boundary.
- Database migration `20261231230000_contact_boundary_guard_hardening` aligns the existing contact-write triggers with active production enforcement, an emergency hold and historical hold events. Raw SQL/imports cannot change or insert non-null protected contacts behind those boundaries. Unchanged originals remain retained, and clearing nullable fields remains possible. The migration does not clear any contact or enable cutover.

## Verification completed

- Applied all repository migrations to a fresh disposable local PostgreSQL database. Production URLs were not used.
- Connected fixture passed the backfill over 2,000 synthetic students, a pre-existing student with a deliberate differing Vault value, and nine module records. Pause/resume, reruns, exact source preservation, no-overwrite migration behavior, conflicts, stale detection, school/device/role gates and readback remain covered.
- All nine actual module API/service paths passed encrypted read/edit/readback and stale-write rejection. Staff and other-school sessions were rejected. Teacher contact fields were set to null only in the disposable fixture; the Vault record remained independently readable and decryptable.
- The deliberate synthetic student conflict was separately resolved through the ordinary Principal ciphertext API, compared and reviewed as MATCH. `encryptedCopiesReconciled` then became true while independent security review remained false. Restoring the prior synthetic Vault value invalidated reconciliation again. This verifies that the repaired gate recognizes real current MATCH receipts and rejects subsequent changes; the migration itself never overwrote the conflicting record.
- 31 existing/expanded connected Vault/access checks passed, including scoped approval, delivery, one-time consumption, correction, additional devices, recovery, revocation, and raw-write/legacy-reveal rejection during and after an emergency hold.
- All 690 web tests passed, including expanded projection and communication-boundary tests. Targeted lint and TypeScript checks passed. Production build passed; existing WASM SWC fallback warnings remain.
- Android unit tests, migrated-contact/native-recipient interoperability tests and debug assembly passed. This does not assert a newly installed, authenticated Principal/staff emulator walkthrough.
- The actual module React component was tested in the localhost synthetic browser harness with actual WebCrypto and IndexedDB and simulated HTTP. Record browsing, unlock, encrypted edit/save, independent readback, lock clearing and refresh/re-unlock passed. The production authenticated page was not used as a new-build test.

## Default-custody discussion remains unresolved

The requester asked which model is better, then clarified the concern as a school not wanting to share its data. No instruction to convert the default to server-managed decryption has been given. The existing school-controlled Vault design has been retained. No server-managed keys, encryption provider, production credentials or new custody arrangement was created.

For daily unattended school workflows, server-managed encryption provides operational flexibility but permits authorized SchoolDB servers to decrypt. Keys need a managed key service outside the data store, with tested access, rotation, recovery and audit controls. It cannot support a claim that only the school can decrypt.

For the requirement that SchoolDB should not routinely decrypt contact content, school-controlled keys fit better. The application stores encrypted contact payloads; approved school browsers and supported temporary-recipient delivery perform decryption. This limits unattended messaging/export and requires usable school devices and recovery arrangements. The hosted application delivery and authorized device environment remain trust boundaries; do not claim leaks are impossible or that the operator can never access information under every threat scenario.

## Work still required before an encrypted-only production migration

These fixes do not complete the full encrypted-only cutover. Production remains blocked:

1. Finalize custody and the exact privacy claim, including the explicit treatment of shared authentication identifiers. Current User/Membership login identifiers are not school-Vault encrypted; OTP/provider compatibility must not be broken or silently reclassified.
2. Implement and test the chosen model for remaining creation/import and ordinary-module edit paths, required contact columns, search, exports, communications, all ordinary responses and Android account/school transitions. Module Principal editing alone is not full ordinary workflow compatibility.
3. Inventory and address communication sender settings, email integrations, school-administration JSON, free text, documents, logs, provider copies, exports and retained backups. The ten-module backfill is not a complete content inventory.
4. Implement a separately gated, atomic or resumable cutover ledger with revision-bound verification, source-write coordination, required-column/schema compatibility, encrypted conflict/history retention and a tested restore path. Current code intentionally contains no production plaintext-clear action. Do not remove originals based solely on browser-reported matching copies.
5. Complete real authenticated new-build web/Android role/device walkthroughs, independent review, provider backup/PITR and key-recovery drills, and credential rotation with evidence. Synthetic tests cannot attest those external facts.
6. Keep `PRODUCTION_PRIVACY_RELEASE_ENABLED=false` and the evidence gates closed. Deploying the additive database guard is not approval to migrate or clear production contacts.

Until these items are complete and explicitly reviewed, do not describe the system as all-contact encrypted-only storage and do not migrate production data destructively.

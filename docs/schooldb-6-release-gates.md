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

Do not merge until CI and staging acceptance pass. No new database migration in this candidate. Keep existing school policy settings unchanged. Deploy the vault client and API together because the save request now requires an expected revision. In a rollback, revert the candidate code as a unit; preserve encrypted data and audit history. Never restore over production as a routine test.

## Release acceptance

Record the exact commit, CI run, staging evidence, restore drill and responsible approver. This document is a checklist, not evidence that the checks have passed.

## RC2 additions and remaining constraints

- Device revocation is scoped to the Principal's school and serialized; it refuses to remove the last usable Principal device. This does not erase previously obtained keys or plaintext. Additional device enrollment and key rotation remain required.
- Recovery code re-entry is a client-side ceremony. The reusable server verifier does not independently prove possession of each recovery code. Do not claim otherwise.
- The database integration script checks tenant foreign keys and record uniqueness with rolled-back synthetic fixtures in local CI only. It is not an authenticated API penetration test.
- CI restores a disposable migrated PostgreSQL database, not a live Neon backup. A production-equivalent isolated restore with encrypted sample records is still required.
- All seven older open feature branches diverge from main. Reconcile their unique changes individually, preserving newer authentication and privacy code.
- Android vault interoperability and measured performance improvements remain unimplemented.


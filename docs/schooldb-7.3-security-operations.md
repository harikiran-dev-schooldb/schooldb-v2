# SchoolDB 7.3 security operations

## Release status and non-negotiable gates

Production contact privacy remains disabled in code. `PRODUCTION_PRIVACY_RELEASE_ENABLED` must remain `false` until all role-matrix tests, the exposure inventory, a production-like restore drill, credential rotation, and an independent review of the encrypted single-field delivery protocol have evidence attached to the release. Application authors and the operating school do not count as the independent reviewer.

The rollout readiness response deliberately reports these gates as incomplete:

- `independentSecurityReviewVerified`
- `backupRecoveryDrillVerified`
- `productionSecretsRotated`
- `exposureAuditComplete`

Do not change those values based only on a successful local or CI run.

## Credential rotation

Credential values belong in the deployment provider or GitHub encrypted secrets, never in the repository. The non-secret rotation schedule is in `config/production-secret-rotation.json`. CI validates the policy and scans tracked files. Before release, rotate credentials at each provider, update every consumer, revoke the predecessor, verify the affected integration, and supply ISO-8601 evidence variables such as `CLERK_SECRET_KEY_ROTATED_AT` to:

```sh
npm run security:rotation:verify
```

Use overlap only where the provider supports two active credentials. Database rotation must update pooled and direct URLs together and verify migrations, web traffic and workers before revoking the old user. Android signing keys require the Play/App Store managed key process; never generate an incompatible replacement during an application release.

## Backup, PITR and disaster recovery

Routine CI proves only that a disposable PostgreSQL dump can be restored and reconciled. It does not prove Neon point-in-time recovery. In an isolated provider project or branch:

1. Record a recovery target timestamp and the source migration head and critical counts.
2. Restore or branch to that timestamp using the provider control plane. Never target the production database.
3. Set the restored database name to include `restore` or `verify`, then run `npm run db:restore:verify` with source and restored URLs.
4. Verify Vault, key-version, device, recovery-envelope, encrypted-contact, payment and audit counts; exercise synthetic Principal unlock and recovery without real contact data.
5. Record provider operation IDs, target time, RPO/RTO and reviewer identity outside the repository. Destroy the isolated recovery environment after approval.

Until this provider drill is performed, report PITR as **not verified** even when CI restore verification passes.

## Independent contact-delivery review

The reviewer must assess recipient/session/school/student/field/key-version binding, RSA-OAEP/AES-GCM use, nonce uniqueness, one-time consumption, expiry and revocation races, authorization revalidation, Principal device custody, browser/Android caching, traffic analysis and audit behavior. Include simultaneous delivery, revoked permission, terminated session, cross-school, replayed ciphertext, outdated client and interrupted migration tests. Findings must be resolved and retested before activation.

## Emergency response and rollback

Use the emergency staff revocation API only after a recent Principal sign-in. It disables the tenant membership, grants, pending requests and reveals, sensitive-session events and trusted Vault devices, then requests Clerk session revocation. A provider failure is returned as `clerkRevocationPending`; database authorization remains denied and the Clerk revocation must be completed in the Clerk dashboard.

Emergency Protection Hold is protective: it does not reveal legacy contacts, restore revoked grants or weaken authentication. Roll back application code and rollout state separately. Preserve encrypted copies, legacy records, migration receipts and audit events. Never delete plaintext as part of rollback.

Principal succession requires the successor's pending RSA-3072 device, the current Principal's authorized device, two verified recovery copies, the active key version and no pending rotation. The browser wraps the existing key to the successor; the server never receives the raw key. Do not disable a departing Principal before this transfer completes.

## Android and privacy-safe operations

Both Android applications require Android 8.0 or later and set `FLAG_SECURE`, blocking screenshots and recent-app previews where the OS honors it. Routine CI builds instrumentation APKs but does not start emulators; emulator execution is manual and optional. Contact values must not enter offline queues, response caches, notifications, logs, clipboard helpers or analytics. Calls and WhatsApp actions must use server-mediated, single-recipient intents and must not persist the revealed value; until that reviewed workflow exists, keep direct protected-contact actions disabled.

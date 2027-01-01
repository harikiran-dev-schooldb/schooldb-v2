# External security review: server-managed contact storage

This is a proposed assessment scope, not a completed review, certification or production activation approval. Functional verification and production key/restore setup remain separate prerequisites. Review the actual release commit and its deployment configuration, record findings and remediation, then reference the dated report in the activation evidence.

## Application encryption and storage boundary

- Review secure use of Node's established AES-GCM and HMAC APIs, envelope parsing, random nonce generation, authenticated context, key separation and error handling in `src/features/privacy/server-contact-crypto.ts`. This is an implementation and threat-model assessment, not research into breaking cryptographic algorithms.
- Confirm the documented limitations: shared backend custody, no per-school/per-row cryptographic key isolation, observable equality tokens, and the distinction between server-managed source contacts and school-held Contact Vault records. Review how authorization and record/tenant binding prevent unauthorized record substitution or disclosure.
- Audit every covered Prisma and raw SQL read/write/search/export path against `server-contact-contract.ts`. Examine nested writes, bulk operations, identity uniqueness/normalization, background jobs, providers and all unsupported query operations. Confirm that raw SQL and legacy clients cannot silently downgrade storage.
- Verify that logs, exception messages, API caches, offline queues, free text, documents, provider copies and historical backups have the stated coverage and retention treatment. Do not infer that contacts outside the declared field manifest are encrypted.

## Authorization and clients

- Assess real Clerk/OTP sessions, sensitive-session freshness, designated Principal checks, membership permissions, school switching and tenant boundaries across web, Android and backend routes. Synthetic identity adapters do not replace this assessment.
- Check request approval scopes, reveal timing, grant expiry/revocation, stale responses, caching and lifecycle changes. Review the separate school-held Vault delivery, approved-device, recovery and Principal-succession flows. An active optional Vault must not be silently reassigned to server custody.
- Verify that Android binaries contain no backend storage keys and contact-bearing data follows the declared cache/notification policy. Inspect authenticated behavior on the actual signed release and deployed backend.

## Key custody and operations

- Review Vercel runtime-secret access, independent recovery custody, least privilege, MFA, audit logging, emergency access and key retention. A second variable in the same deployment account is not independent recovery.
- Verify custody and retrieval of every key version required by retained data and backups, including the stable lookup key. Data-key rotation must preserve historical recovery; lookup-key replacement requires a separate reviewed migration.
- Observe a real isolated provider backup/restore and recovered-key readback, with the matching manifest, measured recovery objectives and documented operators. A synthetic local dump and a provider branch count comparison do not establish this evidence.
- Assess maintenance ordering, old/new replicas, database ownership and transaction-local migration privileges, batch compare-and-swap, concurrency, normalized identity conflicts, rollback/resume and failure handling. Database/application administrators remain in the server-managed trust boundary.
- Examine enforcement evidence and release controls. The migration tool validates evidence reference presence; it cannot establish that an external review or recovery drill actually occurred. Report references must identify real evidence, and unresolved findings must not be hidden by placeholder references.

Production activation should use the reviewed release and resolve findings according to the organization's release policy. This document does not itself authorize or satisfy that gate.

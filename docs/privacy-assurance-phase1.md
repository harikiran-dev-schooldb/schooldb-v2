# SchoolDB Privacy Assurance — evidence-first rollout (Phase 1)

This phase adds a **read-only, school-scoped privacy assurance panel** to Principal → Privacy & Security. It does not turn on encryption, move data, delete records, change logins, or certify production.

## What has been implemented in this phase

- The panel derives Vault active status, approved Principal browser count, verified recovery copies, contact migration status, and selected privacy operating mode from the existing school-scoped Privacy & Security data.
- It offers a copyable, deliberately limited Principal statement, and lists reasons a school cannot truthfully claim full encrypted coverage.
- It explicitly refuses blanket assurances of no data leaks, total SchoolDB inability to access all data, automatic plaintext removal, or independent certification.
- Pure state evaluator + unit coverage for incomplete and complete prerequisite combinations.

## What is true about the current system

- Student contact records explicitly saved in the Contact Vault use client-side encryption and a school-owned key. The web-hosted client and its authorized users and devices remain in the trust boundary.
- Existing student profile fields may still contain plaintext; turning on the Contact Vault creates encrypted copies but does **not** erase those fields. Some migration tools are previews using synthetic records only.
- Identity, medical and document vaults are not covered by the currently described Contact Vault.
- Backups, logs, exports, external service providers and historical plaintext require independent treatment.

## Evidence and contractual gates before broader sales claims

- [ ] Inventory all contact/identity/medical/document fields and every read/write/export/search/notification path across Web and Android.
- [ ] Cover existing plaintext contact paths and any contact-visibility UI with server-side authorization and tenant isolation tests; no client-side-only masking.
- [ ] Produce a reviewed, recoverable, auditable migration procedure for **real** contacts before any plaintext deletion; dry-run against an isolated Neon branch, keep rollback and retention evidence.
- [ ] Demonstrate that authenticated users without authorized keys cannot decrypt scoped Vault records; include malicious clients, expired/revoked devices, cross-school and cross-record attempts.
- [ ] Review backup retention, logging of sensitive data, provider disclosures and operational access of administrators/support.
- [ ] Commission an external security assessment and correct critical/high findings; retain a dated scope and report. Do not claim the assessment exists beforehand.
- [ ] Arrange a legal review of customer contracts, data processing agreement, privacy notices, subprocessors, retention schedule, incident response and user rights appropriate to jurisdictions served.
- [ ] Maintain an incident-response procedure with detection, containment, notification and evidence preservation; no "guaranteed zero leaks" promise.
- [ ] Verify Web and Android builds, automated tests, CI, and access-control regressions before release.

## School-friendly, accurate language

"SchoolDB separates school data by membership and permissions. For contact information that a school specifically encrypts into its Contact Vault, the raw key is created and kept in an authorized school browser rather than being stored in the SchoolDB database. Existing unencrypted data and other modules need separate controls and migration. We cannot guarantee that a breach is impossible, nor claim that every item is unreadable to SchoolDB."

This statement is **not a certification**. School-specific status and migration evidence must be verified before claiming any particular school's coverage.

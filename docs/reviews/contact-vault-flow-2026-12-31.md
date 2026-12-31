# Contact access and Contact Vault review

Reviewed against 29bd5ca6 plus the local changes from this task. Application changes are not deployed. No production contact data was written, migrated, deleted or used as a test fixture. The production activation flag remains false.

## What changed

- Android now supports the existing encrypted single-field recipient protocol, rather than attempting only a legacy reveal. It generates an ephemeral recipient key, requests a field, waits for the Principal's approved web browser, consumes the one-time delivery and clears the visible value by the server deadline or lifecycle change. Keys and clear values are not intentionally persisted. This is not a claim of guaranteed memory erasure.
- Android requires a compatible backend response identifying the request's school. An older backend produces a clear update-required error. Authorization/network failures do not trigger a legacy fallback; only the existing no-encrypted-record response permits the separately authorized legacy endpoint.
- Principal setup, custody, encrypted delivery and recovery remain in an approved web browser. Android provides an explicit web handoff. Protected contact corrections also have a web handoff. Native Principal key custody/recovery and native encrypted correction authoring are not implemented or claimed.
- Android Vault, contact-delivery and contact-change requests cannot use response-cache fallback or the offline action queue. The queue itself rejects these operations. Completed network requests recheck the captured account/school.
- Principal web delivery and correction inboxes are scoped to school/membership, discard stale asynchronous results, conceal pending reviews after expiry and clear their session on hiding/locking. Inboxes lock after five minutes. Staff web reveals reject results that finish decrypting after cancellation.
- Proposed contact correction values clear when the form closes or the tab hides. Pending submissions check scope/lifecycle before transmission.
- Sensitive Vault reads/writes revalidate current Principal membership, approved browser and active key authorization in the relevant transaction. Initialization/recovery transactions recheck current Principal membership. Rotation mutations use the same current-device check.
- The Principal delivery inbox shows requester identity, role, student and reason. Delivery expiry never extends the inbox/server deadline.
- Legacy reveals now respect production enforcement and emergency-hold history even when the school is still in Standard mode. A recovery transition does not restore legacy contact visibility.
- Consumed encrypted delivery payloads are removed while request/audit metadata remains. Expired payloads are pruned for the school when a later authorized reveal request is created. This is event-driven cleanup, not proof of a configured periodic retention job or backup erasure.
- Non-Principal privacy-page visitors get a role explanation and eligible staff requests instead of a thrown authorization error reaching the generic page-failure boundary.
- The privacy center is keyed by school and membership. Recovery-code views conceal their codes and clear code-entry fields on page hiding.

## Connected verification

1. Applied every repository migration to a new isolated PostgreSQL instance on localhost. Production URLs were not used.
2. Existing database fixtures passed for Vault school isolation and contact approval/grant/revocation constraints.
3. `scripts/verify-contact-vault-flow.mjs` passed 27 connected checks using actual application services, the contact record API, the current Prisma schema and real local PostgreSQL transactions. Coverage includes requests, Principal approval, two recovery verifications, encrypted save/read, revision conflicts, blocked legacy reveals, one-time encrypted delivery, payload cleanup, contact correction, second-device approval, last-device protection, lost-device recovery, disabled membership, revoked device/grant, school boundaries, emergency hold and recovery-state masking.
4. The connected fixture replaces authenticated identity, outbound notification transport and rate-limit storage. It retains real sensitive-session verification against synthetic authentication events. It does not verify Clerk login, real OTP delivery, push delivery, production rate-limit infrastructure or a human-operated browser flow.
5. All 686 web tests passed. Targeted lint, production build and standalone typecheck passed before the subsequent explanatory-copy-only edit; that edit received targeted lint and whitespace checks.
6. Android app/support-workspace unit tasks and debug APK compilation passed. A JVM test invokes the actual web encryption helper and decrypts its output in the native recipient implementation. This checks functional interoperability, not independent protocol security.
7. The user completed the existing Eswari Principal login. The deployed Privacy & Security page loaded the Principal center and reported: Vault active at key v1, two of two recovery copies verified, one approved browser, Standard mode, contact migration not verified and two of nine staff accounts ready for email fallback. The current in-app browser is not the approved browser. Both delivery and correction unlock attempts remained locked with “Register this Principal browser as a Vault device first.” No browser was enrolled or approved, and no recovery code was requested or exposed.
8. The deployed access inbox reported zero pending requests, zero active grants and zero privacy alerts. Approval controls and encrypted inbox entry points were inspected. A real production grant/delivery/correction was not created; those mutations were exercised with synthetic data in the connected fixture instead.
9. Android Studio's Pixel 8 Pro API 37.1 emulator had an installed SchoolDB app signed in as A Hari Kiran, Super Admin, in the demo school. Dashboard, students and a sampled student's Details/Family tabs loaded; the sample showed no parent contact and no contact reveal/Vault panel. This is not an eligible staff or Principal walkthrough of the updated build. The installed build/backend combination was not attested as containing the local changes, and live encrypted delivery remains unverified.
10. Live review found Staff Access explanatory copy overstating approval coverage for ordinary contact fields. Local copy now scopes the claim to this controlled workflow, mentions policy/enforcement and clarifies that revocation cannot erase copied information.

The connected test is added to the disposable PostgreSQL CI job. Android release CI uses Node 22 for the web/native interoperability fixture. CI configuration changes have not themselves run on GitHub during this task.

## Exactly what saves in production

The database remains shared, with school identifiers and application access checks. The deployment does not automatically convert existing contacts.

| Record | Saved data | Important boundary |
| --- | --- | --- |
| `Student` and existing module records | Ordinary profile fields, including existing contact fields | These remain readable through authorized database queries until a separately verified migration changes their storage. A Vault save does not erase them. |
| `EncryptedStudentData` | School/student IDs, CONTACT category, encrypted JSON ciphertext, nonce, format/algorithm, key version and revision timestamp | The Principal browser encrypts the contact payload before PUT. The API stores ciphertext and validates authorization/record revision. |
| `SchoolVault`, `VaultKeyVersion` | Vault state, active version and key-verification metadata | These are not readable copies of the raw school key. |
| `VaultDevice`, `VaultDeviceKeyEnvelope` | Approved device identity/public key, fingerprint, wrapped school key and authorization state | The browser's private key stays in its browser storage. The server stores the wrapped envelope, not that private key. |
| `VaultRecoveryEnvelope` | Encrypted recovery envelopes and verification metadata | Raw recovery codes are displayed to the Principal for offline custody, not intentionally saved as clear database fields. |
| `ContactAccessRequest`, `ContactAccessGrant`, `ContactAccessEvent` | Requester, school, scope, reasons, approval/expiry/revocation and audit metadata | These are ordinary metadata, not encrypted contact values. People must not paste contact values or secrets into free-text reasons. |
| `ContactRevealRequest`, `ContactEncryptedDelivery` | Recipient/session context and a short-lived encrypted single-field payload with a wrapped delivery key | Staff do not receive the school's Vault key. Consumption removes the payload and preserves request/audit metadata. |
| `ContactChangeRequest` and its envelopes | Operation, reasons, expected source revision and an encrypted proposal for Principal devices | Approval updates encrypted contact data. It does not silently update the ordinary plaintext student fields. |

### Principal save

```mermaid
flowchart LR
  A[Principal enters contact in approved browser] --> B[Browser encrypts contact JSON]
  B --> C[API rechecks school, Principal, device, key and revision]
  C --> D[Neon stores encrypted contact copy and metadata]
  D --> E[Approved browser reads ciphertext and decrypts locally]
```

### Approved staff reveal

```mermaid
flowchart LR
  A[Staff requests scope approval] --> B[Principal approves scope and expiry]
  B --> C[Staff requests one student field with a reason]
  C --> D[Approved Principal browser prepares recipient-encrypted delivery]
  D --> E[Server rechecks current authorization and consumes delivery once]
  E --> F[Staff browser or Android decrypts and briefly displays field]
```

Backups may contain both the existing readable profile values and encrypted copies. A display timeout or live-table cleanup cannot erase historical backups, exports or information a person already copied. Provider storage encryption is separate from application-level Contact Vault coverage.

## Production activation remains blocked

The code still defines `PRODUCTION_PRIVACY_RELEASE_ENABLED = false`. The readiness evaluator deliberately reports these evidence gates false:

- `exposureAuditComplete`
- `independentSecurityReviewVerified`
- `backupRecoveryDrillVerified`
- `productionSecretsRotated`

Local successful tests must not be used to flip these fields to true.

Required evidence/work before activation:

1. Complete the exposure inventory and authenticated role matrix across web, Android, search, reports/exports, imports, communication, caches, offline queues, logging and supported contact actions. Review all contact categories and remaining module paths, not just the fields in the tested flow.
2. Obtain the independent review required by the project's release policy and resolve its findings. This task is application implementation and functional verification, not that independent review.
3. Perform a production-like Neon provider recovery/PITR drill with Vault/device/recovery data and synthetic unlock/recovery. Record operation IDs, target time, reconciliation results and recovery objectives. A migrated local database is not a provider restore drill.
4. Rotate and revoke predecessor production credentials through the proper providers and retain verification evidence. No production credentials were rotated by this task.
5. Verify the real migration procedure for existing contacts, including reconciliation, account/OTP fallback compatibility, rollback and retention. Existing preview tooling is not approval to erase real contacts.
6. Confirm each target school's active Vault, two verified recovery copies, usable approved Principal browser, verified contact/account migration, current key state and matching encrypted-copy coverage. The Principal UI confirms the demo school has an active v1 Vault, two verified recovery copies and one approved browser. This current browser is not approved, migration remains unverified, operating mode is Standard and only two of nine accounts have email fallback ready. Encrypted-copy coverage and the usability of the original approved browser were not attested.
7. Deploy the compatible backend and Android changes, then perform the authenticated Principal/staff device walkthrough. If native Principal custody or native correction authoring is required, that remains a separate implementation requirement; this build uses approved-browser handoffs.
8. Agree and verify retention for expired deliveries, proposals, audit metadata, exports and backups. Event-driven live cleanup is not a complete retention policy.
9. Keep actual privacy activation as a separate, explicit release decision after the required evidence exists. Do not delete plaintext, change school mode or enable the global release flag as a shortcut.

## Final checks

- Web tests: 686 passed.
- Connected local application/database checks: 27 passed.
- Existing local database constraint/isolation fixtures: passed.
- Android unit tests, web/native interoperability and debug assembly: passed.
- Final targeted lint, production build and standalone typecheck: passed.
- Production deploy/activation: not performed.
- Real Principal login, privacy overview, request inbox and unapproved-browser lock: verified against deployed demo UI.
- Live authorized-browser decrypt/delivery/correction and authenticated new-build Android flow: not verified, as described above.

## Existing Principal login

The existing designated Principal remains Eswari. The user completed the normal email OTP sign-in in the in-app browser, and the Principal center loaded successfully. No duplicate Principal, ownership transfer or account-role change was created. Principal authentication does not by itself approve a new Vault browser. This session has no approved device key and cannot unlock the existing Vault; the original approved Principal browser must approve an enrollment after checking its fingerprint, or the Principal must follow the supported recovery procedure with a verified offline code. Neither security-sensitive action was performed by this review.

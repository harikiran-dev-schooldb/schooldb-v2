# Demo student contacts and staff read boundary

## Scope

The reported ordinary profile eye control revealed a value already included in the API response. A client-only mask is not an authorization boundary. The fix keeps contact values out of ordinary student responses for active contact-requester roles: Teacher, Accountant, Receptionist and non-Principal School Admin. A scoped grant authorizes only the existing audited, short-lived reveal; it does not populate ordinary profile JSON. Principal/Super Admin Standard-mode access and linked family self-service remain separate role-authorized workflows. School-held privacy enforcement continues to apply independently.

Covered sources include web student profiles/edit reads/directories and mutation responses, native admin student/family projections and teacher rosters, related enrollment/fee projections, student search, compliance overview, and contact-bearing complete/student-master/snapshot export entry points. Masked edits preserve existing phone/email/address values and messaging consent. This is not a certification of every contact-bearing field, document, third-party integration or legacy copy in the application.

## Validation

- 697 web tests, typecheck and targeted lint passed.
- The isolated 2,000-student fixture passed: ordinary web/direct/native API responses contain no usable contact before or after a grant, contact-based directory search is suppressed, audited reveals continue to work, revocation denies reveals, Principal Standard-mode reads remain explicit, and a masked profile edit preserves original contacts. Provider identity/notification adapters are synthetic; no production messages were sent.
- 55 Android tests and the signed release assembly passed. Android was updated in place with data/login preserved. Its live-only paths bypass response caches, and the existing cache refuses structured phone/contact payloads on both read and write.

## Sample data procedure

Use [seed-demo-student-contacts.sql](../../scripts/seed-demo-student-contacts.sql). It is fixed to school slug `demo`, refuses prepared server encryption or school-held privacy enforcement, locks candidates and skips students with any existing phone, linked-parent phone or school-held Vault contact. It changes only an empty primary phone and its update timestamp. Non-dialable `000`-prefixed ten-digit values are rejected by the application's Indian-mobile normalization and therefore cannot be used for OTP or normal WhatsApp delivery. Messaging consent and login/account records are not changed.

The SQL compares exact before/after JSON snapshots inside the transaction: existing/student-excluded rows (including other schools), every student field except the intended primary phone/update time, and all existing encrypted student records must be unchanged. A mismatch aborts the transaction.

Rehearsal branch `br-rapid-sky-ayq770fm` (`demo-contact-samples-preflight-20270101`) was created from protected production branch `br-rough-rain-ayzcl2os` at parent WAL position `0/709F8830`. It held 2,126 demo students. The first run populated 2,121 empty records; four students already had ordinary phones and one additional student had a school-held Vault copy without an ordinary phone. Existing Vault copies were preserved. A second run left 2,121 samples and 2,126 students, with no eligible updates.

## Production result

- Deployment `dpl_8kPxbkWsG4Wo9eXZjtD5Mw4WkaU5` completed Ready and was assigned the production domains. The normal Chrome Receptionist session reloaded the originally reported student. Ordinary primary phone was absent, the unaudited Show primary phone toggle was absent, and the header contained no `tel:` link. The controlled Reveal action without a current grant returned access denied.
- Only after that live deployment check, the rehearsed SQL ran on protected production branch `br-rough-rain-ayzcl2os`. At `2027-01-01T14:52:37.562Z`, demo contained 2,126 students and 2,121 `000`-prefixed sample primary phones. Four students' existing ordinary contacts and existing Vault records were preserved by the transaction's exact comparisons. One additional student remains without an ordinary phone because it already has a school-held Vault contact and was intentionally skipped. Other schools and all non-target student fields were unchanged.
- The installed Android Receptionist app loaded a now-populated PRE KG student. Its ordinary Details view contained no phone/email value. The protected Family control stayed masked and returned `Contact access is not authorized. Check the approved class/section, expiry and revocation status.` without an active grant. No grant was created, expanded or extended for these denial checks.
- The synthetic contact-flow fixture also verified that an authorized audited reveal still returns the saved phone after the ordinary profile restrictions, and that a grant does not put contact values back into ordinary API JSON.
- All 10,000 possible sample values in the tested numeric range were checked against the actual Indian-mobile normalizer and rejected as OTP/messaging identifiers. No login provisioning or messaging was triggered by the raw sample-data operation.
- No encryption activation or server-storage migration was performed. Both production activation flags were independently checked as `false`; production storage-state rows remained zero.

## Live PRE KG cross-client verification

On 2027-01-01, Receptionist Demo submitted `PRE KG sample contact verification revoke after checks` from the installed Android app, scoped only to PRE KG section A. Principal Eswari's refreshed Chrome Incognito session showed that exact request, with no whole classes selected and only section A checked. The expiry was set to one hour. After action-time user approval, the live inbox showed no pending request and one active grant. Database verification confirmed approval at 15:04:57.616 UTC and expiry at 16:04:57.383 UTC, with zero whole classes and only PRE KG/A.

The test used Keerthi Rao (`demo26-st-14`), whose primary phone is a synthetic sample. Android revealed it successfully at 15:05:45.865 UTC; manual Hide cleared it back to bullets. Normal Chrome, signed in as Receptionist Demo, revealed the same student's sample at 15:06:56.219 UTC and manual Hide returned it to Locked. The ordinary profile eye shortcut remained absent; its primary phone, email and address projections were empty.

Principal Chrome revoked this test grant at 15:07:46.702 UTC, before its original expiry. Android then denied a fresh reveal at 15:08:01.549 UTC, and normal Chrome denied a fresh reveal at 15:08:23.545 UTC. Both persisted audit decisions were `DENIED_GRANT`, following the two `REVEALED / ALLOWED` events. Android's refreshed history showed Request: Approved separately from Current and past access: Revoked, with the exact PRE KG/A scope. Refreshing the normal web profile kept the sample hidden and the unaudited eye shortcut absent.

At 15:08:49.547 UTC, production had zero pending demo requests, zero active demo grants and zero server contact storage-state rows. Only this test grant was revoked. Production encryption remains disabled; this verifies the existing contact-access boundary and sample reveal flow, not an encrypted-storage migration or security-review approval. No contact values, credentials or keys are recorded here.

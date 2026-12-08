# Issue 63 — security foundation (draft, not a rollout)
Baseline: `84942f99acdd73d0a5adb6426bb61b38607f047b`.

Confirmed exposure paths from source inspection:
- Web student profile GET only nulls protected contact fields for non-STANDARD privacy policies; teacher assignment authorization is not a contact approval.
- Student directory service searches phone, alternatePhone, fatherPhone, motherPhone and guardianPhone; search results/counts are therefore a disclosure oracle even if the UI masks rows.
- Android admin student detail selects raw student and linked-parent phone fields and returns them in both student and parent objects.
- Existing teacherClassScope combines subject allocations and class-teacher assignments but does not filter active academic years; the new policy needs current active-year enrollments.
- Existing Contact Vault owner check is SCHOOL_ADMIN + designated Principal; shared vault key cannot be delegated.
- Existing API response helper emits private, no-store. That alone does not prevent Android local persistence.
- Existing contact inventory includes support, WhatsApp, transport, health, pickup, admissions and account identity paths; review them along with exports, HTML/SSR, offline/cache, notifications, logs and search.
- Main branch protection is off at baseline. Do not merge this draft until security gates are complete.

This commit provides additive request/grant/event storage with composite tenant references and append-only event triggers, a pure deny-by-default policy, and initial policy unit tests. No feature endpoints or UI are enabled. Existing exposed paths remain and must be fixed before rollout.

Next: transactionally create requests, approve/reject and revoke with fresh Principal authentication, validate selected classes/sections against tenant records, derive current teacher scope and active enrollment, rate limit, audit before sending any single-field reveal, and test actual API paths. Bind session/device context to verified server data, not caller identity claims. Do not log free-text purpose, raw phones or cryptographic secrets. Keep encrypted contacts Principal-only until a separately reviewed mediated mechanism exists. No production migration or data deletion is authorized here.

Release gates: integration tests for unauthorized reveals, scope changes, isolation, expiry/revoke, denied audit, export/search bypass, Android persistence; database migration rehearsal and append-only trigger checks; web and Android builds; Principal dashboard and staff request UX; no merge until all pass.

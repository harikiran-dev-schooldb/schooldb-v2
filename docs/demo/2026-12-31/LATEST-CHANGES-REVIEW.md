# Latest changes and screenshot review

Reviewed 31 December 2026 against HEAD 29bd5ca6. Scope: the three commits after c77adccb, focused source inspection, read-only opened Chrome and Android screen checks. This is not an exhaustive release/security audit or a claim that all roles passed end-to-end tests.

## Current changes
- 00f78acb: new family home, parent teacher messaging, homework completion model/API/UI, Learning navigation, school branding, reduced motion and Hindi/Telugu strings.
- 5dae8d1b: notification inbox/menu presentation, bulk read actions, grouped attendance/homework and broader summary retrieval.
- 29bd5ca6: grouped staff unread totals and group read behavior across web/mobile while self-service accounts retain individual totals.
- User's uncommitted android/.version-code edit is 167 to 168. Version name remains 4.1.0. It was preserved.

## Confirmed checks
- Web: all 684 tests passed and TypeScript type checking passed.
- Opened Chrome: dashboard, notification menu/inbox and staff audit view loaded. Menu and inbox both showed 1 grouped unread item in this capture. No read toggles, bulk actions, messages or payments were submitted.
- Opened Android emulator: STUDENT Home, Learning/Homework in light and dark, and Fees loaded. Paid/outstanding and receipt controls are visible. Today's attendance explicitly shows Not recorded; online fee payments explicitly show disabled for this school.
- Parent-only messaging, multi-child switching, teacher/principal Android screens, write persistence, signed release artifacts and production migration state were not verified by these read-only screenshots.

## Findings to address
1. Teacher choices for siblings: service.ts stores a single student ID per enrollment scope. With two linked children sharing a scope, a later child overwrites an earlier mapping. Return an option for every matched child.
2. Long conversations: repository.ts orders messages ascending and takes 100. The initial thread can omit recent messages after the first 100. Introduce appropriate latest-message retrieval/history paging.
3. Verify revocation policy: existing parent-thread GET/reply/read paths scope the parent and school but do not themselves re-check an active parent–student link. Define and test continuing historical access versus revoked access consistently.
4. Android message refresh needs request-generation tests: selectedStudentId alone does not distinguish multiple requests for the same child or A-to-B-to-A switches. Optimistic mark-read suppresses request errors. Test and reconcile failure states.
5. Grouped notification pagination has raw prefetch caps while totals count all groups. Exercise datasets beyond 100 ordinary rows / 250 summary rows to detect missing or incomplete groups.

These findings are captured as prioritized implementation work in WEB-ANDROID-IMPLEMENTATION-PROMPT.md. This task creates the review and prompt; it does not silently apply production or application-code changes.

## Screenshot inventory
- screenshots/web-dashboard.png: fresh web operational dashboard.
- screenshots/web-notification-menu.png: grouped staff menu.
- screenshots/web-notification-inbox.png: grouped inbox with matching unread badge.
- screenshots/web-audit.png: administrator activity history with application and database event distinctions.
- screenshots/android-student-home.png: fresh LIGHT student home.
- screenshots/android-homework-light.png: LIGHT homework screen.
- screenshots/android-homework.png: DARK homework screen.
- screenshots/android-fees.png: loaded LIGHT fees with payments disabled.
- screenshots/android-parent-home.png: intermediate STUDENT loading state. Excluded from the presentation and final reference set.

Screenshots use the demo school. Their figures illustrate software behavior, not customer adoption, financial performance or measured savings. Chrome and the Android emulator are not assumed to prove that production runs the reviewed Git commit.

## Claim boundaries for demonstrations
Contact Vault client-side encryption covers contacts explicitly placed in that vault. Existing plaintext fields and other data categories need their own controls/migration. Audit event coverage is selective, not all activity. Session observations are not exact login timestamps. Database events do not infer a human actor and may overlap application events. Audit logs are not tamper-proof against database owners. No compliance certification or external assessment is implied.

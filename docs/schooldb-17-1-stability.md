# SchoolDB 17.1 — Stability & Premium Polish

## Implemented
- Prisma migration deploy has bounded retries only for initial P1001 connectivity failures (5, 15, 30 seconds). Missing configuration, credentials, migration errors, process failure and exhausted attempts remain hard stops. No schema changes.
- Both Android build pipelines retry Maven dependency HTTP 429 failures at most twice; compile, lint, test and packaging tasks are retained.
- Shared RemoteCombobox aborts superseded requests, clears source-specific state, distinguishes errors from empty data, exposes retry, and improves option sizing and validation states. No changes to API permissions or selected-value ownership.
- Compact authentication pages omit moving blurred auroras; reduced-motion users receive static decoration. Brand palette and existing assets remain.
- Added regression tests for the two retry mechanisms and a dark 320px login recovery scenario.

## Verification
Nine targeted infrastructure unit tests were executed with matching Git blob hashes on Node 22, and bash syntax verification passed. These use synthetic subprocess responses; they do not replace actual Prisma, Gradle or browser execution. Full project CI, authenticated staging browser tests, both Android emulator runs and visual review remain required.

Run `gh workflow run ci.yml --ref schooldb-17-1-stability -f run_android_emulators=true` from an authenticated checkout. Verify the staging base URL and dedicated test account match the candidate; do not run authenticated tests against production pupil data. Review CI and screenshots before merging. Check Vercel production readiness and /api/health after release.

No new dependencies, database mutations, paid plans, branding changes or authentication policy changes are introduced. Performance improvements are targeted; a full role-by-role visual and performance audit remains open.

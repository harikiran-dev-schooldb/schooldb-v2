# Local CI validation notes

Android emulator instrumentation is disabled for routine local, pull-request, merge-queue and push CI. To run it, manually dispatch the CI workflow and explicitly enable `run_android_emulators`. Ordinary Android unit tests, debug/release lint and assembly, and instrumentation APK compilation remain enabled on routine runs. The CI stage summary reports unrequested emulator jobs as skipped, never passed. External local CI launchers must likewise skip both `connectedDebugAndroidTest` stages explicitly unless the operator opts in. API 35 is the emulator baseline. Android 17 (API 37) can expose Espresso hidden API compatibility failures; keep API 37 testing as a separate compatibility check until verified. Do not disable screenshot protection or skip the existing UI assertions.

On macOS the local desktop Chromium project uses full bundled Chromium rather than the headless shell, with serial workers. CI treats flaky browser tests as failures. No browser assertions were removed.

The Excel compatibility gate tests the document workbook API used by the application, streaming writer output read through the document API, and archive glob/directory discovery. The unused upstream streaming reader has a known ordering race (https://github.com/exceljs/exceljs/issues/3064); its original strict reproduction remains available via `node scripts/verify-excel-dependency-candidate.mjs --check-stream-reader`. Do not adopt streaming imports until this diagnostic passes reliably.

Use only a disposable local PostgreSQL database with synthetic school records and development Clerk credentials. If a restored local school has a private production Blob logo reference, use a synthetic fixture without that reference; do not copy production Blob credentials into test environments. Production storage behavior is unchanged.

Local testing does not by itself prevent Vercel auto-deployment from main. Keep production rollout guards in place and review deployment settings.

Main Android instrumentation targets `:app:assembleDebugAndroidTest` and `:app:connectedDebugAndroidTest`. The embedded Support library has no instrumentation test sources; its code is exercised through the app test APK. This avoids packaging an empty library test APK, which exhausted the Gradle heap in CI. Unit tests, debug/release lint and debug/release assembly still include the shared library.

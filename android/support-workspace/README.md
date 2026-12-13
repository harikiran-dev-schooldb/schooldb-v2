# Embedded School Support workspace

The main Android app (`com.schooldb.mobile`) includes the existing native support implementation as a library with namespace `com.schooldb.support`. The separate standalone app retains application ID `com.schooldb.support` during the rollout. The embedded activity is not exported, and the host owns the Clerk session and Firebase registration.

## Build and release gates

- AGP built-in Kotlin uses `android.sourceSets.*.kotlin.directories` for the shared support Kotlin sources, not `java.srcDir`.
- From `android/`, run `./gradlew :support-workspace:testDebugUnitTest :app:assembleDebug :app:lintDebug :app:assembleRelease`.
- Validate resource merging, release shrinking and instrumentation.
- Test allowed and denied support access, school/account switching, session expiry, attachment sharing, ticket replies and notification deep links (including locked app and mismatched recipients).
- Verify host registration and sign-out do not interfere with standalone support registration.
- Verify existing main-app features and school privacy restrictions.
- Keep the standalone support release available until parity and production rollout are verified.

Do not release solely on the basis of source changes; passing builds and device tests are required.

# Embedded School Support workspace

The unified Android app uses the production-approved application ID `com.schooldb.support`, with Kotlin namespace `com.schooldb.mobile`. Existing Support source is reused through a library namespace `com.schooldb.support`. The legacy standalone project is retained as source and for rollback only, not as a second release. The embedded activity is not exported, and the host owns the Clerk session and Firebase registration.

## Build and release gates

- AGP built-in Kotlin uses `android.sourceSets.*.kotlin.directories` for the shared support Kotlin sources, not `java.srcDir`.
- From `android/`, run `./gradlew :support-workspace:testDebugUnitTest :app:assembleDebug :app:lintDebug :app:assembleRelease`.
- Validate resource merging, release shrinking and instrumentation.
- Test allowed and denied support access, school/account switching, session expiry, attachment sharing, ticket replies and notification deep links (including locked app and mismatched recipients).
- Verify in-place upgrades migrate legacy Support push registration, and host sign-out invalidates the unified device.
- Verify existing main-app features and school privacy restrictions.
- Keep the currently published Support app available until the unified update passes all release gates.

Do not release solely on the basis of source changes; passing builds and device tests are required.

## Shared UI

The original main SchoolDB Material theme and workspace navigation now live in `src/main/java/com/schooldb/mobile/`. The main Android app imports those same components, and Support delegates to them instead of maintaining a second theme and navigation implementation. Legacy Support tests compile the same shared files. Build the unified app only from `android/`.

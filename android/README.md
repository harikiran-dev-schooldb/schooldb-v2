# SchoolDB Android

Native Android client built with Kotlin and Jetpack Compose. The unified app ships under the existing approved Google Play application ID `com.schooldb.support`; the Kotlin namespace remains `com.schooldb.mobile`.

## Current mobile workspace

- School and mobile-number sign in
- WhatsApp OTP delivery and verification through the existing SchoolDB API
- Account selection when a number belongs to multiple users
- Teacher attendance, homework, notices, timetable, students, results and profile
- Family/student attendance, homework, fees, results, timetable, leave, calendar, transport, library loans, secure school-shared documents and notifications
- Administrator dashboards, reports, queries, announcements, homework publishing and school-operation lists
- Administrator mobile views for library, transport, inventory and upcoming birthdays
- Accountant workspace for students, fee payments and follow-up, staff attendance, inventory and support queries
- Receptionist workspace for student records, admissions, visitors, student health, authorized pickup, maintenance and support queries
- Server-enforced staff module permissions, including custom per-account access
- Light-mode SchoolDB design shared with the web app
- Emulator and production backend configuration

## Open and run

1. Open the `android` directory in Android Studio.
2. Let Android Studio install JDK 21 and synchronize Gradle if prompted.
3. Add your Clerk publishable key to `~/.gradle/gradle.properties`:

   ```properties
   CLERK_PUBLISHABLE_KEY=pk_test_your_key
   ```

4. Build or run the Android `app` configuration.

When `android/keystore.properties` contains `clerkProductionPublishableKey=pk_live_...`, a plain debug build connects to `https://www.schooldb.co.in/` with that matching Clerk key. This works on both physical devices and emulators. Without a live key, debug defaults to `http://10.0.2.2:3000/` and the development Clerk key.

For a local server on an emulator, start the web server with `npm run dev` and build with `-PSCHOOLDB_API_BASE_URL=http://10.0.2.2:3000/`. The app then uses the development Clerk key from `CLERK_PUBLISHABLE_KEY`. On a physical device, use your computer's LAN address instead of `10.0.2.2` for local testing.

To use another server for either build type, add this to `~/.gradle/gradle.properties` or pass it on the command line with `-PSCHOOLDB_API_BASE_URL=...`:

```properties
SCHOOLDB_API_BASE_URL=https://your-schooldb.example.com/
```

Production builds reject cleartext HTTP traffic. Use an HTTPS URL for deployed environments.
Release signing uses the same `android/keystore.properties` previously used by School Support. Verify the upload certificate against the existing Play listing before release. It is not needed for debug builds; without it, release builds are unsigned.
Debug and release use different signing keys. Switching from an installed debug app to release requires uninstalling the debug app, which clears its local sign-in state.

## Existing Support installations

The unified build replaces the old Support app in place when delivered through the same Play listing with a higher unused version code and matching signing identity. The legacy source directory is not a separate release target. Google sign-in continues to use the existing PKCE-protected `com.schooldb.mobile://auth/google` callback for backend compatibility; a callback URI scheme is independent of the application ID.

## Offline behavior

The primary teacher, family/student, and administrator dashboards cache their
latest successful read-only response on the device. If the server or network is
unreachable, SchoolDB can use a cached response saved within the previous 24
hours. Cache entries are isolated by Clerk user and school, and all cached API
responses are removed when the user signs out.

When no cached dashboard is available, the app shows the animated light-mode
connection screen with a retry action. Teacher attendance, homework and marks
can be queued offline and replayed when connectivity returns; the teacher
workspace shows how many changes are waiting. Leave requests, account switching,
OTP sign-in, and other writes still require a working connection.

Run the complete local verification suite with:

```bash
./gradlew lintDebug lintRelease testDebugUnitTest assembleDebug assembleDebugAndroidTest assembleRelease
```

Signed APK and Play Store AAB artifacts are produced by the repository's
**Android Release Artifacts** GitHub Actions workflow. Release binaries are not
committed to Git.

The app redeems the short-lived ticket returned by the SchoolDB OTP endpoint through Clerk's native Android SDK. The SDK then owns session persistence and refresh.

## Push notifications

Push notifications use Firebase Cloud Messaging installation IDs (FIDs). Add the Android app
`com.schooldb.support` to the Firebase project and download its
`google-services.json` file into `android/app/`. The file is ignored by Git. Replace any old `com.schooldb.mobile` configuration with the approved Support package configuration.

Configure these server environment variables from the same Firebase project's
service account:

```properties
FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n
```

Without `google-services.json`, Android builds normally but push registration is
disabled. Without the three server variables, announcements are still published
but push delivery is skipped.

Push payloads include `schoolSlug`, and the app rejects messages that do not
match the currently authenticated user and school. Signing out immediately
clears the local notification scope, removes displayed notifications, and
schedules network-constrained Firebase registration cleanup that survives
process death.

Android screenshots and recent-app previews are disabled because authenticated
screens can contain student, family, attendance, fee, and staff information.

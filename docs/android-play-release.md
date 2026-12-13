# Unified SchoolDB Android Play release

The `Android Release Artifacts` workflow builds, tests, lints and signs one app from `android/`, targeting the existing approved Play listing `com.schooldb.support`. The Kotlin namespace remains `com.schooldb.mobile`. The standalone Support source is shared by the integrated workspace; its legacy release workflow is disabled.

## Release prerequisites

1. Verify the existing shared Android upload keystore and alias match the upload certificate for `com.schooldb.support` in Play Console. Keep the Play App Signing key unchanged.
2. Use `SUPPORT_ANDROID_GOOGLE_SERVICES_BASE64` for the Firebase configuration containing that package. The workflow checks the package before building.
3. Grant the service account release access to `com.schooldb.support`; store its JSON in `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`.
4. Confirm the highest version code already uploaded on **all** Play tracks. The repository's old Support code is 91; unified code 92 is a starting point, not proof of availability. Increase `android/.version-code` if required.
5. Update the existing listing, privacy policy and Data Safety answers for the expanded ERP functionality.

Never commit signing keys, passwords, service-account JSON or generated Firebase files.

## Build and test

Run normal CI and verify both existing source projects compile, including the shared support library. Generate signed artifacts using **Actions → Android Release Artifacts → Run workflow** on the validated release commit. Leave publish_internal off for artifact-only builds. The manual upload option publishes only the unified bundle to the existing Support listing's Internal Testing track. Production promotion remains a separate Play Console decision.

## Physical-device release checklist

- Upgrade an installed Play-distributed School Support app without uninstalling; verify the account and school, login recovery and existing support tickets.
- Verify Google sign-in, school search, email OTP and role-based access.
- Verify principal, admin, staff, teacher, parent and student ERP workspaces.
- Verify attachments, support ticket operations, drafts, updates and notification deep links.
- Verify old device registration is replaced, and sign-out and account switching prevent stale alerts.
- Verify denied access and encrypted-school privacy restrictions.
- Review Play pre-launch reports, crash/ANR metrics and signing identity before promoting the update.

Do not distribute the old standalone AAB as a second application under the same package.

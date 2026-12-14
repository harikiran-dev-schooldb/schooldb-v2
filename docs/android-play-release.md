# Unified SchoolDB Android Play release

The `Android Release Artifacts` workflow builds, tests, lints and signs one app from `android/`, targeting the existing approved Play listing `com.schooldb.support`. The Kotlin namespace remains `com.schooldb.mobile`. The standalone Support source is shared by the integrated workspace; its legacy release workflow is disabled.

## Release prerequisites

1. Verify the existing shared Android upload keystore and alias match the upload certificate for `com.schooldb.support` in Play Console. Keep the Play App Signing key unchanged.
2. Use `SUPPORT_ANDROID_GOOGLE_SERVICES_BASE64` for the Firebase configuration containing that package. The workflow checks the package before building.
3. Grant the service account app-level **Release to production, exclude devices, and use Play App Signing** and **Release apps to testing tracks** permissions for `com.schooldb.support`; store its JSON in `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`. Account administrator permission is not required.
4. Confirm the highest version code already uploaded on **all** Play tracks. The repository's old Support code is 91; unified code 92 is a starting point, not proof of availability. Increase `android/.version-code` if required.
5. Update the existing listing, privacy policy and Data Safety answers for the expanded ERP functionality.

Never commit signing keys, passwords, service-account JSON or generated Firebase files.

## Build and test

Run normal CI and verify both existing source projects compile, including the shared support library. After the validated commit is merged into main, wait for a successful CI run on that exact main commit, then publish a stable GitHub Release with a tag beginning with `v` pointing at that commit. Publishing a stable release is the explicit production release decision. A failed, missing, canceled or still-running latest main CI run blocks production; complete CI and rerun the original release workflow before an upload is attempted. The Android Release Artifacts workflow now starts on **release published**, not on tag push, so creating a tag or draft alone does not build or upload. Prereleases and unrelated tag names are excluded from automatic publishing.

The workflow checks that the commit is reachable from main, validates signing and service-account configuration, runs the existing Android unit tests and release lint, builds and verifies the signed AAB, retains APK/AAB artifacts for 30 days, and uploads the unified bundle and R8 mapping to Google Play **Production** with `status: completed` (full rollout when Google allows publishing). It uses the existing pinned publishing action and hosted Ubuntu release runner. Google Play review, managed publishing, account eligibility and policy checks still apply. The workflow does not claim that submission makes an update instantly available. APK output metadata is checked for the expected package and tracked version code, in addition to the signed AAB check. GitHub Release notes and Play release notes are separate; update `distribution/google-play/schooldb/whatsnew/whatsnew-en-US` before the release.

For an artifact-only build, use **Actions → Android Release Artifacts → Run workflow** and leave `publish_internal` off. For a manual **Internal Testing** upload, turn it on and select a commit already merged into main. Manual dispatch never targets Production. Create a stable release through the GitHub UI or an authorized release publisher whose credentials permit downstream release-triggered workflows; releases created with the repository GITHUB_TOKEN normally do not trigger them. Do not publish a second release merely to retry an upload.

### First automated upload and troubleshooting

- Enable the Google Play Android Developer API in the service account's Google Cloud project and confirm both production and testing app-level release permissions for `com.schooldb.support`.
- Check the maximum version code already used in Play Console, including bundles not on an active track. Commit a higher unused `android/.version-code` before publishing. The workflow validates the local number, and Play rejects duplicate version codes; it does not auto-increment or retry a successful upload.
- Review the Actions run summary and Play Console → Production (or Testing → Internal testing for manual uploads). Google review or publishing restrictions may still apply. The first successful API upload must be verified by an authorized maintainer.
- If upload fails, read the error and check Play Console for whether the bundle or release already exists before rerunning. Do not blindly retry a possibly committed upload. If it is already present, use the existing bundle in Play Console as appropriate. Never expose the JSON key in logs or issues.
- The workflow serializes release builds; publish one release at a time and wait for its result before publishing another. GitHub concurrency may replace an older pending run with a newer one.
- For an AAB already uploaded to Internal Testing, promote the existing bundle through Play Console after physical-device verification; do not upload the same version code again. Future stable GitHub releases submit directly to Production; finish physical-device verification before publishing the stable release. Use managed publishing in Play Console if a separate post-review publication decision is required.

## Physical-device release checklist

- Upgrade an installed Play-distributed School Support app without uninstalling; verify the account and school, login recovery and existing support tickets.
- Verify Google sign-in, school search, email OTP and role-based access.
- Verify principal, admin, staff, teacher, parent and student ERP workspaces.
- Verify attachments, support ticket operations, drafts, updates and notification deep links.
- Verify old device registration is replaced, and sign-out and account switching prevent stale alerts.
- Verify denied access and encrypted-school privacy restrictions.
- Review Play pre-launch reports, crash/ANR metrics and signing identity before authorizing a stable production release (or promoting a previously tested bundle).

Do not distribute the old standalone AAB as a second application under the same package.

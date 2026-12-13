# Embedded School Support workspace

This first integration stage builds the existing native Support implementation as an Android library under the main SchoolDB Gradle project. The standalone application remains unchanged. No support launcher, activity, application, provider, push service or navigation route is registered by this library.

## Release gates

- Compile and run `./gradlew :support-workspace:assembleDebug :support-workspace:testDebugUnitTest :app:assembleDebug` from `android/`.
- Audit resource collisions, release shrinking and CI path filters.
- Expose a workspace entry only after verifying the active school membership and server support permissions. Retain support API authorization for every operation. Do not infer access from the Clerk session alone.
- Adapt the support UI to host-owned authentication, school/account switching, session expiration and sign-out. Clear caches and drafts on identity changes; never restore tickets for a different account.
- Use one Firebase messaging service and host-owned registration; route support notifications by verified school and account. Do not unregister a shared Firebase installation on leaving support.
- Add only the required support-attachments path to the existing non-exported FileProvider after reviewing its scope.
- Test parent, teacher, admin, support-agent, multi-school, denied-access and existing upgrade paths; preserve encrypted-vault restrictions.
- Keep the standalone support release available until main-app parity, notification delivery and production rollout are verified.

The embedded module is not yet user-accessible. Do not merge or release as a completed migration until these gates pass.

# Google Sign-In

This optional flow uses Google's authorization-code flow with PKCE, signed state cookies, a nonce, and RSA signature and claim verification. It matches the Google-verified email to the existing active SchoolDB membership in the selected school. No account creation or automatic Clerk account linking occurs. A short-lived Clerk ticket signs the user into the existing identity. Shared/ambiguous addresses and non-authoritative Google addresses must use OTP instead.

## Production setup

1. In Google Cloud Console, configure OAuth consent for SchoolDB and create a **Web application** OAuth client.
2. Add the authorized redirect URI `https://www.schooldb.co.in/api/v1/public/auth/google/callback`. The implementation accepts only the canonical HTTPS origin.
3. In Vercel production environment variables set `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, and `GOOGLE_SIGN_IN_ENABLED=true`. Keep the secret server-side. Redeploy.
4. Leave Clerk's native Google social connection disabled for this integration: enabling native auto-linking would bypass SchoolDB's account selection checks. Existing Clerk ticket sign-in remains unchanged.
5. Test a registered Gmail user, a registered Workspace user, shared email, unknown user, inactive user, wrong school, cancelled callback, expired state and both existing OTP methods. Review audit logs.

No Google access or refresh token is stored. The feature is disabled by default and requires HTTPS. To disable it, set the flag to false and redeploy.

The main Android app opens sign-in in the browser and returns through the **Open SchoolDB app** button. It uses the same web OAuth client, redirect URI and school-level Google policy. The app must use the production API origin. Deploy the server changes before distributing the Android build. Verify the round trip using a test school on that origin, including cancellation and a shared email that must fall back to Email OTP.

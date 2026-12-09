# SchoolDB 7.1 security rollout

## Release gate
- Run full CI, Prisma migration validation, disposable cross-school vault tests and both Android builds before merge.
- Validate Clerk Google, WhatsApp and email OTP, Cashfree checkout and native Support authentication in staging.
- Replace Google Play reviewer credentials with an isolated synthetic demo arrangement; no fixed OTP in production.
- Review active sessions for the former review identity; revoke suspicious sessions through Clerk after investigation.
- Verify production HTTPS and rate-limit ingress, backup retention and private storage permissions.

## Remaining boundaries
The Contact Vault is not full database encryption. Do not delete plaintext or enable encrypted cutover until all migration and login/communication compatibility gates pass. Identity, medical and document vaults need separate threat models and migration designs. Security alerts require verified recipients; do not send student details to push providers. Android cache encryption requires device testing and key-loss handling. Nonce CSP requires dynamic rendering and compatibility testing; production unsafe-eval is removed in this phase, not all inline scripts.

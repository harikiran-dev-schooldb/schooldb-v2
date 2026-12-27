# SchoolDB — Enterprise Unified Communication & Automation Centre

## 1. Phase 1 Audit Summary (Existing Assets Reused)

Before adding new tables or services, the repository was audited to avoid duplication:

- **Notifications & Push**: Reuses `Announcement`, `PushDeliveryJob`, `PushDevice`, `NotificationPreference`, `deliverAnnouncementPushDurably()` (`src/features/notifications/push-queue.ts`), Firebase Admin FCM, Web Push, and `/api/cron/push-delivery`.
- **WhatsApp**: Reuses `WhatsappCampaign`, `WhatsappRecipient`, `queueAutomatedWhatsappAlert()` (`src/features/whatsapp/service.ts`), Meta Cloud API status webhook, and `/api/cron/whatsapp`.
- **Automation Engine**: Reuses `AutomationRule`, `AutomationRun`, and `AutomationAction` (`src/features/automation/*`).
- **Support Tickets**: Reuses `SupportTicket`, `SupportTicketMessage`, and `/queries` (`src/features/queries/*`).
- **Privacy Modes**: Integrates directly with `SchoolPrivacyPolicy` (`STANDARD`, `SCHOOL_ENCRYPTED`, `NO_COLLECTION`) and `contactPrivacyEnforced(schoolId)` (`src/features/contact-access/enforcement.ts`).
- **Android**: Targets the existing production package `com.schooldb.support` (`android/app/build.gradle.kts`) and shared `android/support-workspace` Compose module — no separate app is created.

Existing duplicated raw Resend `fetch("https://api.resend.com/emails")` call sites identified for future migration to `sendEmailViaConfiguredProvider`:
- `src/features/automation/service.ts:143`
- `src/features/compliance/service.ts:129`
- `src/app/api/v1/public/auth/send-otp/route.ts:237`

## 2. Database Migration

An additive, backward-compatible migration is provided at:
- `prisma/migrations/20261227200000_unified_communication_centre/migration.sql`

It introduces:
`CommunicationProviderConfig`, `CommunicationSenderIdentity`, `CommunicationTemplate`, `CommunicationTemplateVersion`, `CommunicationMessage`, `CommunicationRecipient`, `CommunicationDeliveryAttempt`, `CommunicationSuppression`, `CommunicationEvent`, `CommunicationConsent`, `CommunicationUsage`, `CommunicationQuota`, `CommunicationAuditLog`, `EmailIntegration`, and `EmailThread`.

> **Not yet applied to Neon / production.** Review and run `npm run db:migrate:deploy` (or your controlled rollout pipeline) before using the new `/communications` APIs against a live database.

## 3. Environment Variables & Feature Flags

All provider integrations fail closed when unconfigured (no fabricated success responses). See `.env.example`:

- `COMMUNICATION_ENGINE_ENABLED` (default `true`)
- `COMMUNICATION_EMAIL_PROVIDER` (`RESEND` | `AWS_SES` | `GOOGLE_SMTP_RELAY`)
- `COMMUNICATION_SENDING_DOMAIN` (default `notify.schooldb.co.in`)
- `COMMUNICATION_EMAIL_FROM` (verified sender address)
- `COMMUNICATION_EMAIL_WEBHOOK_SECRET` (required for `/api/v1/webhooks/communications/email` HMAC-SHA256 verification)
- `COMMUNICATION_SMS_ENABLED` (default `false`; future SMS integration placeholder)
- `COMMUNICATION_GOOGLE_WORKSPACE_ENABLED` (requires `GOOGLE_OAUTH_CLIENT_ID` and `GOOGLE_OAUTH_CLIENT_SECRET`)
- `GOOGLE_SMTP_RELAY_HOST`, `GOOGLE_SMTP_RELAY_PORT`, `GOOGLE_SMTP_RELAY_FROM`
- `AWS_SES_REGION`, `AWS_SES_ACCESS_KEY_ID`, `AWS_SES_SECRET_ACCESS_KEY`
- `CRON_SECRET` (required for `/api/cron/communications`)

## 4. Google Workspace Sender Identities (`schooldb.co.in`)

Configured in `src/features/communication/constants.ts`:
- Independent OAuth-capable mailboxes: `founder@schooldb.co.in`, `support@schooldb.co.in`
- Aliases & Groups (never assumed to have independent OAuth credentials): `info@`, `marketing@`, `sales@`, `demo@`, `billing@`, `privacy@`, `security@`, `accounts@`, `reports@`, `no-reply@schooldb.co.in`

Manual setup required:
1. Configure Google Cloud OAuth consent & scopes (`gmail.modify`, `calendar.events`, `drive.file` only where approved).
2. Store OAuth refresh secrets in your secret manager / encrypted server env (never in DB plaintext or client bundles).
3. Configure Google Admin Console SMTP Relay with IP/TLS restrictions if using SMTP relay.

## 5. DNS Setup for `notify.schooldb.co.in`

Configure before enabling production bulk email:
- **SPF**: `notify.schooldb.co.in` TXT — `v=spf1 include:_spf.google.com include:amazonses.com ~all` (include only enabled providers)
- **DKIM**: `<selector>._domainkey.notify.schooldb.co.in` TXT — 2048-bit key from Resend / AWS SES / Google Admin
- **DMARC**: `_dmarc.notify.schooldb.co.in` TXT — start `p=none`, tighten to `v=DMARC1; p=quarantine; rua=mailto:security@schooldb.co.in; pct=100; adkim=s; aspf=s`
- **Return-Path / Bounce**: `bounces.notify.schooldb.co.in` — provider-assigned CNAME/MX

## 6. Security & Privacy Guarantees

- **Privacy Overrides Everything**: `WHATSAPP` and `SMS` are blocked outside `STANDARD`. Under `SCHOOL_ENCRYPTED` or `NO_COLLECTION` (or active contact privacy boundary), plaintext sensitive student details cannot be sent over external channels.
- **Cashfree Safety**: `recordCommunicationEvent()` rejects `FEE_PAYMENT_CONFIRMED` unless `verified === true`, `gatewayStatus` is `SUCCESS` or `PAID`, and `paymentPosted !== false`.
- **Ambiguous Outcome Protection**: Network timeouts and HTTP 5xx responses from email providers set `ambiguousOutcome = true` and `requiresManualCheck = true` instead of blindly resending.
- **Webhook Integrity**: Timing-safe HMAC-SHA256 verification with 5-minute replay tolerance and monotonic status progression (`DELIVERED` cannot regress to `ACCEPTED`).
- **RBAC**: All 10 granular permissions live in `src/features/communication/permissions.ts` and are enforced server-side on every API route.

## 7. Completed vs Remaining Work / Blockers

**Implemented & verified (unit tests, Prisma validation, TypeScript, ESLint):**
- Phase 1: Repository audit & architecture mapping
- Phase 2: Additive Prisma schema + SQL migration + client generation
- Phase 3 (core): Unified engine (`engine.ts`), privacy guards (`privacy.ts`), RBAC (`permissions.ts`), safe EN/TE/HI template renderer (`templates.ts`), webhook verifier (`webhook-security.ts`), Resend adapter + SES/SMTP/Gmail/SMS readiness checks (`providers.ts`)
- Phase 4: `/[schoolSlug]/communications` 11-tab Communication Centre UI + navigation + route-access & staff-permissions wiring + `/api/v1/communications/*` + `/api/cron/communications` + `/api/v1/webhooks/communications/email`
- Phase 6 (core): Real DB-derived `buildPrincipalDailyBriefing` & `buildParentWeeklyDigest` (`digests.ts`)
- Phase 7 (core): Duplicate-safe `ingestSupportEmail` (`support-inbox.ts`) + aggregated cross-school org endpoint (`/api/v1/communications/org`)
- Phase 8 (core): Real delivery/cost/quota analytics (`analytics.ts`)

**Pending / External configuration required:**
- Apply migration `20261227200000_unified_communication_centre` to Neon DB (and optionally append `'communications'` to `allowedRoutes` for existing curated schools that already have `'notifications'` + `'whatsapp'`).
- Install `@aws-sdk/client-ses` if enabling Amazon SES, and an SMTP TLS transport (e.g. `nodemailer`) if enabling Google SMTP Relay.
- Wire live Google Workspace Gmail API OAuth token exchange/refresh, Calendar demo scheduling, and Drive integration once Google Cloud credentials are provisioned.
- Migrate the 3 legacy raw Resend fetch sites to `sendEmailViaConfiguredProvider`.
- Phase 9: Add native Jetpack Compose screens inside existing `android/support-workspace` (`com.schooldb.support`) consuming `/api/v1/communications/*`.
- Phase 10: Run staging integration tests, Cashfree sandbox tests, webhook replay tests, and load tests with synthetic data before production rollout.

# SchoolDB Business & Growth 5.0

Owner console: /marketing/business. Sign in through the existing SchoolDB login first.

## Activation
Set server-only SCHOOLDB_PLATFORM_OWNER_CLERK_IDS in Vercel Production and local .env to the comma-separated Clerk user IDs of explicitly approved platform owners. Each account must already have an active SUPER_ADMIN membership. An empty value denies everyone. Do not use a public environment variable or grant new memberships to activate this feature.

Apply additive migrations through the normal production migration pipeline; locally verify the target database then run prisma migrate deploy and prisma generate. Existing schools and their entitlements are not modified by migrations. Never run migrate reset on existing data.

## Workflow
- Brand website consent-based lead capture → owner sales pipeline → follow-up and stage management.
- Record module scope and annual contract value with start/end dates; actual entitlement updates remain in existing school settings. No automatic suspensions or payment processing.
- Create a quotation, issue it, mark acceptance, then generate one invoice from its snapshot; issue and mark paid manually. Print/save PDF from the owner console. Commercial records are not certified GST tax invoices; obtain appropriate statutory documentation separately.
- Create a new isolated demo tenant with unique demo- slug and only the initiating owner membership. No production records copied; use onboarding checklist and existing setup pages. Public interactive demo is a fictional browser-only preview, not a live trial or login. Trial expiry is tracked, not automatically enforced.
- Daily protected Vercel cron /api/cron/business-renewals at 03:15 UTC (08:45 IST) creates deduplicated owner inbox alerts at applicable 30/14/7-day, due and overdue thresholds. CRON_SECRET must be configured. No email, WhatsApp or external reminders are sent.
- Public demo enquiries are rate limited and deduplicated by school/email; repeated requests do not overwrite lead information. Privacy requests should be reviewed by the owner.

## Release checks
Verify migration status, anonymous denial, unallowlisted SUPER_ADMIN denial, allowed-owner access, consent and input validation, lead submission and stage changes, trial tenant separation, billing transitions and duplicate-invoice prevention, daily cron authorization and deduplication. Perform mutation testing only in disposable staging/local databases with fictional contacts. Verify actual visual layout on mobile and desktop; no live customer submissions during smoke testing.

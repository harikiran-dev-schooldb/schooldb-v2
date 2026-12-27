<p align="center">
  <a href="https://www.schooldb.co.in/">
    <img src="public/schooldb-brand-logo-horizontal.png" alt="SchoolDB" width="340" />
  </a>
</p>

<p align="center">
  <img src="public/readme/schooldb-hero-motion.svg" alt="SchoolDB — One platform. Every school. Connected." width="100%" />
</p>

<p align="center">
  <strong>The connected school operating platform — academics, operations, finance, unified communications, compliance, privacy &amp; family engagement.</strong>
</p>

<p align="center">
  <a href="https://www.schooldb.co.in/"><strong>Official website</strong></a> &nbsp;·&nbsp;
  <a href="#whats-new-since-72121fe">What&apos;s new</a> &nbsp;·&nbsp;
  <a href="#product-experience">Screenshots</a> &nbsp;·&nbsp;
  <a href="#platform-modules">Modules</a> &nbsp;·&nbsp;
  <a href="#quick-start">Quick start</a>
</p>

<p align="center">
  <img alt="License AGPL-3.0-only" src="https://img.shields.io/badge/License-AGPL--3.0--only-4338CA?style=flat-square" />
  <img alt="Web and Android" src="https://img.shields.io/badge/Platforms-Web%20%26%20Android-0D9488?style=flat-square" />
  <img alt="Multi-school" src="https://img.shields.io/badge/Architecture-Multi--tenant-334155?style=flat-square" />
  <img alt="Languages EN TE HI" src="https://img.shields.io/badge/Templates-EN%20%C2%B7%20TE%20%C2%B7%20HI-F59E0B?style=flat-square" />
</p>

<p align="center">
  <img alt="Next.js 16.5" src="https://img.shields.io/badge/Next.js-16.5-000000?style=flat-square&logo=nextdotjs" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white" />
  <img alt="TypeScript 5" src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" />
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-Neon-4169E1?style=flat-square&logo=postgresql&logoColor=white" />
  <img alt="Prisma 7" src="https://img.shields.io/badge/Prisma-7-2D3748?style=flat-square&logo=prisma" />
  <img alt="Kotlin" src="https://img.shields.io/badge/Kotlin-Jetpack%20Compose-7F52FF?style=flat-square&logo=kotlin&logoColor=white" />
</p>

<p align="center">
  <a href="https://github.com/harikiran-dev-schooldb/schooldb-v2/actions/workflows/ci.yml">CI status</a> &nbsp;·&nbsp;
  <a href="docs/COMMUNICATION_CENTRE.md">Communication Centre docs</a> &nbsp;·&nbsp;
  <a href="docs/SCHOOL-DEMO-RUNBOOK.md">Demo runbook</a> &nbsp;·&nbsp;
  <a href="docs/user-guides/README.md">User guides</a>
</p>

<p align="center">
  <img src="public/readme/pulse-divider.svg" alt="" width="100%" />
</p>

## What&apos;s new since `72121fe`

Major upgrades delivered across **130+ commits** covering web, backend, database, payments, LMS, communications, privacy, and Android:

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>📊 Command Center &amp; Term Fee Health</h3>
      <ul>
        <li><strong>Student Fee Health Semi-Gauge</strong> with <strong>Term dropdown</strong> (<em>All terms</em>, <em>Term 1</em>, <em>Term 2</em>, …) counting each student <strong>once</strong> by status across <strong>both Web and Android</strong>.</li>
        <li><strong>Cash Flow Pulse</strong> with target line, net cash flow, and <strong>Expenses vs budget</strong> bar.</li>
        <li><strong>Daily Trends (7D / 30D)</strong> powered by IST SQL aggregates with target overlay and keyboard/tap dots.</li>
        <li><strong>Attendance Watchlist</strong> showing Top 3, Lowest 3, and clickable unmarked registers.</li>
        <li><strong>Overdue Aging</strong> (<code>1–30</code>, <code>31–60</code>, <code>61–90</code>, <code>90+</code> days) + <strong>Compliance readiness</strong> strip.</li>
        <li>Redesigned <strong>House strength</strong> with spectrum bar, balance badge, monogram crest tiles, and mini share rings.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>💬 Unified Communication Centre</h3>
      <ul>
        <li>New <strong>11-tab single-line workspace</strong> at <code>/{schoolSlug}/communications</code>.</li>
        <li><strong>Provider-independent email engine</strong> (live <strong>Resend</strong> with <code>Idempotency-Key</code> &amp; ambiguous-outcome safety; Amazon SES &amp; Google SMTP Relay readiness; feature-flagged SMS).</li>
        <li><strong>12 <code>schooldb.co.in</code> Google Workspace identities</strong> (mailboxes vs aliases/groups) + <code>notify.schooldb.co.in</code> SPF/DKIM/DMARC checklist.</li>
        <li><strong>EN / TE / HI branded template builder</strong> with XSS escaping and desktop/mobile live preview.</li>
        <li><strong>Principal Daily Briefing</strong> &amp; <strong>Parent Weekly Digest</strong>, signed HMAC webhook + suppression list, Email-to-Support ticket sync, and 10 granular RBAC permissions.</li>
        <li><strong>1-click WhatsApp fee recovery</strong> &amp; <strong>1-click PTM briefing</strong>.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>💳 Multi-Gateway Payments &amp; LMS</h3>
      <ul>
        <li><strong>Cashfree Payments</strong> reconciliation &amp; settlement views.</li>
        <li><strong>Easebuzz Payments</strong> family checkout &amp; staff tracking.</li>
        <li><strong>Direct UPI</strong> (₹0 extra gateway fee) + verification queue.</li>
        <li><strong>Virtual Accounts</strong> webhook reconciliation &amp; per-school payment gateway toggles.</li>
        <li><strong>LMS &amp; Video Courses</strong> with authenticated byte-range streaming (Bunny playback), assignments, scheduled quizzes, quiz integrity, and <strong>AI MCQ generation</strong>.</li>
        <li><strong>Board starter templates</strong> in Guided Setup &amp; marketing <strong>fee savings calculator</strong>.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🛡️ Privacy, Compliance &amp; Android</h3>
      <ul>
        <li><strong>Redesigned 6-tab Privacy &amp; Security Center</strong> (Overview, Access &amp; Sign-in, Trusted Devices, Privacy &amp; Migration, Vault &amp; Keys, Retention &amp; Audit) with live <strong>Communication Channel Impact</strong> strip, fixed save-bar state, and CSV audit export.</li>
        <li><strong>Compliance &amp; Identity</strong> APIs explicitly gated by module &amp; role for strict-package schools.</li>
        <li><strong>Report Studio</strong> with scheduled exports, sortable tables, attendance unlock approvals, and syllabus/branch filtering.</li>
        <li><strong>Android (<code>com.schooldb.support</code>)</strong>: Term-filtered Fee Health Semi-Gauge, payment-return deep links, offline section caching, theme options, redesigned sign-in, and automated Google Play Internal &amp; Production releases.</li>
        <li>Upgraded to <strong>Next.js 16.5.2</strong> with SQL-aggregated dashboards and optimized bulk imports.</li>
      </ul>
    </td>
  </tr>
</table>

<p align="center">
  <img src="public/readme/pulse-divider.svg" alt="" width="100%" />
</p>

## The SchoolDB ecosystem

| Product | Designed for | Experience |
| :--- | :--- | :--- |
| **SchoolDB Web** | School leaders, principals, office teams, accountants &amp; teachers | Full multi-tenant command center, academics, fees, communications, compliance &amp; privacy |
| **SchoolDB Android (unified app)** | Admins, teachers, accountants, receptionists, parents &amp; students | Role-specific native Jetpack Compose workspaces + integrated Support desk · [Android guide](android/README.md) |
| **SchoolDB Brand Website** | Prospective schools &amp; decision-makers | Interactive configurators, fee savings calculator, live UI previews &amp; demo enquiry · [schooldb.co.in](https://www.schooldb.co.in/) |

> The Google Play application ID **`com.schooldb.support`** is retained. Production builds come from `android/`; `school-support-android/` is retained for legacy testing only.

## Product experience

### Administrator &amp; Finance workspace

<table>
  <tr>
    <td width="50%"><img src="public/product-screenshots/admin-command-center.png" alt="SchoolDB admin command center" /></td>
    <td width="50%"><img src="public/product-screenshots/admin-payments.png" alt="SchoolDB admin fee payments" /></td>
  </tr>
  <tr>
    <td align="center"><strong>Command Center</strong><br /><sub>Live attendance, fee health, trends &amp; action inbox</sub></td>
    <td align="center"><strong>Payments &amp; Ledger</strong><br /><sub>Direct UPI, Cashfree, Easebuzz, receipts &amp; reconciliation</sub></td>
  </tr>
</table>

### Family &amp; Student self-service workspace

<table>
  <tr>
    <td width="25%"><img src="public/product-screenshots/student-overview.png" alt="SchoolDB student overview" /></td>
    <td width="25%"><img src="public/product-screenshots/student-attendance.png" alt="SchoolDB student attendance" /></td>
    <td width="25%"><img src="public/product-screenshots/student-homework.png" alt="SchoolDB student homework" /></td>
    <td width="25%"><img src="public/product-screenshots/student-results.png" alt="SchoolDB student results" /></td>
  </tr>
  <tr>
    <td align="center"><strong>Overview</strong><br /><sub>Daily snapshot</sub></td>
    <td align="center"><strong>Attendance</strong><br /><sub>Status &amp; history</sub></td>
    <td align="center"><strong>Homework</strong><br /><sub>By subject</sub></td>
    <td align="center"><strong>Results</strong><br /><sub>Marks &amp; progress</sub></td>
  </tr>
</table>

> [!NOTE]
> Screenshots use anonymized demo data. Never commit real student, parent, staff, payment, or contact details.

## Platform modules

| Area | Capabilities |
| --- | --- |
| **Admissions &amp; students** | Enquiries, smart pipeline, seat capacity, approval inbox, student records, guardians, ID cards, certificates, promotions &amp; alumni |
| **Academics &amp; LMS** | Academic years, board starter templates, syllabi/branches, classes, sections, timetables, homework, video LMS (byte-range streaming), scheduled quizzes, AI MCQ generation, exams &amp; report cards |
| **Attendance** | Daily/period registers, attendance unlock approvals, date-range calendar filters, watchlist (top/lowest/unmarked), low-attendance tracking &amp; rankings |
| **Fees &amp; finance** | Term-based student fee health, overdue aging, Direct UPI (₹0 fee), Cashfree, Easebuzz, virtual accounts, per-school gateway toggles, receipts, expenses &amp; 1-click WhatsApp fee recovery |
| **Communication Centre** | 11-tab unified hub, Resend/SES/SMTP abstractions, 12 `@schooldb.co.in` Workspace identities, EN/TE/HI templates, automation rules, digests, signed webhooks, suppressions, Email-to-Ticket sync &amp; analytics |
| **Support &amp; PTM** | Staff tickets, parent QR queries, reply templates, SLA escalations, PTM slots &amp; 1-click PTM briefing |
| **School operations** | Staff attendance &amp; payroll, visitors &amp; gate passes, student health, pickup authorization, inventory, library loans, transport routes &amp; maintenance tickets |
| **Reports &amp; compliance** | Report Studio with scheduled exports, sortable tables, management analytics, UDISE+, APAAR, PEN readiness, low-attendance evidence &amp; CSV exports |
| **Privacy &amp; student care** | 6-tab Privacy &amp; Security Center, `STANDARD` / `SCHOOL_ENCRYPTED` / `NO_COLLECTION` modes, zero-knowledge Contact Vault, recovery custody, key rotation, retention, audit CSV export &amp; confidential care |
| **Platform &amp; tenancy** | Per-school module packages (`route-access`), custom landing pages, Bulk Operations Excel import, copy school setup, and organisation command metrics |

### Role-based journeys

| Role | Primary experience |
| --- | --- |
| **Super Admin** | Manage schools, module packages, provider config, cross-school health &amp; governance |
| **School Admin / Principal** | School setup, staff permissions, Command Center, Communication Centre, Compliance &amp; Privacy Vault |
| **Teacher** | Attendance registers, homework, LMS lessons/quizzes, marks, PTM &amp; class communications |
| **Accountant** | Fee plans, collection, Direct UPI/Cashfree/Easebuzz reconciliation, expenses &amp; overdue recovery |
| **Receptionist** | Enquiries, admissions pipeline, visitor passes, student lookup &amp; front-office support |
| **Parent** | Multi-child overview, attendance, homework, LMS, notices, fee checkout &amp; receipts |
| **Student** | Daily agenda, attendance, homework, LMS video courses, results &amp; support |

## Architecture

```mermaid
flowchart LR
  U[Web Users] --> N[Next.js 16.5 App Router]
  M[Android · com.schooldb.support] --> N
  N --> A[Clerk Auth + Re-Auth Guard]
  N --> Z[Tenant + Role + Module RBAC]
  Z --> P[Prisma ORM 7]
  P --> D[(Neon / PostgreSQL)]
  N --> G[Cashfree · Easebuzz · Direct UPI · VA]
  N --> C[Unified Communication Engine]
  C --> E[Resend · SES · Google Workspace]
  C --> W[Meta WhatsApp Cloud API]
  C --> F[Firebase FCM & Web Push]
  N --> S[Local / Vercel Blob / Bunny Video]
```

Every school-scoped request enforces the same security boundary:

```text
Authenticated identity → active school membership → module & role permission → privacy policy → tenant-scoped data
```

<p align="center">
  <img src="public/readme/pulse-divider.svg" alt="" width="100%" />
</p>

## Quick start

### Prerequisites

- **Node.js 22** (matches CI) &amp; npm
- **PostgreSQL** (local or Neon)
- **Clerk** application
- Optional credentials for Resend, Meta WhatsApp, Cashfree, Easebuzz, Firebase, Bunny Video, and Vercel Blob

### 1. Install &amp; configure

```bash
git clone https://github.com/harikiran-dev-schooldb/schooldb-v2.git
cd schooldb-v2
npm ci
cp .env.example .env.local
```

Minimum `.env.local` values:

```dotenv
DATABASE_URL="postgresql://..."
DIRECT_DATABASE_URL="postgresql://..."
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_..."
CLERK_SECRET_KEY="sk_..."
SCHOOLDB_BOOTSTRAP_SECRET="replace-with-a-long-random-secret"
```

Generate a bootstrap secret:

```bash
openssl rand -hex 32
```

### 2. Migrate &amp; run

```bash
npx prisma generate
npm run db:migrate:local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and visit `/onboarding` once to create the first `SUPER_ADMIN` and school. Additional schools are created under **Schools → Add School**.

## Integrations &amp; environment configuration

Use `.env.example` as the single source of truth. Never commit secrets.

<details>
<summary><strong>Unified Communication Centre &amp; Google Workspace</strong></summary>

- Full setup, `notify.schooldb.co.in` SPF/DKIM/DMARC records, and rollout guide: [docs/COMMUNICATION_CENTRE.md](docs/COMMUNICATION_CENTRE.md)
- Env vars: `COMMUNICATION_ENGINE_ENABLED`, `COMMUNICATION_EMAIL_PROVIDER`, `COMMUNICATION_SENDING_DOMAIN`, `COMMUNICATION_EMAIL_FROM`, `COMMUNICATION_EMAIL_WEBHOOK_SECRET`, `COMMUNICATION_SMS_ENABLED`, `COMMUNICATION_GOOGLE_WORKSPACE_ENABLED`, `GOOGLE_SMTP_RELAY_*`, `AWS_SES_*`, `RESEND_API_KEY`, `CRON_SECRET`.
- Privacy rules (`STANDARD`, `SCHOOL_ENCRYPTED`, `NO_COLLECTION`) always override automation rules and fallback channels.

</details>

<details>
<summary><strong>Payments (Cashfree · Easebuzz · Direct UPI · Virtual Accounts)</strong></summary>

- Cashfree: `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`, `CASHFREE_ENV`
- Easebuzz: `EASEBUZZ_KEY`, `EASEBUZZ_SALT`, `EASEBUZZ_ENV`
- Direct UPI: configurable per school in **Settings → Direct UPI** (₹0 extra gateway fee).
- Virtual Accounts: webhook secured via `VIRTUAL_ACCOUNT_WEBHOOK_SECRET`.
- Payment success notifications fire strictly after verified payment confirmation and receipt posting.

</details>

<details>
<summary><strong>WhatsApp Cloud API &amp; Push Notifications</strong></summary>

- Meta WhatsApp: `META_PHONE_NUMBER_ID`, `META_WA_TOKEN`, `META_APP_SECRET`, `META_WABA_ID`, `META_WA_*` templates.
- Firebase FCM &amp; Web Push: `FIREBASE_*`, `NEXT_PUBLIC_FIREBASE_*`, `NEXT_PUBLIC_WEB_PUSH_VAPID_KEY`, `WEB_PUSH_VAPID_PRIVATE_KEY`, `WEB_PUSH_SUBJECT`.
- Helper scripts:
  ```bash
  node scripts/create-attendance-correction-whatsapp-template.mjs
  node scripts/create-staff-attendance-whatsapp-template.mjs
  node scripts/create-support-assignment-whatsapp-template.mjs
  ```

</details>

<details>
<summary><strong>Storage, LMS Video &amp; E2E Testing</strong></summary>

- Storage: `SCHOOLDB_PRIVATE_STORAGE_DIR` (local) or `BLOB_READ_WRITE_TOKEN` (Vercel Blob).
- Authenticated LMS video playback supports byte-range streaming &amp; Bunny Video integration.
- Playwright E2E: `E2E_BASE_URL`, `E2E_SCHOOL_SLUG`, `E2E_AUTH_STATE`, `E2E_STUDENT_AUTH_STATE`.

</details>

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Next.js development server |
| `npm run build` | Generate Prisma client &amp; build production bundle |
| `npm run typecheck` | Run TypeScript (`tsc --noEmit`) |
| `npm run lint` | Run ESLint |
| `npm run test` | Run Node.js unit &amp; contract tests |
| `npm run validate` | Validate `prisma/schema.prisma` |
| `npm run db:migrate:local` | Safely apply migrations to local PostgreSQL only |
| `npm run db:migrate:deploy` | Apply production migrations (used by `vercel-build`) |
| `npm run demo:seed -- --apply` | Idempotently seed fictional demo readiness data |
| `npm run demo:check -- --strict` | Verify demo content and safety checks |
| `npm run demo:preflight` | Full pre-demo gate (`typecheck`, `lint`, `test`, `validate`, `build`, `demo:check`) |
| `npm run test:e2e` / `test:e2e:public` / `test:e2e:student` | Playwright E2E suites |
| `npm run web-push:keys` | Generate Web Push VAPID keys |

## Quality &amp; verification

```bash
# Web quality gate
npm run lint && npm run typecheck && npm run test && npm run validate && npm run build

# Android Kotlin & tests (run inside android/)
./gradlew :app:compileDebugKotlin testDebugUnitTest lintDebug
```

See [GitHub Actions](https://github.com/harikiran-dev-schooldb/schooldb-v2/actions) for live CI status and signed Google Play release workflows, [android/README.md](android/README.md) for mobile build setup, and [docs/SCHOOL-DEMO-RUNBOOK.md](docs/SCHOOL-DEMO-RUNBOOK.md) for school walkthroughs.

## Security, privacy &amp; tenancy

- All tenant queries are scoped by `schoolId` with active membership verification.
- Permissions are enforced server-side across pages, route handlers, server actions, webhooks, exports, and cron jobs.
- Never commit `.env*`, API keys, recovery codes, or real student/parent PII.
- Privacy modes (`STANDARD`, `SCHOOL_ENCRYPTED`, `NO_COLLECTION`) override communication automations and channel fallbacks.
- Contact Vault keys remain under Principal browser control; recovery codes and decrypted contacts are never logged.

## Project structure

```text
schooldb-v2/
├── android/                    # Unified native Android app (com.schooldb.support)
├── school-support-android/     # Legacy support source (testing only)
├── .github/workflows/          # CI & Google Play release automation
├── prisma/                     # Schema & backward-compatible migrations
├── public/
│   ├── product-screenshots/    # Anonymized web product captures
│   └── readme/                 # Self-hosted animated SVG README visuals
├── scripts/                    # Migration, template, demo & load-test utilities
├── src/
│   ├── app/                    # App Router pages, API routes, webhooks & crons
│   ├── components/             # Shared design system components
│   ├── features/               # Domain modules (dashboard, fees, communication, privacy, lms, ...)
│   └── lib/                    # Auth, RBAC, tenancy, storage & integrations
├── tests/                      # Unit & contract test suites
├── e2e/                        # Playwright end-to-end tests
└── docs/                       # Runbooks, Communication Centre & role guides
```

## License &amp; contact

Licensed under **AGPL-3.0-only** — see [LICENSE](LICENSE) for full terms.

For support, demonstrations, or security enquiries: [support@schooldb.co.in](mailto:support@schooldb.co.in)

<p align="center">
  <img src="public/readme/pulse-divider.svg" alt="" width="100%" />
</p>

<p align="center">
  <strong>SchoolDB</strong><br />
  <sub>Clarity for the people who keep a school moving.</sub><br />
  <a href="https://www.schooldb.co.in/">schooldb.co.in</a>
</p>

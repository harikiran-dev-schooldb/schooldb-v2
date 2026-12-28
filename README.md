<p align="center">
  <a href="https://www.schooldb.co.in/">
    <img src="public/schooldb-brand-logo-horizontal.png" alt="SchoolDB" width="340" />
  </a>
</p>

<p align="center">
  <img src="public/readme/schooldb-hero-motion.svg" alt="SchoolDB — One platform. Every school. Connected." width="100%" />
</p>

<p align="center">
  <strong>One app. One connected school.</strong><br />
  Admissions, academics, attendance, fees, communication and family engagement — across Web, PWA and Android.
</p>

<p align="center">
  <a href="https://www.schooldb.co.in/"><strong>Official website</strong></a> &nbsp;·&nbsp;
  <a href="#platform-highlights">Highlights</a> &nbsp;·&nbsp;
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

## Why SchoolDB

SchoolDB connects the people who run a school with the families they serve. School leaders can review attendance and fee health, office teams can manage admissions and collections, and teachers and families can work from the same school records.

Each school has its own workspace, academic structure, enabled modules and staff permissions. Available pages and communication channels depend on the school's configuration and privacy policy.

## Platform highlights

| Workflow | What SchoolDB brings together |
| --- | --- |
| **Admissions to enrollment** | Enquiries, application reviews, seat planning, follow-up tasks and student conversion. Admission planning supports one-time admission fees and named optional fees in Year 1 quotes; these estimates are separate from ERP billing. |
| **Daily school oversight** | Command Center with attendance watchlists, unmarked registers, term-filtered student fee health, cash-flow trends and overdue aging. |
| **Teaching and learning** | Timetables, homework, LMS video courses, assignments, scheduled quizzes, exams and results. |
| **Fees and payment follow-up** | Fee plans, installments, outstanding balances, receipts, Cashfree/Easebuzz checkout, Direct UPI verification and reconciliation workspaces. |
| **Communication and support** | Announcements, push notifications, WhatsApp workflows, support tickets and a Communication Centre with multilingual templates, delivery tracking and digests. |
| **Reports that lead to action** | Report Studio with academic-year, class, section and syllabus/branch scope, configurable columns, sorting, saved formats, scheduled exports and print/PDF workflows. |
| **School-controlled privacy** | Privacy modes, trusted devices, contact-vault workflows, retention controls and audit history. |
| **Connected mobile workspaces** | The unified Android app serves staff and families through the existing `com.schooldb.support` package, with integrated Support and selected offline workflows. |

> **Integration status:** Resend is the implemented Communication Centre email transport. Amazon SES and Google SMTP Relay currently expose readiness checks and return an unsupported-transport result; Gmail OAuth, Calendar and Drive integration still require implementation and configuration. SMS is a placeholder. See the [Communication Centre rollout guide](docs/COMMUNICATION_CENTRE.md) for remaining work. Source code in this repository does not establish production rollout status.

## The SchoolDB ecosystem

| Product | Designed for | Experience |
| :--- | :--- | :--- |
| **SchoolDB Web** | School leaders, principals, office teams, accountants &amp; teachers | Full multi-tenant command center, academics, fees, communications, compliance &amp; privacy |
| **SchoolDB PWA** | Staff, parents &amp; students using supported browsers | Installable web experience with opt-in notifications; see [getting started](docs/user-guides/getting-started.md) |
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
> Product captures illustrate the interface and may differ from the current release. Use fictional or anonymized data for new screenshots; never commit real student, parent, staff, payment or contact details.

## Platform modules

| Area | Capabilities |
| --- | --- |
| **Admissions &amp; students** | Enquiries, smart pipeline, seat capacity, approval inbox, student records, guardians, ID cards, certificates, promotions &amp; alumni |
| **Academics &amp; LMS** | Academic years, board starter templates, syllabi/branches, classes, sections, timetables, homework, video LMS (byte-range streaming), scheduled quizzes, AI MCQ generation, exams &amp; report cards |
| **Attendance** | Daily/period registers, attendance unlock approvals, date-range calendar filters, watchlist (top/lowest/unmarked), low-attendance tracking &amp; rankings |
| **Fees &amp; finance** | Term-based student fee health, overdue aging, Direct UPI verification, Cashfree, Easebuzz, virtual accounts, per-school gateway toggles, receipts, expenses &amp; 1-click WhatsApp fee recovery |
| **Communication Centre** | Unified hub, Resend email delivery, EN/TE/HI templates, automation rules, digests, signed webhooks, suppressions, email-ingestion support &amp; analytics; additional transports require implementation |
| **Support &amp; PTM** | Staff tickets, parent QR queries, reply templates, SLA escalations, PTM slots &amp; 1-click PTM briefing |
| **School operations** | Staff attendance &amp; payroll, visitors &amp; gate passes, student health, pickup authorization, inventory, library loans, transport routes &amp; maintenance tickets |
| **Reports &amp; compliance** | Report Studio with scheduled exports, sortable tables, management analytics, UDISE+, APAAR, PEN readiness, low-attendance evidence &amp; CSV exports |
| **Privacy &amp; student care** | 6-tab Privacy &amp; Security Center, `STANDARD` / `SCHOOL_ENCRYPTED` / `NO_COLLECTION` modes, school-controlled Contact Vault, recovery custody, key rotation, retention, audit CSV export &amp; confidential care |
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
flowchart TD
  Web["Web / PWA"] --> App["Next.js App Router"]
  Android["Android: com.schooldb.support"] --> App
  App --> Access["Clerk, tenant scope and permissions"]
  Access --> Domains["School workflows and privacy policy"]
  Domains --> DB["Prisma / PostgreSQL"]
  Domains --> Payments["Payment integrations"]
  Domains --> Messages["Email, WhatsApp and push"]
  Domains --> Storage["Private files and LMS video"]
```

School-scoped operations combine authenticated identity, active membership, module access, role permissions and privacy policy before accessing tenant data. Web and Android share the backend APIs.

| Layer | Technology |
| --- | --- |
| Web | Next.js 16.5.2 App Router, React 19, TypeScript, Tailwind CSS 4 |
| Data | PostgreSQL / Neon, Prisma 7 with the PostgreSQL adapter |
| Identity | Clerk sessions, school membership and server-side permissions |
| Android | Kotlin, Jetpack Compose and the integrated Support workspace |
| Delivery | Vercel deployment configuration and GitHub Actions verification/release workflows |

<p align="center">
  <img src="public/readme/pulse-divider.svg" alt="" width="100%" />
</p>

## Quick start

### Prerequisites

- **Node.js 22** (matches CI) &amp; npm
- **Local PostgreSQL** for the quick start below; Neon or another hosted PostgreSQL service for deployed environments
- **Clerk** application
- Optional credentials for Resend, Meta WhatsApp, Cashfree, Easebuzz, Firebase, Bunny Video, and Vercel Blob

### 1. Install &amp; configure

```bash
git clone https://github.com/harikiran-dev-schooldb/schooldb-v2.git
cd schooldb-v2
npm ci
cp .env.example .env
```

Set these values in `.env` for a local development database:

```dotenv
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/schooldb?schema=public"
DIRECT_DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/schooldb?schema=public"
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_..."
CLERK_SECRET_KEY="sk_..."
NEXT_PUBLIC_BASE_URL="http://localhost:3000"
SCHOOLDB_BOOTSTRAP_SECRET="replace-with-a-long-random-secret"
```

Create the empty `schooldb` database first, and replace `USER` and `PASSWORD` with local PostgreSQL credentials. Use development keys from the same Clerk application.

The Prisma configuration loads `.env` directly; Next.js also supports `.env.local`. Using `.env` here lets both the Prisma CLI and web server read the same configuration. Avoid conflicting database values in `.env.local` or your shell.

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

Open [http://localhost:3000/onboarding](http://localhost:3000/onboarding), sign in or create a Clerk account, and enter the bootstrap secret to create the first `SUPER_ADMIN` and school. Bootstrap is available only while no active Super Admin exists. Additional schools are created under **Schools → Add School**.

The local migration command accepts only matching local database targets. For an intentionally selected hosted development or staging database, use the reviewed deployment migration procedure described in [production readiness](docs/production-readiness.md). `npm run build` generates the Prisma client and builds the app; `vercel-build` applies migrations only when `VERCEL_ENV=production`.

### 3. Configure school access

Set up the academic year, classes, sections, staff accounts and module permissions before inviting users. Authentication methods depend on school policy and enabled providers. See the [role guides](docs/user-guides/README.md) and [Google sign-in setup](docs/google-sign-in.md).

For a school demonstration, follow the [demo runbook](docs/SCHOOL-DEMO-RUNBOOK.md) and use a dedicated fictional-data tenant. Review the seed command's target and options before applying changes.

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
- Direct UPI: configurable per school in **Settings → Direct UPI**, with a staff verification queue. Review provider and bank terms separately.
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

## Documentation

| Guide | Use it for |
| --- | --- |
| [User guides](docs/user-guides/README.md) | Getting started and role-specific daily workflows |
| [School demo runbook](docs/SCHOOL-DEMO-RUNBOOK.md) | Preparing and presenting a fictional-data demonstration |
| [Admissions workspace](docs/admissions-workspace.md) | Admissions planning and operational workflows |
| [Report Studio](docs/report-studio.md) | Report scope, exports, saved formats and schedules |
| [Communication Centre](docs/COMMUNICATION_CENTRE.md) | Provider setup, feature flags and rollout limitations |
| [PWA push setup](docs/PWA_PUSH_SETUP.md) | Browser and installed-app notification configuration |
| [Android guide](android/README.md) | Native app setup, backend selection and offline behavior |
| [Google Play releases](docs/android-play-release.md) | Android signing and release procedure |
| [Production readiness](docs/production-readiness.md) | Deployment and operational checks |
| [Local CI validation](docs/local-ci-validation.md) | Reproducing repository verification locally |

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Next.js development server |
| `npm start` | Serve an existing production build |
| `npm run build` | Generate Prisma client &amp; build production bundle |
| `npm run typecheck` | Run TypeScript (`tsc --noEmit`) |
| `npm run lint` | Run ESLint |
| `npm run check:conflicts` | Detect unresolved merge markers |
| `npm run security:secrets` | Scan for committed credentials |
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

Use a disposable test database for checks that require database access. Browser tests need Playwright browsers and, for authenticated projects, a dedicated test account session. See `.env.example` for E2E settings.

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
├── prisma/                     # Schema & migration history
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

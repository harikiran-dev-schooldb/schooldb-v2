# SchoolDB — School Demo Playbook

**One app. One connected school.**

For conversations with a Chairman, Correspondent, Principal, office team, Accountant or teacher lead. Use this playbook to connect their daily work to a small number of useful screens.

| Meeting | Use this format | Goal |
| --- | --- | --- |
| First introduction | 60 seconds | Earn interest and identify one priority |
| Busy decision-maker | 10 minutes | Demonstrate one problem, its workflow and the family experience |
| School team | 35 minutes | Follow a connected school journey and agree on a scoped pilot |

**Presenter rule:** Demonstrate only workflows verified in the selected release and demo tenant. Describe unfinished integrations as requirements to review. Use fictional records throughout.

[Preparation runbook](docs/SCHOOL-DEMO-RUNBOOK.md) · [Product overview](README.md) · [User guides](docs/user-guides/README.md) · [Communication setup](docs/COMMUNICATION_CENTRE.md) · [Report Studio](docs/report-studio.md) · [Android setup](android/README.md)

## 1. Prepare the demonstration

### The day before

- [ ] Choose a dedicated fictional-data school and dedicated demo accounts. Present with a School Admin account; open platform-owner controls only for an agreed multi-school discussion.
- [ ] Record the release being shown, school slug, active academic year, class/section and one fictional student's admission number.
- [ ] Confirm the required modules and role permissions are enabled. Verify each screen on the actual demo device.
- [ ] Prepare separate browser profiles or devices for Admin, Teacher and Family so role changes do not interrupt the story.
- [ ] Populate the same student's attendance, homework, exam results, fee plan, partial payment and receipt. Include an unpaid installment and a second fully paid example for comparison.
- [ ] Prepare an admission enquiry, a follow-up task, seat planning and a Year 1 quote containing tuition, a one-time admission fee and a named optional fee.
- [ ] Prepare Report Studio with an academic year, reporting period and class scope that return useful fictional rows.
- [ ] Keep payment demonstrations in a verified sandbox/test environment. Use a prepared fictional receipt when no sandbox is available. Leave WhatsApp automation off and use message previews by default.
- [ ] Save approved screenshots or a short screen recording of the same journey for an offline fallback. Android screenshot restrictions may require approved existing captures or web views; see the Android guide.
- [ ] Review the existing release and migration status before the visit. Schedule any necessary deployment separately, with time to verify it. Do not make deployment or production migration part of the presentation.

Run repository verification against the intended development/test configuration:

```bash
npm run demo:preflight
```

For a read-only content check of the selected tenant:

```bash
DEMO_SCHOOL_SLUG=demo npm run demo:check
DEMO_SCHOOL_SLUG=demo npm run demo:check -- --strict
```

These commands use the configured database; confirm the target without displaying credentials. `demo:preflight` runs typecheck, lint, tests, Prisma validation, build and the default readiness check. Strict readiness also requires recommended content areas. Resolve `BLOCKED` findings and review `IMPROVE` findings before presenting.

If fictional content needs seeding, review [the seed script](scripts/seed-demo-readiness.mjs) first. It defaults to plan-only, requires an existing school and academic setup, and rejects remote targets unless explicitly overridden. Do not seed, reset, import or migrate production during a demo.

### Fifteen minutes before the meeting

- [ ] Charge laptop and phone; carry chargers, a hotspot and the necessary display adapter.
- [ ] Confirm sign-in, school name, role, academic year and selected student.
- [ ] Open the dashboard, chosen priority workflow, Report Studio and family view once.
- [ ] Open the unified SchoolDB Android app (`com.schooldb.support`) if mobile is part of the meeting.
- [ ] Mute personal device notifications, close unrelated tabs and use a readable browser zoom.
- [ ] Keep credentials, database consoles, provider dashboards and private inboxes off the presentation display.
- [ ] Confirm the offline fallback opens without internet.

## 2. Introduce SchoolDB in 60 seconds

> “Good morning, Father / Sir / Madam. I'm Hari Kiran, building SchoolDB. It brings admissions, attendance, fees, teaching and family updates into one connected school workspace, available on the web and Android.
>
> For example, the office can find a student's record, the teacher can update attendance and homework, and management can review pending work from the same school information.
>
> Which area takes the most follow-up in your school today: admissions, attendance, fees or parent communication?”

Listen before opening the next screen. Repeat their priority in their own words and use it to choose the demonstration.

If they have no time:

> “I understand. I can leave a one-page overview and, if useful, share a short video through your preferred contact. Who would be the right person for a brief follow-up?”

Leave only materials that are ready: a visiting card, one-page overview, short app video or a limited demo account. Agree on a contact method and follow-up date when they are willing. Do not push through a full demo after they decline.

## 3. Choose the journey by audience

| Audience | Start with | Evidence to show | Useful next step |
| --- | --- | --- | --- |
| Principal / Correspondent | Daily visibility and pending work | Dashboard → attendance or fees → scoped report | Agree on the first pilot workflow |
| Accountant | Outstanding balances and payment status | Student ledger → installment → verified receipt → outstanding report | Review fee heads, terms and opening balances |
| Front office / admissions lead | Enquiry to enrollment | Enquiry → follow-up → seat plan → quote → prepared enrolled student | Map the admission process and import template |
| Teacher lead | Everyday classroom work | Class register → homework → marks → family view | Test one class with a teacher champion |
| Trust / multi-campus leadership | Campus access and reporting scope | Authorized school switching → each school's dashboard and permissions | Confirm campus structure and reporting needs |

Use one fictional student as the thread. Where enrollment conversion has already been prepared, explain the transition and open the resulting record; do not convert an application merely to fill presentation time.

## 4. The 10-minute executive demonstration

The opening and close are included in these ten minutes.

| Time | Screen / action | Talk track |
| --- | --- | --- |
| 0:00–1:00 | Introduction and one discovery question | “Let me focus on the area your team follows up most.” |
| 1:00–3:00 | Dashboard: one attendance item and term-filtered fee health | “This shows where management needs to act. Let's follow one item.” |
| 3:00–6:00 | The selected workflow: fees, attendance or admissions | Show one fictional record, the pending action and the resulting evidence. |
| 6:00–8:00 | Family view or Android | Show the same student's attendance, homework or existing receipt. |
| 8:00–9:00 | Report Studio or privacy overview | Choose the screen that addresses their main question. |
| 9:00–10:00 | Recap and next step | “Would a pilot with one class and one office workflow help your team evaluate this?” |

For fees, show a prepared partial payment and outstanding balance. For attendance, show an unmarked register or low-attendance record. For admissions, show an enquiry, its follow-up and a prepared quote. Skip unrelated modules.

## 5. The 35-minute school-team walkthrough

These stages total 35 minutes. Answer brief questions within each stage; move longer discussions to the closing section or a follow-up.

| Stage | Minutes | Outcome |
| --- | ---: | --- |
| Opening and discovery | 2 | Identify the school's priority |
| Management dashboard | 4 | Find one actionable issue |
| Admissions and academic structure | 5 | Connect enquiry, planning and enrollment |
| Attendance and teaching | 5 | Follow daily work for one student |
| Fees and payment evidence | 6 | Explain balances, verification and receipts |
| Reports and follow-up | 3 | Turn a question into a scoped report |
| Communication and support | 3 | Preview a message and track a query |
| Privacy and access | 2 | Show school policy and role boundaries |
| Family and mobile | 3 | Show the same record from another role |
| Close and pilot agreement | 2 | Agree on owner, scope and next date |
| **Total** | **35** | |

### Stage 1 — Opening and discovery: 2 minutes

Use the introduction above. Establish the priority, who uses the current process and what evidence management needs. Keep their answer as the reference for the rest of the meeting.

### Stage 2 — Management dashboard: 4 minutes

**Route:** `/{schoolSlug}/dashboard`

1. Confirm the school and academic year. Show student strength and the attendance summary.
2. Open the term filter in student fee health. Explain that student-status counts and collection amounts answer different questions; point to their labels and denominators.
3. Show an unmarked register, attendance watchlist item or outstanding-fee drill-down that has been verified before the visit.
4. Briefly show cash flow or daily trends if relevant. State the period before comparing numbers.

> “The value here is knowing which register, balance or follow-up needs attention, then opening the record behind it.”

Avoid presenting every dashboard card. Explain empty or unavailable data honestly.

### Stage 3 — Admissions and academic structure: 5 minutes

**Routes:** `/{schoolSlug}/admissions/dashboard`, `/{schoolSlug}/admissions/pipeline`, `/{schoolSlug}/admissions/intake`, `/{schoolSlug}/admissions/planning`, `/{schoolSlug}/admissions/fees`, `/{schoolSlug}/admissions/governance`

1. Open one fictional enquiry and show its stage and next follow-up.
2. Show seat planning for the selected academic year and class.
3. Open a prepared Year 1 quote. Identify tuition, the one-time admission fee and named optional fees separately.
4. Explain that planning quotes are estimates, separate from ERP billing. Show the actual student's fee plan later in the finance stage.
5. Open the prepared enrolled student and confirm academic year, class and section.

> “The office can follow the application and explain the proposed cost clearly. The enrolled student's actual billing is managed through the fee workflow.”

Mention Guided Setup and Bulk Operations as rollout tools. Review import templates and validation with the office team in a separate working session; do not promise automatic compatibility with every spreadsheet.

### Stage 4 — Attendance and teaching: 5 minutes

**Routes:** `/{schoolSlug}/attendance`, `/{schoolSlug}/attendance/history`, `/{schoolSlug}/attendance/reports/low`, `/{schoolSlug}/homework`, `/{schoolSlug}/exams`, `/{schoolSlug}/lms`

1. Select the correct date, class and section; show present, absent and unmarked states.
2. Open the same student's attendance history or calendar. Distinguish missing entries from absences.
3. Show a homework item and a prepared exam result for that student.
4. If LMS is a priority, replace part of the homework/results segment with one configured lesson or quiz.

> “The teacher's daily work and the family's view connect to the same student and academic year.”

Use read-only history by default. Demonstrate saving attendance, homework or marks only in an isolated test environment with external delivery disabled. Do not mark a real register, unlock attendance or publish a notice during the meeting.

### Stage 5 — Fees and payment evidence: 6 minutes

**Routes:** `/{schoolSlug}/fees/dashboard`, `/{schoolSlug}/fees/collection`, `/{schoolSlug}/fees/outstanding`, `/{schoolSlug}/fees/receipts`, `/{schoolSlug}/fees/upi-verification`, `/{schoolSlug}/fees/cashfree`, `/{schoolSlug}/fees/easebuzz`

1. Open the selected student's actual fee plan and installments. State the academic year, term, due amount, paid amount and remaining balance.
2. Show a prepared partial payment and receipt; connect it to the remaining outstanding amount.
3. Open the term-filtered outstanding list and explain how the Accountant chooses the next follow-up.
4. Explain the available collection paths using only the gateways enabled for this demo.

| Payment path | What to explain | Evidence |
| --- | --- | --- |
| Counter collection | An authorized staff member records the payment | Posted payment and receipt |
| Direct UPI | A submitted reference requires verification; submission alone is not confirmed payment | Verification queue and prepared verified record |
| Cashfree / Easebuzz | Checkout initiation is separate from verified success and receipt posting | Sandbox transaction or prepared reconciled example |
| Virtual account | Availability depends on the school's provider setup | Show only if configured and verified |

> “A payment attempt and a paid receipt are different states. We check the posted record before calling a fee paid.”

Do not display a real UPI QR or ask anyone to scan and pay. Avoid universal zero-fee claims: charges depend on provider, bank and contract terms. Do not promise automatic reconciliation for manually verified payments.

### Stage 6 — Reports and follow-up: 3 minutes

**Route:** `/{schoolSlug}/reports`

1. Choose attendance support, outstanding fees, admissions follow-up or management summary based on their opening priority.
2. Set the academic year, period, class/section and applicable syllabus/branch filters. Generate the report.
3. Show sorting, column selection and one preview. Explain the selected period and what the totals measure.
4. Preview Excel/CSV export or Print / Save PDF using fictional records. Mention saved formats and scheduled exports if enabled.

> “The report states its scope, so your team can check which students, dates and balances it includes.”

Plain-language report requests prepare visible filters for review. They do not run arbitrary SQL. Scheduled exports appear in export history; do not describe them as automatic parent emails. See [Report Studio](docs/report-studio.md) for row limits, scheduling and retention.

### Stage 7 — Communication and support: 3 minutes

**Routes:** `/{schoolSlug}/communications`, `/{schoolSlug}/queries`

1. Preview an English, Telugu or Hindi template with fictional values.
2. Show provider readiness and message status labels. Distinguish accepted, delivered and failed states.
3. Open a prepared support query and show the responsible staff member, status and reply history.
4. Show a prepared Principal briefing only if it is available and contains appropriate demo data.

> “School communication needs the right audience, a clear message and a status the office can follow.”

Preview by default. A live send belongs in a separately verified test environment with a presenter-controlled recipient and confirmed audience; never send broadcasts to school families during a demonstration.

**Current integration boundary:** Resend is the implemented Communication Centre email transport. Amazon SES and Google SMTP Relay have readiness checks but require transport implementation. Gmail OAuth, Calendar and Drive need further implementation/configuration; SMS is a placeholder. Official sender identities do not establish working mailbox integrations. Verify rollout status using the [Communication Centre guide](docs/COMMUNICATION_CENTRE.md).

### Stage 8 — Privacy and access: 2 minutes

**Routes:** `/{schoolSlug}/privacy-security`, `/{schoolSlug}/compliance`

1. Show configured sign-in methods, role/module permissions and audit history.
2. Explain the available privacy policies: `STANDARD`, `SCHOOL_ENCRYPTED` and `NO_COLLECTION`.
3. If relevant, show the configured contact-vault status and communication-channel impact. Keep policy changes and recovery operations out of the live demonstration.
4. Describe compliance screens as readiness and evidence tools. Do not imply statutory approval or automatic government submission.

> “The school chooses its access and privacy policy. We review those settings, device custody and recovery responsibilities before rollout.”

Describe encryption by the protected fields and enabled workflow. Do not claim that every school record is encrypted end to end or that software alone guarantees legal compliance.

### Stage 9 — Family and mobile: 3 minutes

**Routes:** `/{schoolSlug}/my`, `/{schoolSlug}/my/{studentId}/attendance`, `/{schoolSlug}/my/{studentId}/homework`, `/{schoolSlug}/my/{studentId}/fees`, `/{schoolSlug}/my/{studentId}/results`

1. Use the prepared family session to open the same student. Show attendance, homework and the existing receipt or result.
2. Demonstrate child/account switching only with accounts already linked in the demo.
3. Show the native Android workspace if ready. The unified release uses `com.schooldb.support` and includes Support.
4. Explain that the web app can be installed as a PWA on supported browsers. Notification delivery depends on permission and configured providers.

Android caches selected read-only dashboards and supports selected teacher offline queues. Sign-in, account switching and other online operations still need connectivity; do not promise complete offline use. See the [Android guide](android/README.md).

### Stage 10 — Close and pilot agreement: 2 minutes

Return to the school's original priority:

> “You mentioned that [priority] takes the most follow-up. We have shown how your team could review the record, act on it and check the result. I suggest a pilot with one class and one office workflow, then a review with your team.”

Agree on the pilot scope, school contact, decision-maker and next meeting date. Record unanswered requirements separately from agreed functionality.

## 6. Questions and honest answers

| School question | Suggested response |
| --- | --- |
| “We already use Excel or another ERP.” | “Let's compare one task your staff repeat often. A pilot should show whether SchoolDB improves that workflow enough to justify a change.” |
| “How quickly can we start?” | “After reviewing your academic structure, data quality, opening balances and integrations, we can agree on an import and training schedule.” |
| “What does it cost?” | “We will quote the agreed modules, school size, rollout support and any provider charges separately. The demo does not commit you to a package.” |
| “Do parents pay transaction charges?” | “That depends on the payment method and provider agreement. We will confirm the applicable charges before enabling collection.” |
| “Can you import our existing records?” | “We can review your files against the supported templates, validate a sample and reconcile counts and balances before a full import.” |
| “Can messages be in Telugu or Hindi?” | “The template builder supports English, Telugu and Hindi. Delivery depends on the configured channel, approved templates where required, consent and school privacy policy.” |
| “Is all our data encrypted?” | “Protection depends on the record and selected privacy mode. We can review exactly which fields use the school-controlled vault, who can access them and how recovery works.” |
| “Does this complete UDISE+ or APAAR compliance?” | “The tools support readiness, missing-data review and exports. Your school still validates the information and follows the applicable submission process.” |
| “Will it work without internet?” | “Some Android views are cached and selected teacher actions can queue. We will test your required workflows against the actual connectivity conditions.” |
| “Can we start with fewer modules?” | “Yes. We can agree on an initial scope and configure access for those modules, then evaluate expansion.” |
| “Can management access multiple campuses?” | “Authorized memberships can access the relevant school workspaces. We should verify your campus structure and reporting requirements in a tailored demo.” |
| “Can you add a feature we need?” | “Let's record the workflow, who uses it and the evidence you need. We will confirm feasibility, scope and timing before committing.” |

## 7. Scope the pilot before requesting school data

Agree on the minimum information and an approved transfer method. Begin with templates or anonymized samples; collect operational personal data only after the school approves the rollout scope and access arrangements.

- [ ] School name, campuses, syllabus/board and approximate student/staff count.
- [ ] Priority workflow, pilot class/section, staff champion and decision-maker.
- [ ] Academic year dates, class/section structure and required subjects.
- [ ] Supported student/staff import templates and a sample validation plan.
- [ ] Fee heads, terms, due dates, concessions and opening-balance reconciliation owner.
- [ ] Payment methods and provider onboarding responsibilities, if in scope.
- [ ] Sign-in methods, authorized administrators, privacy mode and recovery responsibilities.
- [ ] Communication languages, consent requirements and permitted test recipients.
- [ ] Training date, target review date and support contact.

Define a small acceptance check together: the selected class has validated records; staff can complete the chosen workflow; the resulting attendance entry, balance, receipt or report is correct; and authorized families can see the appropriate information. Record baseline observations without promising unmeasured time savings or collection improvements.

## 8. If something fails during the meeting

| Problem | Presenter action |
| --- | --- |
| Internet or login failure | Switch to approved screenshots/video and continue the same student story. Arrange a live follow-up. |
| Missing module or permission | Use a prepared supported workflow and record the access issue for review. |
| Empty or stale data | Check the selected year/period once. If unresolved, use the prepared example and investigate after the meeting. |
| Payment status unclear | Show the existing receipt and explain verification. Do not retry a real charge or mark an unverified payment successful. |
| Email/push does not arrive | Use the preview and status history. Do not repeatedly resend or promise delivery. |
| A feature request exceeds the current product | Record the requirement and confirm feasibility later. |

Keep the meeting moving. Do not expose logs, secrets or production consoles while troubleshooting.

## 9. After the meeting

Record these notes while the discussion is fresh:

| Item | Capture |
| --- | --- |
| School and attendees | Name, role, approved contact method, campus/student scope |
| Main priority | Their current process and the specific task they want improved |
| Demonstrated release | Release/commit, demo tenant, workflows shown and limitations discussed |
| Open requirements | Required reports, migration needs, integrations and unanswered questions |
| Pilot proposal | Modules, class/section, staff owner, acceptance checks and proposed dates |
| Commercial discussion | Quotation scope, provider charges to verify and decision process |
| Next action | Named owner, deliverable and agreed date |

Suggested follow-up text, to use after confirming the recipient and channel:

> “Thank you for your time today. We discussed [priority] and demonstrated [workflow]. The proposed next step is [pilot / sample import review / quotation] with [owner] by [date]. We will also confirm [open item] before making a commitment.”

Prepare any requested overview, video, quotation or pilot plan with the agreed scope. Send it only through an authorized channel. Update this playbook when the verified product workflow changes.

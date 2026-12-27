# SchoolDB — Premium End-to-End School Demonstration Playbook

> **Audience**: School Chairman, Correspondent, Principal, Vice Principal, Accountant, and Front Office Lead  
> **Formats**: **10-Minute Executive Express** *(busy Chairman/Principal)* or **35-Minute Complete Walkthrough** *(full team)*  
> **Golden rule**: Show outcomes first, clicks second — never tour empty screens or send test messages to real parents/students.

---

## Demo Journey Overview

```mermaid
flowchart LR
    A["1. Opening & Hook (2 min)"] --> B["2. Command Center (5 min)"]
    B --> C["3. Admissions Pipeline (4 min)"]
    C --> D["4. Daily Academics & Attendance (6 min)"]
    D --> E["5. Fees, UPI & Recovery (6 min)"]
    E --> F["6. Communication & Support (5 min)"]
    F --> G["7. Compliance & Privacy Trust (4 min)"]
    G --> H["8. Android + Family View (3 min)"]
    H --> I["9. Close & Onboarding (3 min)"]
```

---

## Part A — Tonight & 15 Minutes Before Entering the School

### Technical pre-flight checklist
- [ ] **Laptop + phone charged ≥ 90%** + charger + **mobile hotspot** ready *(never rely solely on school Wi-Fi)*.
- [ ] **Live environment ready**: deploy latest code to production *(if showing today's updates)* and run `npm run db:migrate:deploy` on Neon.
- [ ] **Direct UPI verified**: open **Settings → Direct UPI** (`/{schoolSlug}/settings`) and confirm `schooldb@axl` *(or the demo school's UPI)*.
- [ ] **Resend verified**: confirm `notify.schooldb.co.in` is green (**Verified**) in Resend and env vars are set in Vercel.
- [ ] **Browser hygiene**: close personal tabs, hide bookmarks bar, zoom at **100%**, open **only 2 clean tabs**:
  1. Web Admin (`/{schoolSlug}/dashboard`)
  2. Resend / Gmail *(only if demonstrating a `Test message (only me)` live email)*
- [ ] **Android app (`com.schooldb.support`)** signed in and freshly opened on your phone with notifications enabled.
- [ ] **Do NOT** send test WhatsApp, email, or push messages to real parents/students. Use only **Test message (only me)** in **Communication Centre**.

---

## Part B — The Opening Hook (2 Minutes)

Don't start with *"This is a school ERP with login and modules."*  
Start with the Principal's actual morning:

> *"Good morning. Most schools run admissions on paper, attendance in registers, fees in Excel, announcements on scattered WhatsApp groups, and compliance in frantic last-minute spreadsheets. Every morning, management has to ask 5 different people for 5 different numbers.*  
> *Today I'll show you how **SchoolDB** brings your entire campus — web, mobile, parents, teachers, finance, compliance, and privacy — into **one calm command center**, starting from how a school runs every single morning."*

Ask **1 quick discovery question** before clicking:
> *"Before I start — which is your biggest headache right now: fee follow-ups, daily attendance tracking, admissions conversion, or parent communication?"*

*(Lead extra energy into whichever one they name!)*

---

## Part C — Full 35-Minute Live Walkthrough (From First Click to Close)

### Stage 1 — Workspace Branding & Multi-School Control (2 min)
- **Where**: Sidebar top-left branding + **Schools** *(Super Admin only — skip if pitching a single-school Principal, or show briefly to a multi-branch Trust/Group)*.
- **Show**:
  - Dedicated school URL (`/{schoolSlug}`), school logo, **Online** status badge, `⌘K` instant command search (**Search navigation** / **Search or jump to**).
  - **Schools → Settings → Modules & routes**: explain **modular packages** — *"You only turn on the modules your school actually needs today, and expand later without switching software."*
- **Line**: *"Every school gets its own isolated workspace — data from one campus never touches another."*

---

### Stage 2 — School Command Center (Dashboard) (5 min)
- **Where**: **Dashboard** (`/{schoolSlug}/dashboard`)
- **Click sequence & talk track**:
  1. **Header**: Academic year pill, last updated timestamp, quick action buttons (**Attendance**, **Fees**, **Care**, **Refresh**), and **Customize layout** *(show drag/hide/resize — personal to each leader)*.
  2. **Fee Health Semi-Gauge** *(star moment!)*:
     - Explain: *"This isn't a confusing count of random installments — every student is counted **once** by their real fee status."*
     - Click the **Term dropdown**: switch **All terms → Term 1 → Term 2**. Watch the **Paid / Partial / Pending / Waived student counts**, center **`% collected`**, and term `₹ paid / ₹ payable` bar update live.
     - Hover an arc → show live highlight → click **Pending** to drill straight into **Outstanding Fees** pre-filtered to that term *(then press Back)*.
  3. **Cash Flow Pulse**: Show **Last month vs This month vs Expenses vs Today**, target line, net cash flow, and **Expenses vs budget** bar.
  4. **Enrollment & Attendance Ring**: Active student strength, teachers, classes, **Admissions this month**, and today's attendance radial ring vs goal.
  5. **Daily Trends**: Toggle **7D / 30D** and switch between **Attendance** and **Fee Receipts** tabs. Hover/tap dots.
  6. **Attendance Watchlist**: Show **Top 3 classes**, **Lowest 3 classes**, and **Unmarked registers** clickable chips — *"By 9:30 AM, the Principal knows exactly which classrooms haven't marked attendance yet."*
  7. **House strength**: Show the spectrum distribution bar, balance badge (**Balanced** / spread), monogram crest tiles (**Ruby / Sapphire / Emerald / Topaz**), and unassigned student alert.

---

### Stage 3 — From Zero to Live: Academic Setup & Admissions (5 min)
- **Where**: **Academic Setup → Guided Setup** (`setup`) & **Admissions**
- **Show**:
  1. **Academic Years**, **Syllabi & Branches**, **Classes**, **Sections**, **Subjects**, **Class Subjects**, **Teacher Allocations**, **Class Teachers**.
  2. Mention **Administration → Bulk Operations** (`bulk-operations`) — *"You don't type 500 students by hand. Upload your existing Excel sheets for students, teachers, classes, fees, timetable, library, and transport."*
  3. **Admissions → Overview** (`admissions/dashboard`) → **Smart Pipeline** (`admissions/pipeline`) → **Enquiries** (`admissions/intake`) → **Fee Structure** (`admissions/fees`) → **Seat Capacity** (`admissions/planning`) → **Approval Inbox** (`admissions/governance`).
- **Line**: *"From first enquiry to confirmed roll number and fee plan — zero re-typing."*

---

### Stage 4 — Daily Campus Operations: Attendance, People & Learning (6 min)
- **Where**: **Attendance**, **People**, **Learning**, **Timetable**
- **Show**:
  1. **Attendance → Mark Attendance** (`attendance`) → **Low Attendance** (`attendance/reports/low`) → **Attendance Ranking** (`attendance/ranking`).
  2. **People**: **Students** (`students`) → open 1 student profile (show unified record, attendance, fees, **Contact Vault** tab, **Care**) → **Student ID Cards** (`id-cards`) → **Certificate Register** (`certificates`) → **Birthdays** (`birthdays`) → **Alumni** (`alumni`).
  3. **Learning**: **Homework** (`homework`) → **Courses & LMS** (`lms`) → **Exams & Results** (`exams`) → **Results Analytics** (`exams/subject-performance`) → **Student Follow-Ups** (`student-follow-ups`).
  4. **Timetable**: **Build Timetable** (`timetable`) → **Daily / Class / Teacher View**.
- **Line**: *"Teachers spend less time on paperwork and more time teaching — and weak performance triggers follow-ups before finals, not after."*

---

### Stage 5 — Fees, Payments, Direct UPI & Recovery (6 min)
- **Where**: **Fees**
- **Show**:
  1. **Fee Overview** (`fees/dashboard`): Collection cards, Fee Summary, Payment Modes split, **Overdue Aging** (`1–30 / 31–60 / 61–90 / 90+` days), and the new **Student Fee Status** card with **Term dropdown**.
  2. **Collect Fees** (`fees/collection`) → instant receipt generation.
  3. **Payment options** *(huge differentiator in India!)*:
     - **Direct UPI (`schooldb@axl`)** — **₹0 extra gateway fee** + **UPI Verification** queue (`fees/upi-verification`).
     - **Cashfree Payments** (`fees/cashfree`) & **Easebuzz Payments** (`fees/easebuzz`) for online parent checkout with verified reconciliation.
  4. **Outstanding Fees** (`fees/outstanding`): Show student-level overdue list, term filter, reminders, and **Expenses** (`expenses`) tracking right beside collections.
- **Line**: *"Whether a parent pays cash at the counter, ₹0-fee Direct UPI, or online via Cashfree/Easebuzz, every rupee posts cleanly to the ledger with a receipt."*

---

### Stage 6 — School Operations & Support Desk (3 min)
- **Where**: **School Operations** & **Support & Parent Queries**
- **Show** *(pick the 3–4 relevant to their school size)*:
  - **Staff Attendance & Payroll** (`staff-operations`)
  - **Visitors & Gate Passes** (`visitors`) + **Student Pickup** (`student-pickup`)
  - **Student Health** (`student-health`) + **Leave Requests** (`leave-requests`)
  - **Library** (`library`) + **Transport** (`transport`) + **Inventory & Assets** (`inventory`) + **Maintenance Tickets** (`maintenance`)
  - **Support & Parent Queries** (`queries`): show SLA tracking, parent QR intake, status workflow, and **My Inbox** (`notification-inbox`).

---

### Stage 7 — Communication Centre & Automation (4 min)
- **Where**: **Communication → Communication Centre** (`/{schoolSlug}/communications`)
- **Show** *(single clean horizontal tab bar!)*:
  1. **Overview**: Live provider readiness (**Meta WhatsApp**, **Firebase Push FCM**, **Resend Email**), message counters (*strictly separating **Accepted** vs **Confirmed Delivered*** — zero fake open-rate claims).
  2. **Templates**: Select **English / Telugu / Hindi** — toggle **Desktop / Mobile** live preview and insert dynamic placeholders (`{{studentName}}`, `{{feeAmount}}`, `{{dueDate}}`).
  3. **Automation Rules**: Show the 6-domain event catalog (Admissions, Attendance, Fees, Academics, Administration, Security) + open **Automation & Alerts** (`automations`). Highlight: *"Payment success messages only fire after verified gateway confirmation."*
  4. **Analytics**: Click **Load live briefing** to show the real database-derived **Principal Daily Briefing** *(zero PII leaked in email)*.
  5. **Settings**: Show the 12 official `@schooldb.co.in` sender identities and `notify.schooldb.co.in` SPF/DKIM/DMARC security records.
  6. *(Optional)* Open **Compose Message** → **Test message (only me)** → send one live email to your own inbox and show it landing cleanly in Gmail!

---

### Stage 8 — Statutory Compliance & Privacy Trust (4 min)
- **Where**: **Reports & Insights → Compliance & Identity** (`compliance`) & **Privacy & Security** (`privacy-security`)
- **Show**:
  1. **Compliance & Identity**: UDISE+, APAAR, PEN readiness tracker, low-attendance parent communication evidence, and **Export CSV**.
  2. **Reports & Insights**: **Report Exports** (`reports`) & **School Analytics** (`management-analytics`).
  3. **Privacy & Security** *(6 clean tabs!)*:
     - **Overview**: School privacy posture, `X of 4` readiness bar, and **Communication Channel Impact strip** (*privacy automatically overrides automation rules!*).
     - **Access & Sign-in**: Google Sign-In, Email OTP, Mobile OTP, Parent self-registration + fallback gap checker.
     - **Privacy & Migration**: `Standard` vs **`School-encrypted` (zero-knowledge Contact Vault)** vs `No collection`.
     - **Retention & Audit**: Searchable audit log + **Export CSV** for management/DPDP compliance.
- **Line**: *"Your school owns its data — and even inside our platform, privacy controls and audit trails are built in from day one."*

---

### Stage 9 — Native Android App (`com.schooldb.support`) & Family Experience (3 min)
- **Where**: Your Android phone *(mirror to laptop if helpful)*
- **Show**:
  1. **Admin Home** — quick school health & pending items.
  2. **Fees Tab** — show the matching **Student Fee Health Semi-Gauge + Term dropdown**! Switch terms → tap **Pending** → show the pre-filtered **Outstanding Fees** list with the dismissible `Term:` chip.
  3. Explain role-specific workspaces inside the **same single app**: Admin, Teacher, Parent, and Student (push notifications via FCM, homework, attendance, fee receipts, notices, support).

---

## Part D — 10-Minute Express Demo (For a Busy Chairman / Principal)

If they say *"I only have 10 minutes"*, show **only these 5 screens**:
1. **Dashboard** *(2 min)* — Fee Health Semi-Gauge + Term dropdown, Attendance Watchlist, House strength.
2. **Fees & Direct UPI** *(2 min)* — Overdue aging + ₹0-fee Direct UPI (`schooldb@axl`) + instant receipts.
3. **Communication Centre** *(2 min)* — Telugu/Hindi/English template preview + live Principal Daily Briefing + WhatsApp/Push/Email readiness.
4. **Compliance & Privacy** *(2 min)* — UDISE+/APAAR readiness + 6-tab Privacy & Security center.
5. **Android App** *(2 min)* — Live Term-filtered Fee Health on mobile + tap Pending → Outstanding list.

---

## Part E — Common Questions & Confident Answers

| School question | Confident, honest answer |
| --- | --- |
| *"How long does setup take?"* | *"With your Excel sheets (students, classes, teachers, fee structure), we can configure your structure and import core data in days via **Bulk Operations**."* |
| *"Do parents have to pay gateway fees?"* | *"No — you can enable **Direct UPI** for ₹0 extra fee with staff verification, and optionally keep **Cashfree / Easebuzz** for instant online checkout."* |
| *"Can we send messages in Telugu / Hindi?"* | *"Yes — the Communication Centre template builder supports **English, Telugu, and Hindi** with live desktop and mobile previews."* |
| *"Is our student data safe?"* | *"Yes — strict school isolation, role-based access, audit logs, and a **Privacy & Security** center with optional **School-encrypted Contact Vault** controls."* |
| *"Do we need to use every module from day one?"* | *"No — **Modules & routes** lets you start with just the modules you want (e.g., Admissions + Attendance + Fees) and enable the rest whenever you're ready."* |
| *"What about UDISE+ and APAAR?"* | *"Built in — **Compliance & Identity** tracks student identity gaps, APAAR readiness, attendance evidence, and exports UDISE+-ready CSVs."* |
| *"What if our teachers aren't tech-savvy?"* | *"Marking attendance, homework, and notices takes seconds from the web or Android app, and every user has a built-in **User Guide**."* |
| *"Can multiple campuses be managed together?"* | *"Yes — each campus has its own isolated workspace, and Trust/Group leaders can switch workspaces cleanly from one login."* |

---

## Part F — Closing & Day-1 Onboarding Checklist

Close with one concrete next step — not *"Let us know"*:
> *"Let's run a **focused pilot with your office team** on your real structure and one set of classes. If you share these items, we'll configure your workspace right away:"*

- [ ] Official school name, address, phone, email, and logo (PNG/WebP)
- [ ] UDISE+ code & active Academic Year start/end dates
- [ ] Syllabi, branches, classes, sections, and subjects
- [ ] Student & teacher Excel sheets *(template provided from Bulk Operations)*
- [ ] Fee heads, term names (`Term 1 / Term 2 / Term 3`), amounts, and due dates
- [ ] Preferred payment mode: Direct UPI ID, Cashfree, and/or Easebuzz
- [ ] Key admin contact emails & designations (*confirm who is the designated **Principal** for Privacy & Security*)
- [ ] Preferred privacy mode (**Standard** vs **School-encrypted** plan) & communication languages (**EN / TE / HI**)
- [ ] Target go-live date & staff training slot (45 min)

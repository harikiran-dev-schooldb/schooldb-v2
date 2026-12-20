import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  BellRing,
  BookOpenCheck,
  Building2,
  Bus,
  CalendarCheck2,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Headphones,
  IndianRupee,
  Layers3,
  Library,
  LockKeyhole,
  MessageSquareText,
  MonitorSmartphone,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  UserRoundCheck,
  Users,
} from "lucide-react";

import { publicBusiness } from "@/lib/public-business";
import { MarketingMobileMenu, DemoEnquiry } from "./MarketingActions";

export const metadata: Metadata = {
  title: { absolute: "SchoolDB — School ERP, Admissions & Support for Indian Schools" },
  alternates: { canonical: "https://www.schooldb.co.in/" },
  description:
    "Manage admissions, parent queries, attendance, fees, exams and school records with SchoolDB. Choose the modules your school needs. Request a personalised demonstration.",
  openGraph: {
    title: "SchoolDB — One platform, configured for your school",
    url: "https://www.schooldb.co.in/",
    siteName: "SchoolDB",
    images: [{ url: "https://www.schooldb.co.in/schooldb-brand-logo-horizontal.png", alt: "SchoolDB" }],
    description:
      "A clear, connected workspace for school leaders, administrators, teachers, families and students.",
    type: "website",
  },
};

const capabilities = [
  [
    UserRoundCheck,
    "Admissions & students",
    "Move from application to a structured student record and active enrolment.",
  ],
  [
    Layers3,
    "Academic structure",
    "Organise academic years, branches, classes, sections, subjects and teacher allocations.",
  ],
  [
    CalendarCheck2,
    "Attendance",
    "Run daily attendance, corrections, history, rankings and student-level reports.",
  ],
  [
    GraduationCap,
    "Examinations",
    "Plan exams and schedules, record marks and publish result and report-card views.",
  ],
  [
    IndianRupee,
    "Fees & receipts",
    "Manage fee plans, instalments, collections, outstanding balances and receipts in INR.",
  ],
  [
    BookOpenCheck,
    "Homework & learning",
    "Keep homework, subjects and teacher-led academic work connected.",
  ],
  [
    MessageSquareText,
    "Queries & communication",
    "Handle staff tickets, parent queries, notices and notifications in context.",
  ],
  [
    FileText,
    "Reports & documents",
    "Generate operational reports, receipts, certificates, ID cards and exports.",
  ],
  [
    Library,
    "Library",
    "Track books, copies, categories and lending activity alongside student records.",
  ],
  [
    Bus,
    "Transport",
    "Maintain routes, stops, vehicles and student transport assignments.",
  ],
  [
    UploadCloud,
    "Bulk operations",
    "Use guided CSV workflows for larger setup and day-to-day data operations.",
  ],
  [
    BarChart3,
    "Operational insight",
    "See attendance, collections, action items and activity from a focused dashboard.",
  ],
] as const;

const audiences = [
  [
    Building2,
    "Leadership",
    "See what needs attention",
    "A command-center view of attendance, collections, school activity and pending work.",
  ],
  [
    ClipboardCheck,
    "Administration",
    "Keep records connected",
    "Admissions, students, fees, documents and daily operations share one school structure.",
  ],
  [
    GraduationCap,
    "Teachers",
    "Move quickly through the day",
    "Access assigned classes, attendance, homework, notices and results in a focused workspace.",
  ],
  [
    Users,
    "Families & students",
    "Stay informed",
    "Use secure self-service views for attendance, fees, results, homework, notices and requests.",
  ],
] as const;

const onboardingSteps = [
  [
    "01",
    "Understand your school",
    "We begin with your academic structure, current records and the workflows your team already follows.",
  ],
  [
    "02",
    "Configure your workspace",
    "Set up the school, academic year, classes, sections, users, permissions and required modules.",
  ],
  [
    "03",
    "Bring in your data",
    "Use guided forms and bulk import tools to establish students, staff and operational records.",
  ],
  [
    "04",
    "Launch with support",
    "Walk your team through daily tasks and continue with a clear support path after go-live.",
  ],
] as const;

const assurances = [
  [
    ShieldCheck,
    "Role-based access",
    "Workspaces and actions are shaped around each user’s school and role.",
  ],
  [
    LockKeyhole,
    "Private school records",
    "Sensitive files and records are served through authenticated permission checks.",
  ],
  [
    BellRing,
    "Actionable communication",
    "Notifications, notices and support workflows keep important work visible.",
  ],
  [
    Headphones,
    "Incident support path",
    "Schools receive a direct route for reporting privacy, access and security concerns.",
  ],
] as const;

const trustProof = [
  "Every protected request is evaluated against a signed-in identity, active school membership and role.",
  "Sensitive files use authenticated delivery instead of being presented as public links.",
  "Important operational actions can retain actor, school, role and affected-record context.",
  "Security claims remain specific: SchoolDB does not promise that any internet service is breach-proof.",
] as const;

const studentMobileScreens = [
  {
    src: "/product-screenshots/student-overview.png",
    alt: "SchoolDB Android student dashboard showing profile, attendance, homework, fee balance and notifications",
    eyebrow: "A clear daily view",
    title: "Student overview",
    text: "Profile, attendance, homework, fee balance and school updates in one calm home screen.",
  },
  {
    src: "/product-screenshots/student-attendance.png",
    alt: "SchoolDB Android attendance screen with KPI cards and interactive monthly calendar",
    eyebrow: "Easy to understand",
    title: "Attendance calendar",
    text: "Year-to-date attendance summary alongside a day-by-day monthly calendar and session status.",
  },
  {
    src: "/product-screenshots/student-results.png",
    alt: "SchoolDB Android results screen with average score, best exam and grouped exam results",
    eyebrow: "Progress & report cards",
    title: "Results & PDF reports",
    text: "Track exam averages, subject-wise marks and download branded report cards directly on mobile.",
  },
  {
    src: "/product-screenshots/student-homework.png",
    alt: "SchoolDB Android homework screen showing assignments, subjects and due dates",
    eyebrow: "Work stays visible",
    title: "Homework & deadlines",
    text: "Assignments, full instructions and due dates stay organised in a focused student workspace.",
  },
] as const;

const adminMobileScreens = [
  {
    src: "/product-screenshots/admin-command-center.png",
    alt: "SchoolDB Android admin command centre showing active students, attendance, collections and quick actions",
    label: "Command centre",
  },
  {
    src: "/product-screenshots/admin-payments.png",
    alt: "SchoolDB Android admin payment history with receipt lookup and fee collection records",
    label: "Payment history",
  },
] as const;

const faqs = [
  [
    "Can SchoolDB fit our existing academic structure?",
    "Yes. A demonstration starts with your school’s academic year, classes, sections, subjects and operating process so the proposed setup is grounded in how your school works.",
  ],
  [
    "Do teachers, parents and students use the same screen?",
    "No. SchoolDB uses role-aware workspaces. Administrators, teachers, families and students see the areas and actions relevant to their access.",
  ],
  [
    "Can we move existing records into SchoolDB?",
    "SchoolDB includes guided bulk operations for common school data. The onboarding scope identifies what can be imported and what preparation is required.",
  ],
  [
    "How is pricing decided?",
    "Pricing is provided in a written INR quotation based on student count, selected modules, onboarding needs and subscription term. Scope, taxes and payment schedule are shown before payment.",
  ],
  [
    "How does SchoolDB protect school data?",
    "SchoolDB combines authenticated accounts, active school membership, role and permission checks, school-scoped records, private file delivery and operational audit records.",
  ],
  [
    "Can families and school teams use SchoolDB on Android?",
    "Yes. The unified SchoolDB Android app adapts to each signed-in role—giving students and families attendance, homework, fees and results, while giving administrators and support teams command-centre and ticket workflows.",
  ],
] as const;

const demoMailto = `mailto:${publicBusiness.email}?subject=SchoolDB%20demo%20request`;
const quoteMailto = `mailto:${publicBusiness.email}?subject=SchoolDB%20subscription%20quotation`;
const whatsappDemo = `https://wa.me/${publicBusiness.phoneHref.replace(/\D/g, "")}?text=${encodeURIComponent("Hello SchoolDB, I would like a personalised demo for my school. Please share the available modules and onboarding details.")}`;

const solutions = [
  { icon: UserRoundCheck, name: "Admissions", description: "From first enquiry to enrolment.", detail: "Manage enquiries, application stages, age eligibility, document review, interviews and parent follow-ups.", modules: ["Enquiry pipeline", "Age eligibility", "Application tracking", "Fee quotations"] },
  { icon: Headphones, name: "School Support", description: "Every concern has a clear next step.", detail: "Give your team a shared desk for staff requests and parent queries, with assignment, priority, conversation history and escalation.", modules: ["Ticket inbox", "Parent query QR", "Staff workload", "Response tracking"] },
  { icon: Layers3, name: "Complete School ERP", description: "Connect your everyday operations.", detail: "Bring academic structure, students, attendance, examinations, homework, fee records and reporting into a school-specific workspace.", modules: ["Academic setup", "Student records", "Fees & receipts", "Attendance & exams"] },
] as const;

export default function MarketingPage() {
  return (
    <main className="min-h-screen bg-[#f5f7fa] text-slate-950">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-white focus:p-3 focus:text-indigo-700">Skip to content</a>
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <Brand />
          <nav className="hidden items-center gap-6 text-sm font-semibold text-slate-500 xl:flex">
            <a href="#solutions" className="transition hover:text-indigo-600">Solutions</a>
            <a href="#platform" className="transition hover:text-indigo-600">Platform</a>
            <a href="#roles" className="transition hover:text-indigo-600">
              For your team
            </a>
            <a href="#mobile" className="transition hover:text-indigo-600">
              Mobile app
            </a>
            <a href="#onboarding" className="transition hover:text-indigo-600">
              Onboarding
            </a>
            <Link href="/security" className="transition hover:text-indigo-600">
              Security
            </Link>
            <a href="#pricing" className="transition hover:text-indigo-600">
              Pricing
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <MarketingMobileMenu whatsappDemo={whatsappDemo} />
            <Link
              href="/login"
              className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-indigo-600"
            >
              Login
            </Link>
            <a
              href="#demo"
              className="hidden items-center gap-2 rounded-xl bg-[#4338ca] px-4 py-2.5 text-sm font-bold text-white shadow-[0_8px_20px_rgba(79,70,229,0.18)] transition hover:bg-indigo-700 sm:inline-flex"
            >
              Book a demo <ArrowRight className="size-4" />
            </a>
          </div>
        </div>
      </header>

      <section id="main-content" className="relative scroll-mt-24 overflow-hidden border-b border-slate-200/70 bg-white">
        <div className="relative mx-auto grid max-w-[1440px] items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[0.95fr_1.05fr] lg:gap-12 lg:px-8 lg:py-20">
          <div>
            <div className="inline-flex items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50/80 px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-700">
              <Sparkles className="size-3.5" /> Built for Indian schools
            </div>
            <h1 className="mt-6 max-w-2xl text-4xl font-bold leading-[1.08] tracking-tight sm:text-6xl lg:text-[64px]">
              Your school,
              <span className="block text-[#4338ca]">
                made simpler.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
              Start with admissions, parent support or a complete ERP. SchoolDB brings your school’s people, records and daily work together — with the modules you actually need.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a
                href="#demo"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#4338ca] px-6 py-3.5 text-sm font-bold text-white shadow-[0_12px_30px_rgba(79,70,229,0.22)] transition hover:bg-indigo-700"
              >
                Request a school demo <ArrowRight className="size-4" />
              </a>
              <a
                href="#solutions"
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-bold text-slate-700 shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50/40 hover:text-indigo-700"
              >
                Find your solution
              </a>
              <Link href="/marketing/demo" className="inline-flex items-center justify-center rounded-xl border border-indigo-200 bg-white px-5 py-3.5 text-sm font-bold text-indigo-700 hover:bg-indigo-50">Try interactive demo <ArrowRight className="ml-2 size-4" /></Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-5 gap-y-3 text-sm font-semibold text-slate-500">
              {[
                "Web and unified Android app",
                "Role-aware workspaces",
                "Flexible module selection",
              ].map((item) => (
                <span key={item} className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-emerald-500" />
                  {item}
                </span>
              ))}
            </div>
          </div>
          <ProductPreview />
        </div>
      </section>

      <section className="px-4 py-7 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-[1440px] overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)] md:grid-cols-3">
          {[
            ["One system", "From admission to everyday operations"],
            ["Every role", "Leadership, staff, teachers and families"],
            ["Your identity", "School-specific branding and workspace"],
          ].map(([title, text], index) => (
            <div
              key={title}
              className={`px-6 py-5 ${index ? "border-t border-slate-200/70 md:border-l md:border-t-0" : ""}`}
            >
              <p className="text-sm font-black tracking-tight text-indigo-600">
                {title}
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="solutions" className="scroll-mt-24 bg-white px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-[1440px]">
          <SectionHeading icon={<Layers3 className="size-4" />} eyebrow="Solutions that fit your school" title="Start with what you need. Expand as you grow." text="Select the operational modules that match your school’s priorities. Admissions and Support can be configured together or alongside the full ERP." />
          <div className="mt-8 grid gap-5 lg:grid-cols-3">
            {solutions.map(({ icon: Icon, name, description, detail, modules }) => (
              <article key={name} className="flex flex-col rounded-2xl border border-slate-200 bg-[#f8f9fd] p-6">
                <div className="flex size-12 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700"><Icon className="size-6" /></div>
                <h3 className="mt-5 text-xl font-bold tracking-tight">{name}</h3>
                <p className="mt-2 font-semibold text-slate-800">{description}</p>
                <p className="mt-2 text-sm leading-6 text-slate-600">{detail}</p>
                <ul className="my-5 space-y-2 border-t border-slate-200 pt-5">
                  {modules.map(module => <li key={module} className="flex items-center gap-2 text-sm text-slate-700"><Check className="size-4 shrink-0 text-indigo-600" />{module}</li>)}
                </ul>
                <a href={`mailto:${publicBusiness.email}?subject=${encodeURIComponent("SchoolDB demo — " + name)}`} className="mt-auto inline-flex items-center justify-between rounded-xl border border-indigo-200 bg-white px-4 py-3 text-sm font-bold text-indigo-700 hover:bg-indigo-50">Discuss {name}<ArrowRight className="size-4" /></a>
              </article>
            ))}
          </div>
          <p className="mt-5 text-sm text-slate-600">Module availability and onboarding scope are confirmed in your personalised demo and written quotation.</p>
        </div>
      </section>

      <section
        id="platform"
        className="scroll-mt-24 px-4 py-20 sm:px-6 lg:px-8 lg:py-24"
      >
        <div className="mx-auto max-w-[1440px]">
          <SectionHeading
            icon={<Layers3 className="size-4" />}
            eyebrow="Connected school operations"
            title="One school structure. Every essential workflow."
            text="SchoolDB keeps people, academic context and operational records connected, so your team does not have to rebuild the same information across separate tools."
          />
          <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {capabilities.map(([Icon, title, text]) => (
              <article
                key={title}
                className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-[0_16px_38px_rgba(79,70,229,0.09)]"
              >
                <div className="flex size-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100 transition group-hover:bg-indigo-600 group-hover:text-white group-hover:ring-indigo-600">
                  <Icon className="size-5" />
                </div>
                <h3 className="mt-5 text-base font-bold text-slate-900">
                  {title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-500">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        id="roles"
        className="scroll-mt-24 border-y border-slate-200/70 bg-white px-4 py-20 sm:px-6 lg:px-8 lg:py-24"
      >
        <div className="mx-auto max-w-[1440px]">
          <SectionHeading
            icon={<Users className="size-4" />}
            eyebrow="One school, focused experiences"
            title="The right workspace for each person."
            text="People work from the same school data while seeing the information and actions appropriate to their role."
          />
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {audiences.map(([Icon, label, title, text], index) => (
              <article
                key={label}
                className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-50/60 p-6"
              >
                <span className="absolute right-4 top-4 text-5xl font-black tracking-[-0.08em] text-indigo-100/80">
                  0{index + 1}
                </span>
                <div className="relative flex size-10 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200/80">
                  <Icon className="size-5" />
                </div>
                <p className="relative mt-6 text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-600">
                  {label}
                </p>
                <h3 className="relative mt-2 text-lg font-bold tracking-tight">
                  {title}
                </h3>
                <p className="relative mt-2 text-sm leading-6 text-slate-500">
                  {text}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        id="mobile"
        className="scroll-mt-24 overflow-hidden px-4 py-20 sm:px-6 lg:px-8 lg:py-24"
      >
        <div className="mx-auto max-w-[1440px]">
          <div className="grid gap-8 lg:grid-cols-[.9fr_1.1fr] lg:items-end">
            <SectionHeading
              icon={<MonitorSmartphone className="size-4" />}
              eyebrow="A real look at SchoolDB Mobile"
              title="The school day in every family’s reach."
              text="SchoolDB gives students, families and school teams one unified Android app—delivering a calm, role-aware experience for daily school work."
            />
            <div className="overflow-hidden rounded-2xl border border-indigo-100 bg-white p-5 shadow-[0_18px_50px_rgba(79,70,229,0.08)] sm:p-6">
              <div className="flex items-center gap-3">
                <Image
                  src="/schooldb-app-logo.png"
                  alt="SchoolDB app"
                  width={52}
                  height={52}
                  className="size-13 rounded-2xl object-cover shadow-[0_10px_24px_rgba(30,64,175,0.22)]"
                />
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-600">
                    Unified SchoolDB Android app · ERP + Support
                  </p>
                  <p className="mt-1 font-bold text-slate-900">
                    Built for students, families, teachers and leadership
                  </p>
                </div>
              </div>
              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                {[
                  "Live student dashboard & KPIs",
                  "Attendance calendar & history",
                  "Results, marks & PDF report cards",
                  "Homework, fees, notices & support",
                ].map((item) => (
                  <div
                    key={item}
                    className="flex items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-3 text-xs font-semibold text-slate-700"
                  >
                    <Check className="size-4 shrink-0 text-indigo-600" />
                    {item}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-12 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:grid lg:grid-cols-4 lg:overflow-visible lg:pb-0">
            {studentMobileScreens.map((screen) => (
              <article
                key={screen.title}
                className="min-w-[78vw] snap-center overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-white p-3 shadow-[0_18px_55px_rgba(15,23,42,0.09)] sm:min-w-[340px] lg:min-w-0"
              >
                <div className="overflow-hidden rounded-[1.35rem] bg-gradient-to-b from-indigo-50/80 to-slate-50 p-2">
                  <Image
                    src={screen.src}
                    alt={screen.alt}
                    width={1187}
                    height={2513}
                    sizes="(max-width: 640px) 82vw, (max-width: 1024px) 340px, 24vw"
                    className="mx-auto h-auto max-h-[520px] w-full object-contain"
                  />
                </div>
                <div className="px-3 pb-4 pt-5 sm:px-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-600">
                    {screen.eyebrow}
                  </p>
                  <h3 className="mt-2 text-lg font-bold tracking-tight text-slate-950">
                    {screen.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    {screen.text}
                  </p>
                </div>
              </article>
            ))}
          </div>
          <p className="mt-2 text-center text-xs text-slate-400 lg:hidden">
            Swipe to explore the SchoolDB mobile experience
          </p>

          <article className="mt-10 grid gap-8 rounded-[1.75rem] border border-slate-200/80 bg-white p-6 shadow-[0_16px_48px_rgba(15,23,42,0.06)] sm:p-8 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
            <div>
              <div className="mb-4 flex items-center gap-3">
                <div className="flex size-12 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                  <Building2 className="size-6" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                    Included in the same Android app
                  </p>
                  <h3 className="text-2xl font-bold tracking-tight text-slate-950">
                    Admin Command Centre & Support
                  </h3>
                </div>
              </div>
              <p className="max-w-xl text-sm leading-6 text-slate-600 sm:text-base">
                School leaders, administrators and support staff sign into the same SchoolDB Android app to monitor daily attendance, review fee collections and payment history, manage student records and respond to parent queries on the move.
              </p>
              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                {[
                  "Live school command centre",
                  "Fee collection & payment history",
                  "Role-based admin & teacher tools",
                  "Built-in support & ticket inbox",
                ].map((item) => (
                  <div
                    key={item}
                    className="flex items-center gap-2 text-sm font-medium text-slate-700"
                  >
                    <Check className="size-4 shrink-0 text-indigo-600" />
                    {item}
                  </div>
                ))}
              </div>
              <div className="mt-6">
                <Link
                  href="/contact"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#4338ca] px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-700"
                >
                  Ask about app access <ArrowRight className="size-4" />
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {adminMobileScreens.map((screen) => (
                <div
                  key={screen.label}
                  className="overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-b from-indigo-50/70 to-slate-50 p-2.5"
                >
                  <Image
                    src={screen.src}
                    alt={screen.alt}
                    width={1187}
                    height={2513}
                    sizes="(max-width: 1024px) 44vw, 24vw"
                    className="mx-auto h-auto max-h-[460px] w-full object-contain"
                  />
                  <p className="mt-2.5 text-center text-xs font-bold text-slate-700">
                    {screen.label}
                  </p>
                </div>
              ))}
            </div>
          </article>
        </div>
      </section>

      <section
        id="onboarding"
        className="scroll-mt-24 border-y border-slate-200/70 bg-white px-4 py-20 sm:px-6 lg:px-8 lg:py-24"
      >
        <div className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-[.78fr_1.22fr] lg:items-center">
          <SectionHeading
            icon={<Activity className="size-4" />}
            eyebrow="A practical path to launch"
            title="Start with your school, not a generic template."
            text="A useful rollout begins by understanding your people, structure and existing process, then configuring SchoolDB around the agreed scope."
          />
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/55 p-5 shadow-[0_10px_35px_rgba(15,23,42,0.05)] sm:p-6">
            {onboardingSteps.map(([number, title, text], index) => (
              <div
                key={number}
                className="relative flex gap-4 py-3 first:pt-0 last:pb-0"
              >
                {index < onboardingSteps.length - 1 && (
                  <div className="absolute bottom-[-8px] left-[18px] top-[47px] w-px bg-indigo-100" />
                )}
                <div className="relative z-10 flex size-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-[10px] font-black text-white shadow-sm">
                  {number}
                </div>
                <div className="flex-1 rounded-xl border border-slate-200/70 bg-white px-4 py-3 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-900">{title}</h3>
                  <p className="mt-1 text-sm leading-5 text-slate-500">
                    {text}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        id="trust"
        className="scroll-mt-24 px-4 py-16 sm:px-6 lg:px-8 lg:py-20"
      >
        <div className="relative mx-auto max-w-[1440px] overflow-hidden rounded-[1.8rem] border border-indigo-100 bg-white px-6 py-10 shadow-[0_18px_55px_rgba(79,70,229,0.09)] sm:px-10 lg:px-14 lg:py-14">
          <div className="pointer-events-none absolute -right-24 -top-28 size-72 rounded-full bg-indigo-200/35 blur-3xl" />
          <div className="grid gap-10 lg:grid-cols-[.78fr_1.22fr] lg:items-center">
            <div className="relative">
              <div className="flex size-11 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm ring-1 ring-indigo-100">
                <ShieldCheck className="size-5" />
              </div>
              <p className="mt-6 text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-600">
                Confidence by design
              </p>
              <h2 className="mt-3 text-3xl font-bold tracking-[-0.035em] text-slate-950 sm:text-4xl">
                A school workspace with clear boundaries.
              </h2>
              <p className="mt-4 text-sm leading-6 text-slate-600 sm:text-base">
                SchoolDB combines authenticated identities, school-specific
                membership, role-aware access and operational visibility. Trust
                is explained through concrete controls rather than absolute
                security promises.
              </p>
              <Link
                href="/security"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#4338ca] px-5 py-3 text-sm font-bold text-white shadow-[0_10px_24px_rgba(79,70,229,0.20)] transition hover:bg-indigo-700"
              >
                Visit the Trust Center <ArrowRight className="size-4" />
              </Link>
            </div>
            <div className="relative grid gap-3 sm:grid-cols-2">
              {assurances.map(([Icon, title, text]) => (
                <article
                  key={title}
                  className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-[0_8px_24px_rgba(15,23,42,0.045)]"
                >
                  <div className="flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
                    <Icon className="size-4" />
                  </div>
                  <h3 className="mt-4 text-sm font-bold text-slate-900">
                    {title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    {text}
                  </p>
                </article>
              ))}
            </div>
          </div>
          <div className="relative mt-8 grid gap-3 border-t border-indigo-100 pt-8 md:grid-cols-2">
            {trustProof.map((item) => (
              <div
                key={item}
                className="flex gap-3 rounded-xl border border-white/90 bg-white/75 p-4 text-xs leading-5 text-slate-600 shadow-sm"
              >
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                {item}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        id="pricing"
        className="scroll-mt-24 border-y border-slate-200/70 bg-white px-4 py-20 sm:px-6 lg:px-8 lg:py-24"
      >
        <div className="mx-auto grid max-w-[1440px] gap-8 lg:grid-cols-[.9fr_1.1fr] lg:items-center">
          <SectionHeading
            icon={<ReceiptText className="size-4" />}
            eyebrow="Clear subscription scope"
            title="A written INR quotation for your school."
            text="Choose the operational areas and onboarding support your school needs. The exact scope is documented before subscription payment."
          />
          <div className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-white to-indigo-50/60 p-6 shadow-[0_12px_38px_rgba(79,70,229,0.08)] sm:p-8">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-600">
              Custom annual subscription
            </p>
            <h3 className="mt-3 text-2xl font-bold tracking-tight text-slate-950">
              Pay for the scope your school agrees to.
            </h3>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              Your quotation considers student count, selected modules,
              onboarding needs and subscription term. It clearly lists included
              services, taxes and the payment schedule.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <a
                href={quoteMailto}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#4338ca] px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-700"
              >
                Request a quotation <ArrowRight className="size-4" />
              </a>
              <Link
                href="/contact"
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:border-indigo-200 hover:text-indigo-700"
              >
                Contact SchoolDB
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-[1440px]">
          <SectionHeading
            icon={<MessageSquareText className="size-4" />}
            eyebrow="Questions schools ask"
            title="Know what the next step looks like."
            text="A personalised demonstration is the best place to confirm fit, scope and rollout expectations for your school."
          />
          <div className="mt-10 grid gap-3 md:grid-cols-2 md:items-start">
            {faqs.map(([question, answer]) => (
              <details
                key={question}
                className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_28px_rgba(15,23,42,0.035)] open:border-indigo-200"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-slate-900 marker:content-none">
                  {question}
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-lg font-medium text-indigo-600 group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-4 border-t border-slate-100 pt-4 text-sm leading-6 text-slate-600">
                  {answer}
                </p>
              </details>
            ))}
          </div>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/faq"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#4338ca] px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-700"
            >
              View all FAQs <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/security"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:border-indigo-200 hover:text-indigo-700"
            >
              Data security & trust
            </Link>
          </div>
        </div>
      </section>

      <section id="demo" className="scroll-mt-24 px-4 pb-16 sm:px-6 lg:px-8 lg:pb-20">
        <div className="relative mx-auto max-w-[1440px] overflow-hidden rounded-[1.8rem] border border-indigo-100 bg-white px-7 py-12 shadow-[0_18px_55px_rgba(79,70,229,0.10)] sm:px-10 lg:px-14 lg:py-14">
          <div className="pointer-events-none absolute -bottom-28 -right-20 size-72 rounded-full bg-violet-200/35 blur-3xl" />
          <div className="relative grid gap-8 lg:grid-cols-[.9fr_1.1fr] lg:items-center">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.19em] text-indigo-600">
                See SchoolDB with your workflow
              </p>
              <h2 className="mt-3 max-w-3xl text-3xl font-bold tracking-[-0.035em] text-slate-950 sm:text-4xl">
                Give your team one clearer way to run the school day.
              </h2>
              <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
                Tell us how your school works today. We will show the relevant
                SchoolDB workflows and discuss a practical path to launch.
              </p>
              <div className="mt-6 flex flex-wrap gap-3 text-sm font-semibold"><a href={demoMailto} className="text-indigo-700 hover:underline">Email us</a><span className="text-slate-400">·</span><a href={`tel:${publicBusiness.phoneHref}`} className="text-indigo-700 hover:underline">Call {publicBusiness.phone}</a></div>
            </div>
            <DemoEnquiry email={publicBusiness.email} phone={publicBusiness.phoneHref} />
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}

function Brand() {
  return (
    <Link
      href="/"
      className="flex shrink-0 items-center gap-2 sm:gap-3"
      aria-label="SchoolDB home"
    >
      <Image
        src="/schooldb-app-logo.png"
        alt=""
        width={42}
        height={42}
        priority
        className="size-9 rounded-xl object-cover sm:size-10 shadow-[0_8px_22px_rgba(30,64,175,0.20)]"
      />
      <span>
        <span className="block text-[17px] font-black tracking-tight">
          SchoolDB
        </span>
        <span className="hidden text-[9px] font-bold uppercase tracking-[0.2em] text-indigo-600 sm:block">
          School Operations
        </span>
      </span>
    </Link>
  );
}

function SectionHeading({
  icon,
  eyebrow,
  title,
  text,
}: {
  icon: React.ReactNode;
  eyebrow: string;
  title: string;
  text: string;
}) {
  return (
    <div className="max-w-2xl">
      <div className="mb-3 flex items-center gap-2">
        <div className="flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
          {icon}
        </div>
        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-600">
          {eyebrow}
        </span>
      </div>
      <h2 className="text-3xl font-bold tracking-[-0.035em] text-slate-950 sm:text-4xl">
        {title}
      </h2>
      <p className="mt-4 text-base leading-7 text-slate-500">{text}</p>
    </div>
  );
}

function ProductPreview() {
  const metrics = [
    [Users, "Students", "1,248", "Active records"],
    [CalendarCheck2, "Attendance", "94.6%", "Today"],
    [IndianRupee, "Collections", "₹18.4L", "This month"],
  ] as const;

  return (
    <div className="relative mx-auto w-full">
      <div className="relative overflow-hidden rounded-[1.65rem] border border-slate-200/90 bg-[#f8f9fd] shadow-[0_30px_90px_rgba(15,23,42,0.15)]">
        <div className="flex items-center justify-between border-b border-slate-200/70 bg-white px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
              <Activity className="size-4" />
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.17em] text-indigo-600">
                School operations
              </p>
              <p className="mt-0.5 text-sm font-bold">School Command Center</p>
            </div>
          </div>
          <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-[10px] font-bold text-indigo-700">
            Illustrative data
          </span>
        </div>
        <div className="p-4 sm:p-5">
          <div className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-white via-indigo-50/60 to-violet-50/60 p-4 shadow-[0_12px_32px_rgba(79,70,229,0.07)] sm:p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.17em] text-indigo-600">
                  Today at your school
                </p>
                <h2 className="mt-1.5 text-lg font-bold tracking-tight sm:text-xl">
                  Example school dashboard
                </h2>
                <p className="mt-1 text-[11px] text-slate-500">
                  Attendance, students, staff and collections in one place.
                </p>
              </div>
              <Sparkles className="size-5 shrink-0 text-violet-500" />
            </div>
            <div className="mt-5 grid gap-2 sm:grid-cols-3">
              {metrics.map(([Icon, label, value, detail]) => (
                <div
                  key={label}
                  className="flex items-center gap-3 rounded-xl border border-indigo-100 bg-white/90 p-3 shadow-sm"
                >
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Icon className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[8px] font-bold uppercase tracking-[0.12em] text-slate-400">
                      {label}
                    </p>
                    <p className="mt-0.5 truncate text-sm font-black text-slate-900">
                      {value}
                    </p>
                    <p className="truncate text-[8px] text-slate-400">
                      {detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-[1.25fr_.75fr]">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-indigo-600">
                    Attendance today
                  </p>
                  <p className="mt-1 text-sm font-bold">Daily position</p>
                </div>
                <CalendarCheck2 className="size-4 text-indigo-500" />
              </div>
              <div className="mt-5 flex h-24 items-end gap-1.5">
                {[42, 58, 50, 72, 66, 82, 76, 91, 80, 95, 86, 93].map(
                  (height, index) => (
                    <div
                      key={index}
                      className="flex-1 rounded-t bg-gradient-to-t from-indigo-600 to-violet-500"
                      style={{ height: `${height}%` }}
                    />
                  ),
                )}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-amber-600">
                Needs attention
              </p>
              <div className="mt-3 space-y-2">
                {["Attendance review", "Fee follow-up", "Parent query"].map(
                  (item, index) => (
                    <div
                      key={item}
                      className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-2"
                    >
                      <span
                        className={`size-2 rounded-full ${index === 0 ? "bg-amber-400" : "bg-indigo-400"}`}
                      />
                      <span className="text-[10px] font-semibold text-slate-600">
                        {item}
                      </span>
                    </div>
                  ),
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-[1440px] gap-8 lg:grid-cols-[1.2fr_1fr_1fr]">
        <div>
          <Brand />
          <p className="mt-4 max-w-md text-xs leading-5 text-slate-500">
            A connected school operations platform provided by{" "}
            {publicBusiness.legalName}.
          </p>
          <p className="mt-2 text-xs text-slate-400">
            Udyam: {publicBusiness.udyamNumber}
          </p>
        </div>
        <nav
          aria-label="Company and policy links"
          className="grid grid-cols-2 gap-x-6 gap-y-3 text-xs font-semibold text-slate-600"
        >
          {[
            ["About", "/about"],
            ["FAQ", "/faq"],
            ["Data security", "/security"],
            ["Contact", "/contact"],
            ["Privacy", "/privacy-policy"],
            ["Terms", "/terms"],
            ["Refunds", "/refund-policy"],
            ["Account deletion", "/account-deletion"],
          ].map(([label, href]) => (
            <Link
              key={href}
              href={href}
              className="transition hover:text-indigo-600"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="text-xs leading-5 text-slate-500">
          <p className="font-bold text-slate-700">Talk to SchoolDB</p>
          <a
            href={`mailto:${publicBusiness.email}`}
            className="mt-2 block hover:text-indigo-600"
          >
            {publicBusiness.email}
          </a>
          <a
            href={`tel:${publicBusiness.phoneHref}`}
            className="mt-1 block hover:text-indigo-600"
          >
            {publicBusiness.phone}
          </a>
          <Link
            href="/login"
            className="mt-4 inline-flex items-center gap-1 font-bold text-indigo-600"
          >
            School login <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </div>
    </footer>
  );
}

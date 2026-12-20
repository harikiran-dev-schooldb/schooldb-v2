"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  Building2,
  Bus,
  CalendarCheck2,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  GraduationCap,
  IndianRupee,
  Layers3,
  Library,
  MessageSquareText,
  Palette,
  RotateCcw,
  Sparkles,
  UploadCloud,
  UserRoundCheck,
  Users,
} from "lucide-react";

import { MarketingMobileMenu } from "@/app/marketing/MarketingActions";
import { AnimatedBarChart } from "./BrandMotion";
import { LivePhoneScreen, type LiveScreenId } from "./LivePhoneScreens";

/* --------------------------------------------------------------------------
 * 1. SCROLL-SPY HEADER + READING PROGRESS LINE
 * -------------------------------------------------------------------------- */

const navItems = [
  { id: "solutions", label: "Solutions", href: "#solutions" },
  { id: "platform", label: "Platform", href: "#platform" },
  { id: "roles", label: "For your team", href: "#roles" },
  { id: "mobile", label: "Mobile app", href: "#mobile" },
  { id: "onboarding", label: "Onboarding", href: "#onboarding" },
  { id: "pricing", label: "Pricing", href: "#pricing" },
] as const;

export function ScrollSpyHeader({ whatsappDemo }: { whatsappDemo: string }) {
  const [scrolled, setScrolled] = useState(false);
  const [progress, setProgress] = useState(0);
  const [activeId, setActiveId] = useState<string>("solutions");

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 16);
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      setProgress(docHeight > 0 ? Math.min(1, Math.max(0, y / docHeight)) : 0);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const sectionEls = navItems
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-25% 0px -55% 0px", threshold: [0.1, 0.25, 0.5] },
    );

    sectionEls.forEach((el) => observer.observe(el));

    return () => {
      window.removeEventListener("scroll", onScroll);
      observer.disconnect();
    };
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 border-b transition-all duration-300 ${
        scrolled
          ? "border-slate-200/80 bg-white/90 shadow-[0_10px_30px_rgba(15,23,42,0.06)] backdrop-blur-xl"
          : "border-slate-200 bg-white"
      }`}
    >
      <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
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
            className="size-9 rounded-xl object-cover shadow-[0_8px_22px_rgba(30,64,175,0.20)] sm:size-10"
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

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 text-sm font-semibold text-slate-500 xl:flex"
        >
          {navItems.map((item) => {
            const isActive = activeId === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                className={`rounded-xl px-3.5 py-2 transition-all duration-200 ${
                  isActive
                    ? "bg-indigo-50 text-indigo-700 shadow-xs"
                    : "hover:bg-slate-50 hover:text-indigo-600"
                }`}
              >
                {item.label}
              </a>
            );
          })}
          <Link
            href="/security"
            className="rounded-xl px-3.5 py-2 transition-all duration-200 hover:bg-slate-50 hover:text-indigo-600"
          >
            Security
          </Link>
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
            className="group hidden items-center gap-2 rounded-xl bg-[#4338ca] px-4 py-2.5 text-sm font-bold text-white shadow-[0_8px_20px_rgba(79,70,229,0.18)] transition hover:bg-indigo-700 sm:inline-flex"
          >
            Book a demo{" "}
            <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </a>
        </div>
      </div>

      <div className="h-[2.5px] w-full bg-transparent">
        <div
          style={{ transform: `scaleX(${progress})` }}
          className="h-full origin-left bg-gradient-to-r from-indigo-600 via-violet-500 to-blue-500 transition-transform duration-150 ease-out"
        />
      </div>
    </header>
  );
}

/* --------------------------------------------------------------------------
 * 2. INTERACTIVE ROLE-SWITCHING HERO PREVIEW
 * -------------------------------------------------------------------------- */

type HeroRoleKey = "leadership" | "teacher" | "family";

const heroRoles: Record<
  HeroRoleKey,
  {
    tabLabel: string;
    eyebrow: string;
    title: string;
    panelEyebrow: string;
    panelHeading: string;
    panelSub: string;
    metrics: readonly {
      label: string;
      value: string;
      detail: string;
      icon: "users" | "calendar" | "rupee" | "book" | "grad";
    }[];
    chartEyebrow: string;
    chartTitle: string;
    heights: readonly number[];
    attentionLabel: string;
    attentionItems: readonly { text: string; tone: "amber" | "indigo" | "emerald" }[];
  }
> = {
  leadership: {
    tabLabel: "Leadership",
    eyebrow: "School operations",
    title: "School Command Center",
    panelEyebrow: "Today at your school",
    panelHeading: "Example school dashboard",
    panelSub: "Attendance, students, staff and collections in one place.",
    metrics: [
      { label: "Students", value: "1,248", detail: "Active records", icon: "users" },
      { label: "Attendance", value: "94.6%", detail: "Today", icon: "calendar" },
      { label: "Collections", value: "₹18.4L", detail: "This month", icon: "rupee" },
    ],
    chartEyebrow: "Attendance today",
    chartTitle: "Daily position",
    heights: [42, 58, 50, 72, 66, 82, 76, 91, 80, 95, 86, 93],
    attentionLabel: "Needs attention",
    attentionItems: [
      { text: "Attendance review", tone: "amber" },
      { text: "Fee follow-up", tone: "indigo" },
      { text: "Parent query", tone: "indigo" },
    ],
  },
  teacher: {
    tabLabel: "Teacher",
    eyebrow: "Classroom workspace",
    title: "Teacher Daily Desk",
    panelEyebrow: "Assigned classes · 2026-27",
    panelHeading: "Class X-B & IX-A overview",
    panelSub: "Mark attendance, post homework and enter exam marks quickly.",
    metrics: [
      { label: "Classes", value: "4", detail: "Assigned today", icon: "book" },
      { label: "Marked", value: "96.2%", detail: "Section X-B", icon: "calendar" },
      { label: "Homework", value: "12", detail: "Active posts", icon: "grad" },
    ],
    chartEyebrow: "Weekly class attendance",
    chartTitle: "Section X-B trend",
    heights: [78, 84, 88, 81, 92, 95, 89, 94, 91, 96, 93, 97],
    attentionLabel: "Today's tasks",
    attentionItems: [
      { text: "FA-3 marks entry", tone: "amber" },
      { text: "Maths revision post", tone: "indigo" },
      { text: "2 leave requests", tone: "emerald" },
    ],
  },
  family: {
    tabLabel: "Family",
    eyebrow: "Student & parent portal",
    title: "Sanjana Kumar · X-B",
    panelEyebrow: "Unified Android & Web",
    panelHeading: "Student progress at a glance",
    panelSub: "Attendance calendar, homework, exam results and fee receipts.",
    metrics: [
      { label: "Attendance", value: "89.9%", detail: "159 sessions", icon: "calendar" },
      { label: "Best exam", value: "67.2%", detail: "SA-1 score", icon: "grad" },
      { label: "Fee balance", value: "₹24,000", detail: "Next due", icon: "rupee" },
    ],
    chartEyebrow: "Exam progression",
    chartTitle: "Scored assessments",
    heights: [54, 58, 62, 60, 64, 67, 63, 66, 68, 70, 66, 72],
    attentionLabel: "Recent updates",
    attentionItems: [
      { text: "FA-3 PDF report ready", tone: "emerald" },
      { text: "Maths homework due", tone: "amber" },
      { text: "School holiday notice", tone: "indigo" },
    ],
  },
};

function MetricIcon({ kind }: { kind: "users" | "calendar" | "rupee" | "book" | "grad" }) {
  if (kind === "users") return <Users className="size-4" />;
  if (kind === "calendar") return <CalendarCheck2 className="size-4" />;
  if (kind === "rupee") return <IndianRupee className="size-4" />;
  if (kind === "book") return <BookOpenCheck className="size-4" />;
  return <GraduationCap className="size-4" />;
}

const schoolBrandThemes = [
  {
    id: "indigo",
    label: "Indigo",
    swatch: "#4338ca",
    badgeBg: "linear-gradient(135deg, #4338ca, #6d28d9)",
    panelBg: "linear-gradient(135deg, #ffffff, #eef2ff 55%, #f5f3ff)",
    border: "#e0e7ff",
    softBg: "#eef2ff",
    text: "#4338ca",
    ping: "#818cf8",
  },
  {
    id: "emerald",
    label: "Emerald",
    swatch: "#047857",
    badgeBg: "linear-gradient(135deg, #047857, #0d9488)",
    panelBg: "linear-gradient(135deg, #ffffff, #ecfdf5 55%, #f0fdfa)",
    border: "#d1fae5",
    softBg: "#ecfdf5",
    text: "#047857",
    ping: "#34d399",
  },
  {
    id: "royal",
    label: "Royal Blue",
    swatch: "#1d4ed8",
    badgeBg: "linear-gradient(135deg, #1d4ed8, #0284c7)",
    panelBg: "linear-gradient(135deg, #ffffff, #eff6ff 55%, #f0f9ff)",
    border: "#dbeafe",
    softBg: "#eff6ff",
    text: "#1d4ed8",
    ping: "#60a5fa",
  },
  {
    id: "crimson",
    label: "Crimson",
    swatch: "#be123c",
    badgeBg: "linear-gradient(135deg, #be123c, #e11d48)",
    panelBg: "linear-gradient(135deg, #ffffff, #fff1f2 55%, #fdf2f8)",
    border: "#ffe4e6",
    softBg: "#fff1f2",
    text: "#be123c",
    ping: "#fb7185",
  },
  {
    id: "amber",
    label: "Saffron",
    swatch: "#b45309",
    badgeBg: "linear-gradient(135deg, #b45309, #d97706)",
    panelBg: "linear-gradient(135deg, #ffffff, #fffbeb 55%, #fef3c7)",
    border: "#fde68a",
    softBg: "#fffbeb",
    text: "#b45309",
    ping: "#fbbf24",
  },
] as const;

function getSchoolInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "SD";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function InteractiveHeroPreview() {
  const [role, setRole] = useState<HeroRoleKey>("leadership");
  const [schoolName, setSchoolName] = useState("");
  const [themeId, setThemeId] = useState<(typeof schoolBrandThemes)[number]["id"]>("indigo");

  const current = heroRoles[role];
  const roleKeys: HeroRoleKey[] = ["leadership", "teacher", "family"];
  const activeIndex = roleKeys.indexOf(role);
  const theme = schoolBrandThemes.find((t) => t.id === themeId) ?? schoolBrandThemes[0];
  const trimmedSchool = schoolName.trim();
  const isCustomized = trimmedSchool.length > 0 || themeId !== "indigo";

  const headerTitle = trimmedSchool
    ? role === "leadership"
      ? trimmedSchool
      : `${trimmedSchool} · ${current.tabLabel}`
    : current.title;

  const panelHeading = trimmedSchool
    ? role === "leadership"
      ? `${trimmedSchool} dashboard`
      : current.panelHeading
    : current.panelHeading;

  return (
    <div className="relative mx-auto w-full">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
          Preview by role
        </span>
        <div
          role="tablist"
          aria-label="Preview SchoolDB by role"
          className="relative grid grid-cols-3 rounded-xl border border-slate-200/80 bg-slate-100/80 p-1"
        >
          <span
            aria-hidden="true"
            style={{ transform: `translateX(${activeIndex * 100}%)` }}
            className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-8px)/3)] rounded-lg bg-white shadow-sm transition-transform duration-300 ease-out"
          />
          {roleKeys.map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={role === key}
              onClick={() => setRole(key)}
              style={role === key ? { color: theme.text } : undefined}
              className={`relative z-10 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors duration-200 ${
                role === key ? "" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {heroRoles[key].tabLabel}
            </button>
          ))}
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[1.65rem] border border-slate-200/90 bg-[#f8f9fd] shadow-[0_30px_90px_rgba(15,23,42,0.14)] transition-shadow duration-300 hover:shadow-[0_36px_100px_rgba(79,70,229,0.16)]">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 bg-white px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <div
              style={{ background: theme.badgeBg }}
              className="flex size-9 shrink-0 items-center justify-center rounded-xl text-xs font-black tracking-tight text-white shadow-sm transition-all duration-300"
            >
              {trimmedSchool ? getSchoolInitials(trimmedSchool) : <Activity className="size-4" />}
            </div>
            <div className="min-w-0">
              <p
                style={{ color: theme.text }}
                className="truncate text-[9px] font-bold uppercase tracking-[0.17em] transition-colors duration-300"
              >
                {trimmedSchool ? "Your school workspace" : current.eyebrow}
              </p>
              <p className="mt-0.5 truncate text-sm font-bold text-slate-950">
                {headerTitle}
              </p>
            </div>
          </div>
          <span
            style={{ backgroundColor: theme.softBg, color: theme.text }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-[10px] font-bold transition-colors duration-300"
          >
            <span className="relative flex size-2">
              <span
                style={{ backgroundColor: theme.ping }}
                className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
              />
              <span
                style={{ backgroundColor: theme.text }}
                className="relative inline-flex size-2 rounded-full"
              />
            </span>
            {trimmedSchool ? "Live preview" : "Illustrative data"}
          </span>
        </div>

        <div key={role} className="schooldb-page-enter p-4 sm:p-5">
          <div
            style={{ background: theme.panelBg, borderColor: theme.border }}
            className="rounded-2xl border p-4 shadow-[0_12px_32px_rgba(79,70,229,0.07)] transition-all duration-300 sm:p-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p
                  style={{ color: theme.text }}
                  className="text-[9px] font-bold uppercase tracking-[0.17em] transition-colors duration-300"
                >
                  {current.panelEyebrow}
                </p>
                <h2 className="mt-1.5 truncate text-lg font-bold tracking-tight sm:text-xl">
                  {panelHeading}
                </h2>
                <p className="mt-1 text-[11px] text-slate-500">
                  {current.panelSub}
                </p>
              </div>
              <Sparkles
                style={{ color: theme.text }}
                className="size-5 shrink-0 opacity-80 transition-colors duration-300"
              />
            </div>
            <div className="mt-5 grid gap-2 sm:grid-cols-3">
              {current.metrics.map((metric) => (
                <div
                  key={metric.label}
                  style={{ borderColor: theme.border }}
                  className="flex items-center gap-3 rounded-xl border bg-white/95 p-3 shadow-sm transition duration-200 hover:-translate-y-0.5"
                >
                  <div
                    style={{ backgroundColor: theme.softBg, color: theme.text }}
                    className="flex size-9 shrink-0 items-center justify-center rounded-xl transition-colors duration-300"
                  >
                    <MetricIcon kind={metric.icon} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[8px] font-bold uppercase tracking-[0.12em] text-slate-400">
                      {metric.label}
                    </p>
                    <p className="mt-0.5 truncate text-sm font-black text-slate-900">
                      {metric.value}
                    </p>
                    <p className="truncate text-[8px] text-slate-400">
                      {metric.detail}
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
                  <p
                    style={{ color: theme.text }}
                    className="text-[9px] font-bold uppercase tracking-[0.14em] transition-colors duration-300"
                  >
                    {current.chartEyebrow}
                  </p>
                  <p className="mt-1 text-sm font-bold">{current.chartTitle}</p>
                </div>
                <CalendarCheck2
                  style={{ color: theme.text }}
                  className="size-4 transition-colors duration-300"
                />
              </div>
              <AnimatedBarChart key={role} heights={current.heights} />
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-amber-600">
                {current.attentionLabel}
              </p>
              <div className="mt-3 space-y-2">
                {current.attentionItems.map((item) => (
                  <div
                    key={item.text}
                    className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-2 transition hover:bg-slate-100/80"
                  >
                    <span
                      style={
                        item.tone === "indigo"
                          ? { backgroundColor: theme.text }
                          : undefined
                      }
                      className={`size-2 shrink-0 rounded-full ${
                        item.tone === "amber"
                          ? "bg-amber-400"
                          : item.tone === "emerald"
                            ? "bg-emerald-500"
                            : ""
                      }`}
                    />
                    <span className="truncate text-[10px] font-semibold text-slate-600">
                      {item.text}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Live School Brand Customizer Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 bg-white/95 px-4 py-3 sm:px-5">
          <div className="flex min-w-[190px] flex-1 items-center gap-2">
            <Palette className="size-4 shrink-0 text-slate-400" />
            <input
              type="text"
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value.slice(0, 40))}
              placeholder="Type your school name to preview..."
              aria-label="Type your school name to preview your branded workspace"
              className="w-full bg-transparent text-xs font-semibold text-slate-800 placeholder:font-normal placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5" role="group" aria-label="School brand colour">
              {schoolBrandThemes.map((t) => {
                const selected = t.id === themeId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThemeId(t.id)}
                    title={t.label}
                    aria-label={`Use ${t.label} brand colour`}
                    aria-pressed={selected}
                    style={{ backgroundColor: t.swatch }}
                    className={`size-5 rounded-full transition-transform duration-200 ${
                      selected
                        ? "scale-110 ring-2 ring-slate-900/25 ring-offset-2"
                        : "opacity-75 hover:scale-105 hover:opacity-100"
                    }`}
                  />
                );
              })}
            </div>
            {isCustomized && (
              <button
                type="button"
                onClick={() => {
                  setSchoolName("");
                  setThemeId("indigo");
                }}
                aria-label="Reset school preview"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-bold text-slate-500 transition hover:border-slate-300 hover:text-slate-800"
              >
                <RotateCcw className="size-3" />
                Reset
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------------
 * 3. FILTERABLE PLATFORM GRID WITH CURSOR SPOTLIGHT HOVER
 * -------------------------------------------------------------------------- */

type PlatformCategory = "all" | "academics" | "finance" | "operations";

const platformModules = [
  {
    icon: UserRoundCheck,
    title: "Admissions & students",
    text: "Move from application to a structured student record and active enrolment.",
    category: "operations",
    badge: "Enquiry to enrol",
  },
  {
    icon: Layers3,
    title: "Academic structure",
    text: "Organise academic years, branches, classes, sections, subjects and teacher allocations.",
    category: "academics",
    badge: null,
  },
  {
    icon: CalendarCheck2,
    title: "Attendance",
    text: "Run daily attendance, corrections, history, rankings and student-level reports.",
    category: "academics",
    badge: "Daily & monthly",
  },
  {
    icon: GraduationCap,
    title: "Examinations",
    text: "Plan exams and schedules, record marks and publish result and report-card views.",
    category: "academics",
    badge: "PDF report cards",
  },
  {
    icon: IndianRupee,
    title: "Fees & receipts",
    text: "Manage fee plans, instalments, collections, outstanding balances and receipts in INR.",
    category: "finance",
    badge: "INR receipts",
  },
  {
    icon: BookOpenCheck,
    title: "Homework & learning",
    text: "Keep homework, subjects and teacher-led academic work connected.",
    category: "academics",
    badge: null,
  },
  {
    icon: MessageSquareText,
    title: "Queries & communication",
    text: "Handle staff tickets, parent queries, notices and notifications in context.",
    category: "operations",
    badge: "Parent QR",
  },
  {
    icon: FileText,
    title: "Reports & documents",
    text: "Generate operational reports, receipts, certificates, ID cards and exports.",
    category: "finance",
    badge: "Print & PDF",
  },
  {
    icon: Library,
    title: "Library",
    text: "Track books, copies, categories and lending activity alongside student records.",
    category: "operations",
    badge: null,
  },
  {
    icon: Bus,
    title: "Transport",
    text: "Maintain routes, stops, vehicles and student transport assignments.",
    category: "operations",
    badge: null,
  },
  {
    icon: UploadCloud,
    title: "Bulk operations",
    text: "Use guided CSV workflows for larger setup and day-to-day data operations.",
    category: "finance",
    badge: "CSV import",
  },
  {
    icon: BarChart3,
    title: "Operational insight",
    text: "See attendance, collections, action items and activity from a focused dashboard.",
    category: "finance",
    badge: "Live KPIs",
  },
] as const;

const filterTabs: readonly { key: PlatformCategory; label: string }[] = [
  { key: "all", label: "All modules" },
  { key: "academics", label: "Academics" },
  { key: "finance", label: "Finance & reports" },
  { key: "operations", label: "Operations & support" },
];

function SpotlightCard({
  icon: Icon,
  title,
  text,
  badge,
}: {
  icon: typeof Layers3;
  title: string;
  text: string;
  badge: string | null;
}) {
  const [coords, setCoords] = useState({ x: 50, y: 50, active: false });

  const handleMove = (event: MouseEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setCoords({
      x: ((event.clientX - rect.left) / rect.width) * 100,
      y: ((event.clientY - rect.top) / rect.height) * 100,
      active: true,
    });
  };

  return (
    <article
      onMouseMove={handleMove}
      onMouseLeave={() => setCoords((prev) => ({ ...prev, active: false }))}
      className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] transition duration-200 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-[0_18px_42px_rgba(79,70,229,0.10)]"
    >
      <div
        aria-hidden="true"
        style={{
          opacity: coords.active ? 1 : 0,
          background: `radial-gradient(240px circle at ${coords.x}% ${coords.y}%, rgba(99, 102, 241, 0.12), transparent 70%)`,
        }}
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
      />
      <div className="relative flex items-start justify-between gap-2">
        <div className="flex size-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100 transition duration-200 group-hover:scale-105 group-hover:bg-indigo-600 group-hover:text-white group-hover:ring-indigo-600">
          <Icon className="size-5" />
        </div>
        {badge && (
          <span className="rounded-full border border-indigo-100 bg-indigo-50/70 px-2.5 py-1 text-[10px] font-bold text-indigo-700">
            {badge}
          </span>
        )}
      </div>
      <h3 className="relative mt-5 text-base font-bold text-slate-900">
        {title}
      </h3>
      <p className="relative mt-2 text-sm leading-6 text-slate-500">{text}</p>
    </article>
  );
}

export function FilterablePlatformGrid() {
  const [category, setCategory] = useState<PlatformCategory>("all");

  const visibleModules =
    category === "all"
      ? platformModules
      : platformModules.filter((m) => m.category === category);

  return (
    <div className="mt-8">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter platform modules">
        {filterTabs.map((tab) => {
          const active = category === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(tab.key)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition-all duration-200 sm:text-sm ${
                active
                  ? "bg-[#4338ca] text-white shadow-[0_8px_20px_rgba(79,70,229,0.22)]"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:text-indigo-700"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div
        key={category}
        className="schooldb-page-enter mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      >
        {visibleModules.map((mod) => (
          <SpotlightCard
            key={mod.title}
            icon={mod.icon}
            title={mod.title}
            text={mod.text}
            badge={mod.badge}
          />
        ))}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------------
 * 4. INTERACTIVE MOBILE SHOWCASE
 * -------------------------------------------------------------------------- */

export interface LiveShowcaseItem {
  readonly id: LiveScreenId;
  readonly eyebrow: string;
  readonly title: string;
  readonly text: string;
  readonly imageUrl?: string | null;
}

export function InteractiveMobileShowcase({
  studentScreens,
  adminScreens,
}: {
  studentScreens: readonly LiveShowcaseItem[];
  adminScreens: readonly LiveShowcaseItem[];
}) {
  const [mode, setMode] = useState<"student" | "admin">("student");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const screens = mode === "student" ? studentScreens : adminScreens;
  const activeScreen = screens[selectedIndex] ?? screens[0];

  const handleStageMove = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -py * 5, ry: px * 6 });
  };

  return (
    <div className="mt-10">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Mobile workspace view"
          className="relative inline-grid grid-cols-2 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-sm"
        >
          <span
            aria-hidden="true"
            style={{ transform: `translateX(${mode === "student" ? "0%" : "100%"})` }}
            className="pointer-events-none absolute inset-y-1.5 left-1.5 w-[calc((100%-12px)/2)] rounded-xl bg-[#4338ca] shadow-[0_8px_20px_rgba(79,70,229,0.22)] transition-transform duration-300 ease-out"
          />
          <button
            type="button"
            role="tab"
            aria-selected={mode === "student"}
            onClick={() => {
              setMode("student");
              setSelectedIndex(0);
            }}
            className={`relative z-10 rounded-xl px-5 py-2.5 text-xs font-bold transition-colors duration-200 sm:text-sm ${
              mode === "student" ? "text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Students & Families
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "admin"}
            onClick={() => {
              setMode("admin");
              setSelectedIndex(0);
            }}
            className={`relative z-10 rounded-xl px-5 py-2.5 text-xs font-bold transition-colors duration-200 sm:text-sm ${
              mode === "admin" ? "text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Admin & Support
          </button>
        </div>

        <p className="text-xs font-medium text-slate-500">
          Real Android app screens · choose a view to explore
        </p>
      </div>

      {/* Guided Interactive Stage */}
      <div className="mt-6 grid gap-8 rounded-[2rem] border border-slate-200/80 bg-white p-6 shadow-[0_22px_60px_rgba(15,23,42,0.08)] sm:p-8 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
        <div className="space-y-3">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
              {mode === "student" ? (
                <GraduationCap className="size-5" />
              ) : (
                <Building2 className="size-5" />
              )}
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-600">
                {mode === "student"
                  ? "Unified SchoolDB Android · Student Portal"
                  : "Unified SchoolDB Android · Admin & Support"}
              </p>
              <h3 className="text-xl font-bold tracking-tight text-slate-950">
                {mode === "student"
                  ? "Everything families check daily"
                  : "School command centre on the move"}
              </h3>
            </div>
          </div>

          {screens.map((screen, index) => {
            const isSelected = index === selectedIndex;
            return (
              <button
                key={screen.id}
                type="button"
                onClick={() => setSelectedIndex(index)}
                className={`group flex w-full items-start gap-4 rounded-2xl border p-4 text-left transition-all duration-200 ${
                  isSelected
                    ? "border-indigo-200 bg-indigo-50/55 shadow-[0_10px_28px_rgba(79,70,229,0.08)]"
                    : "border-slate-200/70 bg-slate-50/40 hover:border-indigo-100 hover:bg-white"
                }`}
              >
                <span
                  className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl text-xs font-black transition-colors duration-200 ${
                    isSelected
                      ? "bg-[#4338ca] text-white shadow-sm"
                      : "bg-white text-slate-500 ring-1 ring-slate-200/80 group-hover:text-indigo-600"
                  }`}
                >
                  0{index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-indigo-600">
                    {screen.eyebrow}
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-950 sm:text-base">
                    {screen.title}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-slate-600 sm:text-sm">
                    {screen.text}
                  </p>
                </div>
                <ArrowRight
                  className={`mt-1 size-4 shrink-0 transition-transform duration-200 ${
                    isSelected
                      ? "translate-x-0.5 text-indigo-600"
                      : "text-slate-300 group-hover:translate-x-0.5 group-hover:text-indigo-500"
                  }`}
                />
              </button>
            );
          })}

          <div className="pt-2">
            <Link
              href="/contact"
              className="group inline-flex items-center gap-2 rounded-xl bg-[#4338ca] px-5 py-3 text-sm font-bold text-white shadow-[0_10px_24px_rgba(79,70,229,0.2)] transition hover:bg-indigo-700"
            >
              Ask about app access{" "}
              <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>

        {/* Live Vector Phone Stage with subtle 3D tilt */}
        <div
          onMouseMove={handleStageMove}
          onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
          className="relative flex flex-col items-center justify-center rounded-[1.75rem] bg-gradient-to-br from-indigo-50/90 via-slate-50 to-violet-50/80 p-6 sm:p-8"
        >
          <div className="pointer-events-none absolute inset-6 rounded-full bg-indigo-200/30 blur-3xl" />
          <div
            key={activeScreen.id}
            style={{
              transform: `perspective(1200px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            }}
            className="schooldb-page-enter relative z-10 w-full transition-transform duration-200 ease-out"
          >
            {activeScreen.imageUrl ? (
              <div className="mx-auto w-full max-w-[332px] overflow-hidden rounded-[2rem] border border-white/80 bg-white/70 p-2 shadow-[0_28px_70px_rgba(15,23,42,0.18)] backdrop-blur">
                <Image
                  src={activeScreen.imageUrl}
                  alt={`${activeScreen.title} — SchoolDB Android`}
                  width={1187}
                  height={2513}
                  sizes="(max-width: 1024px) 78vw, 332px"
                  className="mx-auto h-auto max-h-[580px] w-full rounded-[1.5rem] object-contain"
                />
              </div>
            ) : (
              <LivePhoneScreen screenId={activeScreen.id} />
            )}
          </div>

          <div className="relative z-10 mt-5 flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                setSelectedIndex((selectedIndex - 1 + screens.length) % screens.length)
              }
              aria-label="Previous screen"
              className="flex size-8 items-center justify-center rounded-full border border-indigo-200 bg-white text-indigo-700 shadow-xs transition hover:bg-indigo-50"
            >
              <ChevronLeft className="size-4" />
            </button>
            <div className="flex items-center gap-2">
              {screens.map((screen, index) => (
                <button
                  key={screen.id}
                  type="button"
                  onClick={() => setSelectedIndex(index)}
                  aria-label={`Show ${screen.title}`}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    index === selectedIndex
                      ? "w-8 bg-[#4338ca]"
                      : "w-2 bg-indigo-200 hover:bg-indigo-300"
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setSelectedIndex((selectedIndex + 1) % screens.length)}
              aria-label="Next screen"
              className="flex size-8 items-center justify-center rounded-full border border-indigo-200 bg-white text-indigo-700 shadow-xs transition hover:bg-indigo-50"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------------
 * 5. SCROLL-DRAWING ONBOARDING TIMELINE
 * -------------------------------------------------------------------------- */

export function AnimatedOnboardingTimeline({
  steps,
}: {
  steps: readonly (readonly [string, string, string])[];
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [fillRatio, setFillRatio] = useState(0.25);

  useEffect(() => {
    const update = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const viewportH = window.innerHeight;
      const start = viewportH * 0.82;
      const end = viewportH * 0.28;
      const raw = (start - rect.top) / (rect.height + (start - end) * 0.35);
      setFillRatio(Math.min(1, Math.max(0.12, raw)));
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative rounded-2xl border border-slate-200/80 bg-slate-50/55 p-5 shadow-[0_10px_35px_rgba(15,23,42,0.05)] sm:p-6"
    >
      {/* Track & Animated Indigo Fill Line */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-10 left-[37px] top-10 w-[2px] overflow-hidden rounded-full bg-indigo-100 sm:left-[41px]"
      >
        <div
          style={{ transform: `scaleY(${fillRatio})` }}
          className="h-full w-full origin-top bg-gradient-to-b from-indigo-600 via-violet-500 to-indigo-400 transition-transform duration-200 ease-out"
        />
      </div>

      {steps.map(([number, title, text], index) => {
        const threshold = index / Math.max(1, steps.length - 1);
        const reached = fillRatio >= threshold - 0.08;
        return (
          <div
            key={number}
            className="relative flex gap-4 py-3 first:pt-0 last:pb-0"
          >
            <div
              className={`relative z-10 flex size-9 shrink-0 items-center justify-center rounded-xl text-[10px] font-black shadow-sm transition-all duration-300 ${
                reached
                  ? "scale-105 bg-[#4338ca] text-white shadow-[0_8px_20px_rgba(79,70,229,0.28)]"
                  : "bg-white text-indigo-600 ring-1 ring-indigo-200"
              }`}
            >
              {reached && index < steps.length - 1 && fillRatio > threshold + 0.22 ? (
                <Check className="size-4" />
              ) : (
                number
              )}
            </div>
            <div
              className={`flex-1 rounded-xl border px-4 py-3.5 shadow-sm transition-all duration-300 ${
                reached
                  ? "border-indigo-200/90 bg-white shadow-[0_10px_28px_rgba(79,70,229,0.08)]"
                  : "border-slate-200/70 bg-white/75"
              }`}
            >
              <h3 className="text-sm font-bold text-slate-900">{title}</h3>
              <p className="mt-1 text-sm leading-5 text-slate-500">{text}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

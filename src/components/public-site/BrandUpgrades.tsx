"use client";

import { useState } from "react";
import {
  ArrowRight,
  Bus,
  Check,
  Copy,
  Headphones,
  Layers3,
  MessageCircle,
  SlidersHorizontal,
  Smartphone,
  UserRoundCheck,
} from "lucide-react";

const scopeModuleOptions = [
  {
    id: "erp",
    label: "Complete School ERP",
    detail: "Students, attendance, exams, fees & INR receipts",
    icon: Layers3,
  },
  {
    id: "admissions",
    label: "Admissions Pipeline",
    detail: "Enquiries, age eligibility & application tracking",
    icon: UserRoundCheck,
  },
  {
    id: "support",
    label: "School Support Desk",
    detail: "Parent query QR, staff tickets & escalations",
    icon: Headphones,
  },
  {
    id: "mobile",
    label: "Unified Android App",
    detail: "Student/family portal + admin & support workflows",
    icon: Smartphone,
  },
  {
    id: "campus",
    label: "Library & Transport",
    detail: "Books, lending, routes, stops & vehicles",
    icon: Bus,
  },
] as const;

type ScopeModuleId = (typeof scopeModuleOptions)[number]["id"];

const studentPresets = [250, 600, 1200, 2500] as const;

export function InteractiveScopeConfigurator({
  email,
  phoneHref,
}: {
  email: string;
  phoneHref: string;
}) {
  const [students, setStudents] = useState(600);
  const [selectedModules, setSelectedModules] = useState<ScopeModuleId[]>([
    "erp",
    "mobile",
  ]);
  const [onboardingMode, setOnboardingMode] = useState<"guided" | "assisted">("guided");
  const [copied, setCopied] = useState(false);

  const toggleModule = (id: ScopeModuleId) => {
    setSelectedModules((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((item) => item !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const schoolTier =
    students <= 400
      ? "Growing School"
      : students <= 1000
        ? "Established School"
        : students <= 2000
          ? "Multi-Wing Campus"
          : "Large Institution";

  const rolloutEstimate =
    onboardingMode === "assisted" || students > 1500 || selectedModules.length >= 4
      ? "1–2 weeks"
      : "5–7 working days";

  const selectedLabels = scopeModuleOptions
    .filter((m) => selectedModules.includes(m.id))
    .map((m) => m.label);

  const studentLabel =
    students >= 3000 ? "3,000+ students" : `~${students.toLocaleString("en-IN")} students`;
  const onboardingLabel =
    onboardingMode === "assisted"
      ? "Assisted data migration & setup"
      : "Guided CSV import with templates";

  const scopeSummaryText = `Hello SchoolDB, please share a written INR quotation for our school:\n• Student strength: ${studentLabel} (${schoolTier})\n• Modules: ${selectedLabels.join(", ")}\n• Onboarding: ${onboardingLabel}`;

  const whatsappUrl = `https://wa.me/${phoneHref.replace(/\D/g, "")}?text=${encodeURIComponent(scopeSummaryText)}`;
  const mailtoUrl = `mailto:${email}?subject=${encodeURIComponent(`SchoolDB INR Quotation — ${studentLabel}`)}&body=${encodeURIComponent(scopeSummaryText)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(scopeSummaryText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  return (
    <div className="rounded-[1.75rem] border border-indigo-100 bg-gradient-to-br from-white via-white to-indigo-50/55 p-6 shadow-[0_18px_50px_rgba(79,70,229,0.09)] sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
            <SlidersHorizontal className="size-4" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-600">
              Interactive scope builder
            </p>
            <h3 className="text-lg font-bold tracking-tight text-slate-950">
              Configure your school&apos;s quotation
            </h3>
          </div>
        </div>
        <span className="rounded-full border border-indigo-200/80 bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
          {schoolTier}
        </span>
      </div>

      <div className="mt-6 rounded-2xl border border-slate-200/80 bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="schooldb-student-range" className="text-xs font-bold text-slate-700">
            Approximate student strength
          </label>
          <span className="text-sm font-black text-indigo-700">{studentLabel}</span>
        </div>
        <input
          id="schooldb-student-range"
          type="range"
          min={100}
          max={3000}
          step={50}
          value={students}
          onChange={(e) => setStudents(Number(e.target.value))}
          className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-lg bg-indigo-100 accent-[#4338ca]"
        />
        <div className="mt-3 flex flex-wrap gap-1.5">
          {studentPresets.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setStudents(preset)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                students === preset
                  ? "bg-[#4338ca] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
              }`}
            >
              {preset.toLocaleString("en-IN")}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4">
        <p className="text-xs font-bold text-slate-700">
          Select modules ({selectedModules.length} selected)
        </p>
        <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
          {scopeModuleOptions.map((mod) => {
            const Icon = mod.icon;
            const active = selectedModules.includes(mod.id);
            return (
              <button
                key={mod.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleModule(mod.id)}
                className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-all duration-200 ${
                  active
                    ? "border-indigo-300 bg-indigo-50/70 shadow-xs"
                    : "border-slate-200/80 bg-white hover:border-indigo-200"
                }`}
              >
                <div
                  className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                    active ? "bg-[#4338ca] text-white" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  <Icon className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-900">{mod.label}</p>
                  <p className="mt-0.5 text-[11px] leading-4 text-slate-500">{mod.detail}</p>
                </div>
                <span
                  className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border ${
                    active
                      ? "border-[#4338ca] bg-[#4338ca] text-white"
                      : "border-slate-300 bg-white"
                  }`}
                >
                  {active && <Check className="size-2.5" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-slate-200/80 bg-slate-100/70 p-1">
        <button
          type="button"
          onClick={() => setOnboardingMode("guided")}
          className={`rounded-lg px-3 py-2 text-xs font-bold transition ${
            onboardingMode === "guided"
              ? "bg-white text-indigo-700 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Guided CSV Import
        </button>
        <button
          type="button"
          onClick={() => setOnboardingMode("assisted")}
          className={`rounded-lg px-3 py-2 text-xs font-bold transition ${
            onboardingMode === "assisted"
              ? "bg-white text-indigo-700 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Assisted Migration
        </button>
      </div>

      <div className="mt-5 rounded-2xl border border-indigo-100 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-500">
            Estimated rollout: <strong className="text-slate-900">{rolloutEstimate}</strong>
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-bold text-indigo-700 transition hover:bg-indigo-50"
          >
            {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
            {copied ? "Scope copied" : "Copy scope"}
          </button>
        </div>
        <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#4338ca] px-4 py-3 text-sm font-bold text-white shadow-[0_10px_24px_rgba(79,70,229,0.22)] transition hover:bg-indigo-700"
          >
            <MessageCircle className="size-4" />
            Send scope on WhatsApp
          </a>
          <a
            href={mailtoUrl}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/60 px-4 py-3 text-sm font-bold text-indigo-700 transition hover:bg-indigo-100/70"
          >
            Email for INR quote
            <ArrowRight className="size-4" />
          </a>
        </div>
      </div>
    </div>
  );
}

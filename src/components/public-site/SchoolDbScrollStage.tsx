"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Building2,
  ClipboardCheck,
  GraduationCap,
  KeyRound,
  LockKeyhole,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";

const TOTAL_FRAMES = 169;

const ORBIT_MODULES = [
  { label: "Admissions", icon: ClipboardCheck, angle: 0, metric: "ENQUIRY → ENROL" },
  { label: "Students", icon: Users, angle: 60, metric: "UNIFIED PROFILES" },
  { label: "Attendance", icon: Building2, angle: 120, metric: "DAILY SYNC" },
  { label: "Fees & UPI", icon: ReceiptText, angle: 180, metric: "LIVE LEDGER" },
  { label: "Exams & LMS", icon: GraduationCap, angle: 240, metric: "REPORT CARDS" },
  { label: "Contact Vault", icon: LockKeyhole, angle: 300, metric: "AES-256-GCM" },
] as const;

function clamp(value: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}

function windowOpacity(progress: number, start: number, peakStart: number, peakEnd: number, end: number) {
  if (progress <= start || progress >= end) return 0;
  if (progress >= peakStart && progress <= peakEnd) return 1;
  if (progress < peakStart) return clamp((progress - start) / (peakStart - start));
  return clamp((end - progress) / (end - peakEnd));
}

export function SchoolDbScrollStage() {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReducedMotion(media.matches);
    syncMotion();
    media.addEventListener("change", syncMotion);

    let rafId: number | null = null;
    const update = () => {
      rafId = null;
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      setProgress(clamp(-rect.top / scrollable));
    };

    const onScroll = () => {
      if (rafId === null) rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      media.removeEventListener("change", syncMotion);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const p = reducedMotion ? 0 : progress;
  const frameNumber = String(Math.max(1, Math.round(1 + p * (TOTAL_FRAMES - 1)))).padStart(3, "0");
  const pct = Math.round(p * 100);

  const act1 = reducedMotion ? 1 : windowOpacity(p, -0.05, 0, 0.22, 0.32);
  const act2 = windowOpacity(p, 0.24, 0.34, 0.50, 0.60);
  const act3 = windowOpacity(p, 0.52, 0.62, 0.76, 0.85);
  const act4 = windowOpacity(p, 0.77, 0.86, 1.0, 1.1);

  const chapterLabel =
    p < 0.28
      ? "01 // COMMAND"
      : p < 0.56
        ? "02 // CONNECTED"
        : p < 0.80
          ? "03 // ENCRYPTED"
          : "04 // UNIFIED";

  const coreRotateY = (p - 0.5) * 38;
  const coreRotateX = Math.sin(p * Math.PI * 2) * 8;
  const coreScale = 0.94 + Math.sin(p * Math.PI) * 0.12;
  const coreShiftX = act2 * -42 + act3 * 42;
  const coreOpacity = clamp(1 - act4 * 0.78, 0.2, 1);
  const ringAngle = p * 320;
  const orbitSpread = 122 + act2 * 16 + act4 * 62;

  const atmosphereStyle = {
    background: `radial-gradient(circle at ${18 + p * 60}% ${30 + Math.sin(p * Math.PI) * 18}%, rgba(35, 69, 200, ${0.13 + act4 * 0.06}), transparent 44%),
      radial-gradient(circle at ${82 - p * 54}% 58%, rgba(15, 118, 110, ${0.11 + act3 * 0.11}), transparent 48%),
      radial-gradient(circle at 50% 90%, rgba(230, 170, 60, ${0.06 + act2 * 0.07}), transparent 42%),
      linear-gradient(135deg, #EAF0FF 0%, #F7F9FC 52%, #E6F7F4 100%)`,
  };

  return (
    <section
      ref={trackRef}
      id="main-content"
      aria-label="SchoolDB Interactive 3D Command Showcase"
      className={
        reducedMotion
          ? "relative border-b border-slate-200/90 bg-[#F7F9FC] text-slate-950"
          : "relative h-[300vh] border-b border-slate-200/90 bg-[#F7F9FC] text-slate-950"
      }
    >
      <div className="sticky top-0 flex h-[100svh] w-full flex-col justify-between overflow-hidden px-4 py-4 sm:px-8 sm:py-6">
        {/* Continuous soft light atmosphere */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={atmosphereStyle} />

        {/* Subtle architectural blueprint grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(35,69,200,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(35,69,200,0.08) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
            maskImage: "radial-gradient(ellipse 78% 72% at 50% 50%, black 30%, transparent 100%)",
          }}
        />

        {/* Crisp Cobalt L-bracket HUD corner hairlines */}
        <span aria-hidden="true" className="pointer-events-none absolute left-3 top-3 h-7 w-7 border-l-2 border-t-2 border-[#2345C8]/45 sm:left-6 sm:top-5" />
        <span aria-hidden="true" className="pointer-events-none absolute right-3 top-3 h-7 w-7 border-r-2 border-t-2 border-[#2345C8]/45 sm:right-6 sm:top-5" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-3 left-3 h-7 w-7 border-b-2 border-l-2 border-[#0F766E]/45 sm:bottom-5 sm:left-6" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-3 right-3 h-7 w-7 border-b-2 border-r-2 border-[#0F766E]/45 sm:bottom-5 sm:right-6" />

        {/* Minimal telemetry header row */}
        <header className="relative z-20 mx-auto flex w-full max-w-[1440px] items-center justify-between gap-4 pt-1 sm:px-2">
          <div className="flex items-center gap-2.5">
            <Image
              src="/schooldb-app-logo.png"
              alt="SchoolDB"
              width={32}
              height={32}
              priority
              className="size-8 rounded-lg object-cover shadow-sm"
            />
            <div className="flex items-center gap-2">
              <span className="relative flex size-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0F766E] opacity-70" />
                <span className="relative inline-flex size-2 rounded-full bg-[#0F766E]" />
              </span>
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-slate-800">
                SchoolDB <span className="text-[#2345C8]">/</span> OS
              </span>
            </div>
          </div>

          <nav aria-label="Quick section links" className="hidden items-center gap-7 md:flex">
            <a href="#solutions" className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500 transition hover:text-[#2345C8]">
              Solutions
            </a>
            <a href="#platform" className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500 transition hover:text-[#2345C8]">
              Modules
            </a>
            <a href="#mobile" className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500 transition hover:text-[#2345C8]">
              Android
            </a>
            <a href="#trust" className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500 transition hover:text-[#2345C8]">
              Security
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="hidden rounded-full border border-slate-300 bg-white/80 px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-slate-700 backdrop-blur-md transition hover:border-[#2345C8]/40 hover:text-[#2345C8] sm:inline-flex"
            >
              Login
            </Link>
            <a
              href="#demo"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#2345C8] px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-white shadow-[0_8px_20px_-4px_rgba(35,69,200,0.42)] transition hover:bg-[#1B37A6]"
            >
              Book Demo <ArrowUpRight className="size-3.5" />
            </a>
          </div>
        </header>

        {/* Center 3D scroll-choreographed stage */}
        <div className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-1 items-center justify-center">
          {/* Central 3D holographic light core */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
            style={{ perspective: "1200px" }}
          >
            <div
              className="relative flex size-[260px] items-center justify-center transition-transform duration-75 ease-out sm:size-[360px] lg:size-[430px]"
              style={{
                opacity: coreOpacity,
                transform: `translateX(${coreShiftX}%) rotateY(${coreRotateY}deg) rotateX(${coreRotateX}deg) scale(${coreScale})`,
                transformStyle: "preserve-3d",
              }}
            >
              {/* Outer Cobalt telemetry ring */}
              <div
                className="absolute inset-0 rounded-full border border-[#2345C8]/25 bg-white/20 backdrop-blur-[1px]"
                style={{
                  transform: `rotateZ(${ringAngle}deg)`,
                  boxShadow: "0 20px 80px rgba(35, 69, 200, 0.14), inset 0 0 40px rgba(255, 255, 255, 0.7)",
                }}
              >
                <span className="absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 rounded-full bg-[#2345C8] shadow-[0_0_16px_rgba(35,69,200,0.65)]" />
              </div>

              {/* Counter-rotating dashed arc */}
              <div
                className="absolute inset-8 rounded-full border border-dashed border-[#0F766E]/35 sm:inset-11"
                style={{ transform: `rotateZ(${-ringAngle * 1.35}deg)` }}
              />

              {/* Encrypted Vault ring (peaks in Act 3) */}
              <div
                className="absolute inset-12 rounded-full border-2 border-[#0F766E]/65 sm:inset-16"
                style={{
                  opacity: Math.max(0.16, act3),
                  transform: `scale(${0.9 + act3 * 0.16}) rotateZ(${ringAngle * 0.55}deg)`,
                  boxShadow: "0 0 50px rgba(15, 118, 110, 0.25)",
                }}
              />

              {/* Frosted White Glass SchoolDB Core */}
              <div
                className="relative flex size-24 flex-col items-center justify-center rounded-3xl border border-white bg-white/85 shadow-[0_24px_60px_rgba(35,69,200,0.18)] backdrop-blur-xl sm:size-32"
                style={{ transform: "translateZ(42px)" }}
              >
                {act3 > 0.45 ? (
                  <KeyRound className="size-8 text-[#0F766E] sm:size-10" />
                ) : (
                  <Sparkles className="size-8 text-[#2345C8] sm:size-10" />
                )}
                <span className="mt-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-slate-600">
                  {act3 > 0.45 ? "KEY LOCAL" : "ONLINE"}
                </span>
              </div>

              {/* Orbiting 3D Module Chips */}
              <div
                className="pointer-events-none absolute inset-0 hidden items-center justify-center sm:flex"
                style={{ opacity: clamp(act2 * 1.15 - act4 * 0.9) }}
              >
                {ORBIT_MODULES.map((mod) => {
                  const Icon = mod.icon;
                  const rad = ((mod.angle + p * 120) * Math.PI) / 180;
                  const x = Math.cos(rad) * orbitSpread;
                  const y = Math.sin(rad) * (orbitSpread * 0.68);
                  return (
                    <div
                      key={mod.label}
                      className="absolute flex items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-white/92 px-3.5 py-2 shadow-[0_14px_34px_rgba(15,23,42,0.10)] backdrop-blur-md"
                      style={{
                        transform: `translate(${x}px, ${y}px) translateZ(28px)`,
                      }}
                    >
                      <span className="flex size-7 items-center justify-center rounded-lg bg-[#EEF2FF] text-[#2345C8]">
                        <Icon className="size-3.5" />
                      </span>
                      <div>
                        <p className="whitespace-nowrap text-[11px] font-bold text-slate-900">{mod.label}</p>
                        <p className="whitespace-nowrap font-mono text-[8px] font-semibold uppercase tracking-[0.14em] text-[#0F766E]">
                          {mod.metric}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ACT 1 — Left headline + right glass card */}
          <div
            className="absolute inset-0 flex flex-col justify-center gap-6 px-2 lg:flex-row lg:items-center lg:justify-between"
            style={{
              opacity: act1,
              pointerEvents: act1 > 0.4 ? "auto" : "none",
              transform: `translateY(${(1 - act1) * -18}px)`,
            }}
          >
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#2345C8]/20 bg-white/90 px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#2345C8] shadow-xs">
                <Sparkles className="size-3" /> Built for Indian schools
              </div>
              <h1 className="mt-5 text-4xl font-extrabold leading-[1.04] tracking-[-0.04em] text-slate-950 sm:text-6xl lg:text-[70px]">
                Your school,
                <span className="block text-[#2345C8]">made simpler.</span>
              </h1>
              <p className="mt-5 max-w-lg text-base leading-7 text-slate-600 sm:text-lg">
                Start with admissions, parent support or a complete ERP. SchoolDB brings your school’s people, records and daily work together.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <a
                  href="#demo"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2345C8] px-6 py-3.5 text-sm font-bold text-white shadow-[0_12px_28px_-6px_rgba(35,69,200,0.45)] transition hover:bg-[#1B37A6]"
                >
                  Request a school demo <ArrowRight className="size-4" />
                </a>
                <Link
                  href="/marketing/demo"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#0F766E]/35 bg-[#CCFBF1]/70 px-5 py-3.5 text-sm font-bold text-[#0F766E] transition hover:bg-[#CCFBF1]"
                >
                  Try interactive demo <ArrowUpRight className="size-4" />
                </Link>
              </div>
            </div>

            <div className="hidden max-w-xs rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-[0_18px_45px_rgba(15,23,42,0.08)] backdrop-blur-xl lg:block">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#2345C8]">
                School Briefing
              </p>
              <p className="mt-2.5 text-sm leading-6 text-slate-700">
                One connected workspace for leadership, teachers, accountants, parents, and students — styled with your school&apos;s own colors and logo.
              </p>
              <div className="mt-4 flex items-center justify-between border-t border-slate-200/80 pt-3 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                <span>Web + Android</span>
                <span className="text-[#0F766E]">Role-Aware</span>
              </div>
            </div>
          </div>

          {/* ACT 2 — Copy flips RIGHT */}
          <div
            className="absolute inset-0 flex items-center justify-end px-2"
            style={{
              opacity: act2,
              pointerEvents: act2 > 0.4 ? "auto" : "none",
              transform: `translateY(${(1 - act2) * 20}px)`,
            }}
          >
            <div className="max-w-lg rounded-2xl border border-slate-200/80 bg-white/90 p-6 shadow-[0_20px_50px_rgba(35,69,200,0.10)] backdrop-blur-xl sm:p-8 lg:text-right">
              <p className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#2345C8]">
                <span className="size-1.5 rounded-full bg-[#2345C8]" />
                02 // Connected Workflows
              </p>
              <h2 className="mt-3 text-3xl font-extrabold leading-[1.08] tracking-[-0.035em] text-slate-950 sm:text-5xl">
                Every module, <span className="text-[#2345C8]">in sync.</span>
              </h2>
              <p className="mt-4 text-sm leading-6 text-slate-600 sm:text-base">
                Admissions feed student profiles. Daily attendance updates parent views. Fee payments generate instant receipts.
              </p>
            </div>
          </div>

          {/* ACT 3 — School-Controlled Contact Vault */}
          <div
            className="absolute inset-0 flex items-center justify-start px-2"
            style={{
              opacity: act3,
              pointerEvents: act3 > 0.4 ? "auto" : "none",
              transform: `translateY(${(1 - act3) * 20}px)`,
            }}
          >
            <div className="max-w-lg rounded-2xl border border-[#0F766E]/25 bg-white/90 p-6 shadow-[0_20px_50px_rgba(15,118,110,0.10)] backdrop-blur-xl sm:p-8">
              <p className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#0F766E]">
                <ShieldCheck className="size-3.5" />
                03 // Private Contact Vault
              </p>
              <h2 className="mt-3 text-3xl font-extrabold leading-[1.08] tracking-[-0.035em] text-slate-950 sm:text-5xl">
                Your data. <span className="text-[#0F766E]">Your key.</span>
              </h2>
              <p className="mt-4 text-sm leading-6 text-slate-600 sm:text-base">
                Browser-side AES-256-GCM encryption controlled by the Principal. Teachers request scoped, audited access without ever holding the school key.
              </p>
            </div>
          </div>

          {/* ACT 4 — Climax convergence */}
          <div
            className="absolute inset-0 flex flex-col items-center justify-center px-2 text-center"
            style={{
              opacity: act4,
              pointerEvents: act4 > 0.4 ? "auto" : "none",
              transform: `translateY(${(1 - act4) * 22}px)`,
            }}
          >
            <p className="inline-flex items-center gap-2 rounded-full border border-[#2345C8]/20 bg-white/90 px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#2345C8]">
              04 // One School Platform
            </p>
            <h2 className="mt-4 max-w-3xl text-4xl font-extrabold leading-[1.05] tracking-[-0.04em] text-slate-950 sm:text-6xl lg:text-7xl">
              One platform. <span className="text-[#2345C8]">Every role.</span>
            </h2>
            <p className="mt-4 max-w-xl text-sm font-medium text-slate-600 sm:text-base">
              Super Admin · Principal · Teachers · Accountants · Parents · Students
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <a
                href="#demo"
                className="inline-flex items-center gap-2 rounded-xl bg-[#2345C8] px-7 py-3.5 text-sm font-bold text-white shadow-[0_12px_30px_-6px_rgba(35,69,200,0.45)] transition hover:bg-[#1B37A6]"
              >
                Book a live demo <ArrowRight className="size-4" />
              </a>
              <a
                href="#solutions"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white/90 px-6 py-3.5 text-sm font-bold text-slate-800 backdrop-blur-md transition hover:border-[#2345C8]/40 hover:text-[#2345C8]"
              >
                Explore all modules <ArrowDown className="size-4" />
              </a>
            </div>
          </div>
        </div>

        {/* Bottom HUD telemetry bar */}
        <footer className="relative z-20 mx-auto flex w-full max-w-[1440px] items-center justify-between gap-4 pb-1 sm:px-2">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500 sm:text-[11px]">
            SEQ <span className="font-bold text-slate-900 tabular-nums">{frameNumber}</span> / {TOTAL_FRAMES}
          </div>

          <div className="hidden min-w-[200px] flex-1 flex-col items-center gap-1.5 sm:flex sm:max-w-xs">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#2345C8]">
              {chapterLabel}
            </span>
            <div className="h-[3px] w-full overflow-hidden rounded-full bg-slate-200/90">
              <div
                className="h-full bg-gradient-to-r from-[#2345C8] to-[#0F766E] transition-[width] duration-75"
                style={{ width: `${Math.max(4, pct)}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500 sm:text-[11px]">
            <span className="tabular-nums text-slate-900">{pct}%</span>
            <span className="inline-flex items-center gap-1 text-[#0F766E]">
              {p < 0.9 ? "Scroll" : "Continue"} <ArrowDown className="size-3 animate-bounce" />
            </span>
          </div>
        </footer>
      </div>
    </section>
  );
}

"use client";

import { CheckCircle2 } from "lucide-react";
import { SchoolLogo } from "@/components/branding/SchoolLogo";
import { AnimeEmblemSparks, AnimeLaunchBackdrop } from "@/components/layout/AnimeLaunchBackdrop";

type Props = { schoolName: string; schoolLogo: string | null; verified?: boolean };

export function SchoolSignInTransition({ schoolName, schoolLogo, verified = false }: Props) {
  return (
        <div
          className="schooldb-workspace-launch fixed inset-0 z-[100] flex items-center justify-center overflow-hidden"
          role="status"
          aria-live="polite"
          aria-label={verified ? `Opening ${schoolName} workspace` : `Signing in to ${schoolName}`}
        >
          <AnimeLaunchBackdrop />
          <div className="schooldb-workspace-launch-content relative flex w-[min(88vw,420px)] flex-col items-center text-center">
            <div className="relative flex size-36 items-center justify-center sm:size-40">
              <AnimeEmblemSparks />
              <div className="schooldb-workspace-ring schooldb-workspace-ring-one absolute inset-0 rounded-full border-2 border-primary/35" />
              <div className="schooldb-workspace-ring schooldb-workspace-ring-two absolute inset-4 rounded-full border border-dashed border-brand-accent/45" />
              <div className="schooldb-workspace-logo-halo absolute inset-7 rounded-[32px]" />
              <SchoolLogo
                src={schoolLogo}
                schoolName={schoolName}
                sizes="92px"
                className="schooldb-shared-logo schooldb-anime-logo-pop relative size-[92px] rounded-[25px] border-white shadow-[0_22px_60px_rgba(15,23,42,.20)] ring-4 ring-white"
                priority
              />
              {verified && <span className="schooldb-workspace-verified absolute bottom-3 right-2 flex size-8 items-center justify-center rounded-full border-2 border-white bg-emerald-400 text-emerald-950 shadow-lg sm:right-3">
                <CheckCircle2 className="size-4 stroke-[3]" />
              </span>}
            </div>

            <span className={`schooldb-anime-ribbon mt-7 inline-block px-4 py-1 text-[10px] font-black uppercase tracking-[0.24em] shadow-md ${verified ? "bg-emerald-600 text-white" : "bg-primary text-primary-foreground"}`}>
              <span className="inline-block skew-x-12">
                {verified ? "Access granted" : "Powering up"}
              </span>
            </span>
            <h2 className="mt-3 text-2xl font-black tracking-[-0.035em] text-slate-950 sm:text-3xl">
              {schoolName}
            </h2>
            <p className="mt-2 text-sm font-semibold text-slate-500">
              {verified ? "Connecting your secure workspace" : "Verifying your school account"}
            </p>
            <div
              className="mt-7 h-1.5 w-full overflow-hidden rounded-full border border-slate-200/80 bg-slate-100/90 shadow-inner"
              aria-hidden="true"
            >
              <div className="schooldb-workspace-progress h-full rounded-full" />
            </div>
          </div>
        </div>
  );
}

// Let the authenticated school transition paint before the document navigation.
// A short bounded hold avoids a long splash; reduced-motion users skip it.
export function navigateAfterSchoolBrand(destination: string) {
  try { window.sessionStorage.removeItem("schooldb-workspace-transition"); } catch { /* Storage can be disabled. */ }
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.location.replace(destination);
    return;
  }
  window.setTimeout(() => window.location.replace(destination), 1350);
}

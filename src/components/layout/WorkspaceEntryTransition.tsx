"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";

import { SchoolLogo } from "@/components/branding/SchoolLogo";
import { AnimeEmblemSparks, AnimeLaunchBackdrop } from "@/components/layout/AnimeLaunchBackdrop";

type Props = {
  schoolSlug: string;
  schoolName: string;
  schoolLogo: string | null;
};

const TRANSITION_KEY = "schooldb-workspace-transition";

export function WorkspaceEntryTransition({
  schoolSlug,
  schoolName,
  schoolLogo,
}: Props) {
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);


  useEffect(() => {
    const transitionSchool = window.sessionStorage.getItem(TRANSITION_KEY);

    if (transitionSchool !== schoolSlug) return;

    window.sessionStorage.removeItem(TRANSITION_KEY);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const startTimer = window.setTimeout(() => setVisible(true), 0);

    const revealTimer = window.setTimeout(() => {
      setLeaving(true);
    }, 1150);

    const finishTimer = window.setTimeout(() => setVisible(false), 1750);

    return () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(revealTimer);
      window.clearTimeout(finishTimer);
    };
  }, [schoolSlug]);

  if (!visible) return null;

  return (
    <div
      className={`schooldb-workspace-arrival pointer-events-none fixed inset-0 z-[100] flex items-center justify-center overflow-hidden ${leaving ? "is-leaving" : ""}`}
      role="status"
      aria-live="polite"
      aria-label={`Opening ${schoolName} workspace`}
    >
      <AnimeLaunchBackdrop />

      <div className="schooldb-workspace-arrival-content relative flex w-[min(88vw,430px)] flex-col items-center text-center">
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
          <span className="schooldb-workspace-verified absolute bottom-3 right-2 flex size-8 items-center justify-center rounded-full border-2 border-white bg-emerald-400 text-emerald-950 shadow-lg sm:right-3">
            <Check className="size-4 stroke-[3]" />
          </span>
        </div>

        <span className="schooldb-anime-ribbon mt-7 inline-block bg-emerald-600 px-4 py-1 text-[10px] font-black uppercase tracking-[0.24em] text-white shadow-md">
          <span className="inline-block skew-x-12">Access granted</span>
        </span>

        <h2 className="mt-3 text-2xl font-black tracking-[-0.035em] text-slate-950 sm:text-3xl">
          {schoolName}
        </h2>
        <p className="mt-2 text-sm font-semibold text-slate-500">
          Connecting your secure workspace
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

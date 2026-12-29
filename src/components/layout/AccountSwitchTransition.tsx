"use client";

import { LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";

import { SchoolLogo } from "@/components/branding/SchoolLogo";
import { AnimeEmblemSparks, AnimeLaunchBackdrop } from "@/components/layout/AnimeLaunchBackdrop";

type AccountSwitchTransitionDetail = {
  schoolName: string;
  schoolLogo: string | null;
};

const START_EVENT = "schooldb:account-switch-start";
const FINISH_EVENT = "schooldb:account-switch-finish";

export function startAccountSwitchTransition(
  detail: AccountSwitchTransitionDetail,
) {
  window.dispatchEvent(new CustomEvent(START_EVENT, { detail }));
}

export function finishAccountSwitchTransition() {
  window.dispatchEvent(new Event(FINISH_EVENT));
}

export function AccountSwitchTransition() {
  const [detail, setDetail] = useState<AccountSwitchTransitionDetail | null>(null);

  useEffect(() => {
    const start = (event: Event) => {
      setDetail((event as CustomEvent<AccountSwitchTransitionDetail>).detail);
    };
    const finish = () => setDetail(null);

    window.addEventListener(START_EVENT, start);
    window.addEventListener(FINISH_EVENT, finish);
    return () => {
      window.removeEventListener(START_EVENT, start);
      window.removeEventListener(FINISH_EVENT, finish);
    };
  }, []);

  if (!detail) return null;

  return (
    <div
      className="schooldb-workspace-launch fixed inset-0 z-[200] flex items-center justify-center overflow-hidden"
      role="status"
      aria-live="polite"
      aria-label={`Switching account for ${detail.schoolName}`}
    >
      <AnimeLaunchBackdrop />
      <div className="schooldb-workspace-launch-content relative flex w-[min(88vw,420px)] flex-col items-center text-center">
        <div className="relative flex size-36 items-center justify-center sm:size-40">
          <AnimeEmblemSparks />
          <div className="schooldb-workspace-ring schooldb-workspace-ring-one absolute inset-0 rounded-full border-2 border-primary/35" />
          <div className="schooldb-workspace-ring schooldb-workspace-ring-two absolute inset-4 rounded-full border border-dashed border-brand-accent/45" />
          <div className="schooldb-workspace-logo-halo absolute inset-7 rounded-[32px]" />
          <SchoolLogo
            src={detail.schoolLogo}
            schoolName={detail.schoolName}
            sizes="92px"
            className="schooldb-shared-logo schooldb-anime-logo-pop relative size-[92px] rounded-[25px] border-white shadow-[0_22px_60px_rgba(15,23,42,.20)] ring-4 ring-white"
            priority
          />
          <span className="absolute -bottom-1 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-primary/20 bg-white px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.16em] text-primary shadow-lg">
            <LoaderCircle className="size-3.5 animate-spin" />
            Switching
          </span>
        </div>
        <span className="schooldb-anime-ribbon mt-8 inline-block bg-primary px-4 py-1 text-[10px] font-black uppercase tracking-[0.24em] text-primary-foreground shadow-md">
          <span className="inline-block skew-x-12">Role switch</span>
        </span>
        <h2 className="mt-3 text-2xl font-black tracking-[-0.035em] text-slate-950 sm:text-3xl">
          Switching account or role
        </h2>
        <p className="mt-2 text-sm font-semibold text-slate-500">
          Preparing your {detail.schoolName} workspace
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

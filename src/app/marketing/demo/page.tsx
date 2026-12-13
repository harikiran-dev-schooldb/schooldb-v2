import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, DatabaseZap, LockKeyhole, RotateCcw, Sparkles } from "lucide-react";
import { DemoWorkspace } from "./DemoWorkspace";

export const metadata: Metadata = {
  title: "SchoolDB interactive preview",
  description: "Explore sample SchoolDB workflows with fictional data.",
};

export default function DemoPage() {
  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(99,102,241,0.12),_transparent_34%),linear-gradient(180deg,#f8faff_0%,#f5f7fb_48%,#ffffff_100%)] text-slate-950">
      <a href="#demo-workspace" className="sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-3 focus:text-sm focus:font-bold focus:text-indigo-700 focus:shadow-xl">
        Skip to interactive preview
      </a>
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 py-4 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-2.5 font-black tracking-tight text-slate-950">
            <span className="grid size-9 place-items-center rounded-xl bg-indigo-600 text-white shadow-[0_8px_20px_rgba(79,70,229,0.24)]">
              <DatabaseZap className="size-4.5" aria-hidden="true" />
            </span>
            SchoolDB
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/" className="hidden items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 sm:inline-flex">
              <ArrowLeft className="size-4" aria-hidden="true" />
              Product overview
            </Link>
            <Link href="/#demo" className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_rgba(79,70,229,0.22)] transition hover:bg-indigo-700">
              Request a real demo
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14 lg:py-16">
        <section className="grid items-end gap-8 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/80 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-700 shadow-sm">
              <Sparkles className="size-3.5" aria-hidden="true" />
              Guided product sandbox
            </div>
            <h1 className="mt-5 text-4xl font-black tracking-[-0.045em] text-slate-950 sm:text-5xl lg:text-6xl">
              Explore SchoolDB through one connected school day.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
              Switch between four real-world roles, update sample records, and explore how SchoolDB keeps each team focused without exposing live school data.
            </p>
          </div>
          <div className="grid gap-2 text-sm text-slate-600 sm:grid-cols-2 lg:grid-cols-1">
            <p className="flex items-center gap-2 rounded-xl border border-white/80 bg-white/70 px-4 py-3 shadow-sm backdrop-blur">
              <LockKeyhole className="size-4 text-emerald-600" aria-hidden="true" />
              Fictional records only
            </p>
            <p className="flex items-center gap-2 rounded-xl border border-white/80 bg-white/70 px-4 py-3 shadow-sm backdrop-blur">
              <RotateCcw className="size-4 text-indigo-600" aria-hidden="true" />
              Resets when you reload
            </p>
          </div>
        </section>

        <section id="demo-workspace" className="mt-10 scroll-mt-24" aria-label="Interactive SchoolDB preview">
          <DemoWorkspace />
        </section>
      </div>
    </main>
  );
}

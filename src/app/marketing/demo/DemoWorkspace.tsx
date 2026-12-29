"use client";

import { useState } from "react";
import { ArrowRight, CheckCircle2, GraduationCap, Headphones, RotateCcw, Sparkles, UserRoundCheck } from "lucide-react";

const views = [
  { name: "Admissions", icon: UserRoundCheck, description: "Move prospective families from enquiry to interview.", columns: ["Enquiry", "Application", "Interview"], records: [["DEMO-001", "Sample applicant A", "Enquiry"], ["DEMO-002", "Sample applicant B", "Application"]] },
  { name: "Support", icon: Headphones, description: "Keep parent questions visible from first contact to resolution.", columns: ["Open", "In progress", "Resolved"], records: [["DEMO-003", "Sample transport query", "Open"], ["DEMO-004", "Sample document request", "In progress"]] },
  { name: "Teacher", icon: GraduationCap, description: "Track classroom work without switching between disconnected tools.", columns: ["Scheduled", "In progress", "Completed"], records: [["DEMO-005", "Sample class attendance", "Scheduled"], ["DEMO-006", "Sample homework review", "In progress"]] },
  { name: "Student & family", icon: Sparkles, description: "Give families a simple view of what needs attention next.", columns: ["Upcoming", "In progress", "Completed"], records: [["DEMO-007", "Sample maths homework", "Upcoming"], ["DEMO-008", "Sample reading assignment", "In progress"]] },
] as const;

export function DemoWorkspace() {
  const [view, setView] = useState(0);
  const [changes, setChanges] = useState<Record<string, string>>({});
  const current = views[view];
  const changeCount = Object.keys(changes).length;

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_24px_60px_-20px_rgba(11,18,32,0.16)]">
      <div className="relative border-b border-border bg-secondary/40 px-4 py-4 sm:px-6">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-primary" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-primary">Sample school · Live preview</p>
            <p className="mt-0.5 text-sm font-bold text-foreground">Choose a team workspace</p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900 dark:border-emerald-500/35 dark:bg-emerald-500/20 dark:text-emerald-200">
            <span className="size-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
            Interactive sandbox
          </span>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4" role="tablist" aria-label="Demo workspaces">
          {views.map((item, index) => {
            const Icon = item.icon;
            const selected = view === index;
            return (
              <button
                key={item.name}
                id={`demo-tab-${index}`}
                role="tab"
                aria-selected={selected}
                aria-controls="demo-panel"
                onClick={() => setView(index)}
                className={`flex min-h-11 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm font-bold transition ${selected ? "border-primary bg-primary text-primary-foreground shadow-[0_8px_18px_-6px_color-mix(in_oklab,var(--primary)_55%,transparent)]" : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-secondary/60"}`}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div id="demo-panel" role="tabpanel" aria-labelledby={`demo-tab-${view}`} className="p-5 sm:p-7 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#2345C8]">{current.name} workspace</p>
            <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-950">Today&apos;s workflow</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">{current.description}</p>
          </div>
          <button
            type="button"
            onClick={() => setChanges({})}
            disabled={changeCount === 0}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-bold text-slate-700 shadow-sm transition hover:border-[#2345C8]/35 hover:bg-[#EEF2FF] hover:text-[#2345C8] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Reset sample{changeCount > 0 ? ` (${changeCount})` : ""}
          </button>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {current.columns.map((stage, index) => {
            const total = current.records.filter(record => (changes[record[0]] ?? record[2]) === stage).length;
            return (
              <article key={stage} className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                <span className="absolute right-3 top-2 text-5xl font-black tracking-[-0.08em] text-[#2345C8]/40" aria-hidden="true">0{index + 1}</span>
                <p className="relative text-xs font-bold text-slate-600">{stage}</p>
                <p className="relative mt-3 text-3xl font-black tracking-tight text-[#2345C8]">{total}</p>
                <p className="relative mt-1 text-[11px] text-slate-500">sample record{total === 1 ? "" : "s"}</p>
              </article>
            );
          })}
        </div>

        <div className="mt-7">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="text-sm font-black text-slate-900">Active sample records</h3>
            <span className="text-xs font-medium text-slate-500" aria-live="polite">{changeCount ? `${changeCount} unsaved sample change${changeCount === 1 ? "" : "s"}` : "Try changing a status"}</span>
          </div>
          <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200">
            {current.records.map(record => {
              const status = changes[record[0]] ?? record[2];
              return (
                <div key={record[0]} className="grid gap-4 bg-white p-4 transition hover:bg-slate-50/70 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-5">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
                      <CheckCircle2 className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900">{record[1]}</p>
                      <p className="mt-0.5 text-xs font-medium text-slate-400">{record[0]}</p>
                    </div>
                  </div>
                  <label className="grid gap-1.5 text-xs font-bold text-slate-500 sm:min-w-48">
                    Current stage
                    <span className="relative">
                      <select
                        aria-label={`Sample stage ${record[0]}`}
                        value={status}
                        onChange={event => setChanges(previous => ({ ...previous, [record[0]]: event.target.value }))}
                        className="min-h-11 w-full appearance-none rounded-xl border border-slate-200 bg-white py-2 pl-3 pr-9 text-sm font-semibold text-slate-800 shadow-sm outline-none transition focus:border-[#2345C8]/40 focus:ring-4 focus:ring-[#2345C8]/15"
                      >
                        {current.columns.map(stage => <option key={stage}>{stage}</option>)}
                      </select>
                      <ArrowRight className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 rotate-90 text-slate-400" aria-hidden="true" />
                    </span>
                  </label>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

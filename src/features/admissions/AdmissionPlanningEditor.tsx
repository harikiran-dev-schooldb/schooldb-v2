"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Armchair, Calculator, CheckCircle2, CircleAlert, Equal, Globe, IndianRupee, Sparkles, Users, WalletCards, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AdmissionClassChoice, AdmissionYearChoice } from "./AdmissionCalculator";
import { DEFAULT_ADMISSION_TERM_COUNT, annualFee } from "./planning-policy";
import { AdmissionPanel, AdmissionSelect } from "./AdmissionWorkspaceUI";
import { seatSummary } from "./pipeline-policy";

type Year = AdmissionYearChoice & { publicEnabled: boolean };
type Field = "termFee" | "termCount" | "seatCapacity";
type Counts = Record<string, { admitted: number; pending: number; reserved?: number }>;
const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

function usePlanningSave() {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function save(body: object) {
    setBusy(true);
    try {
      const response = await fetch("/api/v1/admissions/planning", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw Error(payload.message || "Save failed.");
      toast.success("Admission plan updated");
      router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Save failed."); }
    finally { setBusy(false); }
  }
  return { busy, save };
}

function PlanningCell({ yearId, classId, className, field, value, admin }: { yearId: string; classId: string; className: string; field: Field; value: number | undefined; admin: boolean }) {
  const [draft, setDraft] = useState(value === undefined ? "" : String(value));
  const { busy, save } = usePlanningSave();
  const original = value === undefined ? "" : String(value);
  const label = field === "termFee" ? "Term fee" : field === "termCount" ? "Terms per year" : "Seat capacity";
  if (!admin) return <span className="font-semibold tabular-nums">{value ?? "—"}</span>;
  return <form className={`flex items-center gap-2 ${field === "termCount" ? "min-w-32" : "min-w-44"}`} onSubmit={(event) => { event.preventDefault(); void save({ yearId, classId, field, value: draft === "" ? null : Number(draft) }); }}>
    <Input aria-label={`${label} for ${className}`} className="h-10 min-w-0 rounded-xl bg-background/80 tabular-nums" type="number" inputMode="numeric" min={field === "termCount" ? 1 : 0} max={field === "termCount" ? 12 : field === "seatCapacity" ? 100000 : 100000000} value={draft} onChange={(event) => setDraft(event.target.value)} />
    <Button size="sm" type="submit" disabled={busy || draft === original}>{busy ? "Saving…" : "Save"}</Button>
  </form>;
}

function AnnualFeeDisplay({ termFee, termCount, compact = false }: { termFee: number | undefined; termCount: number | undefined; compact?: boolean }) {
  const terms = termCount ?? DEFAULT_ADMISSION_TERM_COUNT;
  const total = annualFee(termFee, terms);
  return <div className={compact ? "text-right" : "rounded-xl border border-primary/15 bg-primary/[0.045] px-3 py-2.5"}>
    <p className="font-black tabular-nums tracking-tight">{total === undefined ? "—" : money.format(total)}</p>
    {termFee !== undefined && <p className="mt-0.5 text-[10px] font-semibold text-muted-foreground">{money.format(termFee)} × {terms} terms</p>}
  </div>;
}

function Metric({ label, value, helper, tone = "primary" }: { label: string; value: string; helper: string; tone?: "primary" | "success" | "warning" }) {
  const Icon = tone === "success" ? CheckCircle2 : tone === "warning" ? CircleAlert : Sparkles;
  return <div className="rounded-2xl border border-border/60 bg-background/70 p-4 shadow-sm backdrop-blur-sm">
    <div className="flex items-center justify-between gap-3"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{label}</p><Icon className={tone === "success" ? "size-4 text-emerald-500" : tone === "warning" ? "size-4 text-amber-500" : "size-4 text-primary"} /></div>
    <p className="mt-3 text-2xl font-black tracking-tight tabular-nums">{value}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{helper}</p>
  </div>;
}

export function PlanningEditor({ years, classes, mode, admin, counts }: { years: Year[]; classes: AdmissionClassChoice[]; mode: "fees" | "seats"; admin: boolean; counts: Counts }) {
  const { busy, save } = usePlanningSave();
  const [yearId, setYearId] = useState(years[0]?.id ?? "");
  const year = years.find((item) => item.id === yearId);
  const summary = useMemo(() => {
    if (!year) return { configured: 0, total: 0, admitted: 0, reserved: 0, pending: 0 };
    return classes.reduce((result, item) => {
      const plan = year.planning[item.id];
      const count = counts[`${year.id}:${item.id}`] ?? { admitted: 0, pending: 0, reserved: 0 };
      const configured = mode === "fees" ? plan?.termFee !== undefined : plan?.seatCapacity !== undefined;
      return { configured: result.configured + (configured ? 1 : 0), total: result.total + (mode === "fees" ? annualFee(plan?.termFee, plan?.termCount) ?? 0 : plan?.seatCapacity ?? 0), admitted: result.admitted + count.admitted, reserved: result.reserved + (count.reserved ?? 0), pending: result.pending + count.pending };
    }, { configured: 0, total: 0, admitted: 0, reserved: 0, pending: 0 });
  }, [classes, counts, mode, year]);
  const readiness = classes.length ? Math.round(summary.configured / classes.length * 100) : 0;
  const occupied = summary.admitted + summary.reserved;
  const utilization = summary.total ? Math.min(100, Math.round(occupied / summary.total * 100)) : 0;

  return <div className="space-y-5">
    <section className="relative overflow-hidden rounded-3xl border border-border/70 bg-card p-5 shadow-sm sm:p-7">
      <div className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full bg-primary/[0.08] blur-3xl" />
      <div className="relative flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between"><div className="max-w-2xl">
        <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">{mode === "fees" ? <WalletCards className="size-6" /> : <Armchair className="size-6" />}</div>
        <p className="section-label">Admissions planning</p><h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">{mode === "fees" ? "Build a clear parent-ready fee plan" : "Plan every seat with confidence"}</h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">{mode === "fees" ? "Set the fee for one term and the number of terms. The annual fee is calculated automatically." : "Compare capacity with admitted, reserved, and pending applicants before enforcing a class limit."}</p>
      </div><div className="w-full rounded-2xl border border-border/60 bg-background/80 p-3 backdrop-blur-md sm:w-72"><AdmissionSelect label="Academic year" options={years} value={yearId} onChange={setYearId} /></div></div>
    </section>

    <section aria-label="Planning summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric label="Configured" value={`${summary.configured}/${classes.length}`} helper={`${readiness}% of classes are ready`} tone={readiness === 100 ? "success" : "warning"} />
      {mode === "fees" ? <><Metric label="Annual fees" value={money.format(summary.total)} helper="Total across configured classes" /><Metric label="Average annual fee" value={money.format(summary.configured ? Math.round(summary.total / summary.configured) : 0)} helper="Per configured class" /><Metric label="Parent portal" value={year?.publicEnabled ? "Live" : "Private"} helper={year?.publicEnabled ? "Enquiries are enabled" : "Not open to parents"} tone={year?.publicEnabled ? "success" : "warning"} /></> : <><Metric label="Seat target" value={String(summary.total)} helper={`${occupied} admitted or reserved`} /><Metric label="Utilization" value={`${utilization}%`} helper={`${Math.max(0, summary.total - occupied)} planned seats available`} tone={utilization >= 90 ? "warning" : "success"} /><Metric label="In pipeline" value={String(summary.pending)} helper="Applications awaiting a decision" /></>}
    </section>

    <AdmissionPanel title={mode === "fees" ? "Class-wise fee structure" : "Class-wise seat capacity"} description={mode === "fees" ? "Configure one term amount; SchoolDB calculates the full-year quote." : "Capacity enforcement is controlled separately for every class."} icon={mode === "fees" ? IndianRupee : Users}>
      {mode === "fees" && year && classes.length > 0 && <div className="mb-5 grid gap-3 rounded-2xl border border-primary/15 bg-gradient-to-r from-primary/[0.07] via-primary/[0.035] to-transparent p-4 sm:grid-cols-[auto_1fr_auto] sm:items-center sm:px-5">
        <div className="grid size-11 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-md shadow-primary/20"><Calculator className="size-5" /></div>
        <div><p className="text-sm font-bold">Annual fee calculation</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Annual fee is calculated—not added—as the term fee multiplied by the number of terms.</p></div>
        <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-background/85 px-3 py-2 text-xs font-bold shadow-sm"><span>Term fee</span><X className="size-3.5 text-primary"/><span>Terms</span><Equal className="size-3.5 text-primary"/><span>Annual fee</span></div>
      </div>}
      {!years.length ? <div className="rounded-2xl border border-dashed border-border p-8 text-center"><CircleAlert className="mx-auto size-6 text-muted-foreground" /><p className="mt-3 font-semibold">No admission year is enabled</p><p className="mt-1 text-sm text-muted-foreground">Enable an academic year in Admission Settings to begin planning.</p></div> : !classes.length ? <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Add classes in Academic Setup before configuring admissions.</p> : year ? <>
        <div className="grid gap-3 lg:hidden">{classes.map((item) => {
          const plan = year.planning[item.id]; const count = counts[`${year.id}:${item.id}`] ?? { admitted: 0, pending: 0, reserved: 0 }; const seats = seatSummary(plan?.seatCapacity, count.reserved ?? 0, count.admitted); const yearlyFee = annualFee(plan?.termFee, plan?.termCount);
          return <article key={`${year.id}:${item.id}`} className="rounded-2xl border border-border/60 bg-muted/15 p-4"><div className="mb-4 flex items-center justify-between gap-3"><h3 className="font-bold">{item.name}</h3>{mode === "fees" ? <Badge variant={yearlyFee !== undefined ? "success" : "outline"}>{yearlyFee !== undefined ? money.format(yearlyFee) : "Not configured"}</Badge> : <Badge variant={plan?.enforceCapacity ? "success" : "outline"}>{plan?.enforceCapacity ? "Limit enforced" : "Planning only"}</Badge>}</div>
            {mode === "fees" ? <div className="grid gap-4 sm:grid-cols-3"><div className="space-y-2 text-xs font-semibold text-muted-foreground">Term fee<PlanningCell yearId={year.id} classId={item.id} className={item.name} field="termFee" value={plan?.termFee} admin={admin} /></div><div className="space-y-2 text-xs font-semibold text-muted-foreground">Terms per year<PlanningCell yearId={year.id} classId={item.id} className={item.name} field="termCount" value={plan?.termCount ?? DEFAULT_ADMISSION_TERM_COUNT} admin={admin} /></div><div className="space-y-2 text-xs font-semibold text-muted-foreground">Calculated annual fee<AnnualFeeDisplay termFee={plan?.termFee} termCount={plan?.termCount} /></div></div> : <div className="space-y-4"><PlanningCell yearId={year.id} classId={item.id} className={item.name} field="seatCapacity" value={plan?.seatCapacity} admin={admin} /><div className="grid grid-cols-4 gap-2 text-center text-xs text-muted-foreground"><span><b className="block text-base text-foreground">{count.admitted}</b>Admitted</span><span><b className="block text-base text-foreground">{count.reserved ?? 0}</b>Reserved</span><span><b className="block text-base text-foreground">{count.pending}</b>Pending</span><span><b className="block text-base text-foreground">{seats.available ?? "—"}</b>Available</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${plan?.seatCapacity ? Math.min(100, Math.round((count.admitted + (count.reserved ?? 0)) / plan.seatCapacity * 100)) : 0}%` }} /></div>{admin && <Button type="button" size="sm" variant="outline" className="w-full" disabled={busy || plan?.seatCapacity === undefined} onClick={() => void save({ yearId: year.id, classId: item.id, enforceCapacity: !plan?.enforceCapacity })}>{plan?.enforceCapacity ? "Disable capacity limit" : "Enforce capacity limit"}</Button>}</div>}
          </article>;
        })}</div>
        <div className="hidden overflow-x-auto rounded-2xl border border-border/60 lg:block"><Table><TableHeader><TableRow className="bg-muted/35"><TableHead>Class</TableHead>{mode === "fees" ? <><TableHead>Term fee</TableHead><TableHead>Terms / year</TableHead><TableHead className="text-right">Annual fee</TableHead></> : <><TableHead>Capacity</TableHead><TableHead>Admitted</TableHead><TableHead>Reserved</TableHead><TableHead>Pending</TableHead><TableHead>Available</TableHead><TableHead>Limit</TableHead></>}</TableRow></TableHeader><TableBody>{classes.map((item) => {
          const plan = year.planning[item.id]; const count = counts[`${year.id}:${item.id}`] ?? { admitted: 0, pending: 0, reserved: 0 }; const seats = seatSummary(plan?.seatCapacity, count.reserved ?? 0, count.admitted); const yearlyFee = annualFee(plan?.termFee, plan?.termCount);
          return <TableRow key={`${year.id}:${item.id}`} className="transition-colors hover:bg-primary/[0.025]"><TableCell><p className="font-bold">{item.name}</p><p className="text-xs text-muted-foreground">{mode === "fees" ? yearlyFee !== undefined ? "Fee configured" : "Needs configuration" : plan?.enforceCapacity ? "Limit enforced" : "Planning only"}</p></TableCell>{mode === "fees" ? <><TableCell><PlanningCell yearId={year.id} classId={item.id} className={item.name} field="termFee" value={plan?.termFee} admin={admin} /></TableCell><TableCell><PlanningCell yearId={year.id} classId={item.id} className={item.name} field="termCount" value={plan?.termCount ?? DEFAULT_ADMISSION_TERM_COUNT} admin={admin} /></TableCell><TableCell><AnnualFeeDisplay termFee={plan?.termFee} termCount={plan?.termCount} compact /></TableCell></> : <><TableCell><PlanningCell yearId={year.id} classId={item.id} className={item.name} field="seatCapacity" value={plan?.seatCapacity} admin={admin} /></TableCell><TableCell>{count.admitted}</TableCell><TableCell>{count.reserved ?? 0}</TableCell><TableCell>{count.pending}</TableCell><TableCell className="font-bold">{seats.available ?? "—"}</TableCell><TableCell>{admin ? <Button type="button" size="sm" variant="outline" disabled={busy || plan?.seatCapacity === undefined} onClick={() => void save({ yearId: year.id, classId: item.id, enforceCapacity: !plan?.enforceCapacity })}>{plan?.enforceCapacity ? "Enforced · disable" : "Planning · enforce"}</Button> : plan?.enforceCapacity ? "Enforced" : "Planning"}</TableCell></>}</TableRow>;
        })}</TableBody></Table></div>
      </> : null}
    </AdmissionPanel>
  </div>;
}

export function PublicEnquirySetting({ years }: { years: Year[] }) {
  const { busy, save } = usePlanningSave();
  return <AdmissionPanel title="Parent enquiry portal" icon={Globe}><p className="text-sm text-muted-foreground">Disabled by default. Enable only after school approval. The public form uses consent and server rate limiting.</p>{years.map((year) => <div key={year.id} className="flex items-center justify-between gap-3"><div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{year.name}</span><Badge variant={year.publicEnabled ? "success" : "outline"} className={year.publicEnabled ? "dark:text-emerald-300" : undefined}>{year.publicEnabled ? "Enabled" : "Disabled"}</Badge></div><Button size="sm" disabled={busy} onClick={() => void save({ yearId: year.id, publicEnabled: !year.publicEnabled })}>{year.publicEnabled ? "Disable" : "Enable"}</Button></div>)}</AdmissionPanel>;
}

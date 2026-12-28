"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Armchair, Calculator, CheckCircle2, CircleAlert, Clock3, Equal, Gauge, Globe, IndianRupee, Lock, Users, WalletCards, X } from "lucide-react";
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
  const dirty = draft !== original;
  const label = field === "termFee" ? "Term fee" : field === "termCount" ? "Terms per year" : "Seat capacity";
  const widthClass = field === "termCount" ? "w-16" : field === "seatCapacity" ? "w-24" : "w-28";
  if (!admin) return <span className="font-semibold tabular-nums">{value ?? "—"}</span>;
  return <form className="inline-flex items-center gap-1.5" onSubmit={(event) => { event.preventDefault(); void save({ yearId, classId, field, value: draft === "" ? null : Number(draft) }); }}>
    <div className={`relative ${widthClass}`}>
      {field === "termFee" && <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">₹</span>}
      <Input aria-label={`${label} for ${className}`} className={`h-8 rounded-lg bg-card text-right text-xs font-semibold tabular-nums ${field === "termFee" ? "pl-6 pr-2" : "px-2.5"}`} type="number" inputMode="numeric" min={field === "termCount" ? 1 : 0} max={field === "termCount" ? 12 : field === "seatCapacity" ? 100000 : 100000000} value={draft} onChange={(event) => setDraft(event.target.value)} />
    </div>
    <Button size="sm" variant={dirty ? "default" : "outline"} className={`h-8 rounded-lg px-2.5 text-xs font-semibold ${dirty ? "" : "text-muted-foreground"}`} type="submit" disabled={busy || !dirty}>{busy ? "…" : "Save"}</Button>
  </form>;
}

function AnnualFeeDisplay({ termFee, termCount, compact = false }: { termFee: number | undefined; termCount: number | undefined; compact?: boolean }) {
  const terms = termCount ?? DEFAULT_ADMISSION_TERM_COUNT;
  const total = annualFee(termFee, terms);
  return <div className={compact ? "text-right" : "rounded-xl border border-primary/15 bg-primary/[0.045] px-3 py-2"}>
    <p className="text-sm font-black tabular-nums tracking-tight text-foreground">{total === undefined ? "—" : money.format(total)}</p>
    {termFee !== undefined && <p className="mt-0.5 text-[10px] font-semibold text-muted-foreground tabular-nums">{money.format(termFee)} × {terms} terms</p>}
  </div>;
}

function Metric({ icon: Icon, label, value, helper, tone = "primary" }: { icon: typeof CheckCircle2; label: string; value: string; helper: string; tone?: "primary" | "success" | "warning" }) {
  const iconTone =
    tone === "success"
      ? "bg-emerald-500/12 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400"
      : tone === "warning"
        ? "bg-amber-500/12 text-amber-600 ring-amber-500/20 dark:text-amber-400"
        : "bg-primary/10 text-primary ring-primary/15";
  return <div className="flex items-center gap-3 rounded-2xl border border-border/80 bg-card px-3.5 py-3 shadow-xs">
    <div className={`grid size-9 shrink-0 place-items-center rounded-xl ring-1 ${iconTone}`}>
      <Icon className="size-4" />
    </div>
    <div className="min-w-0">
      <p className="text-xl font-black leading-tight tracking-tight tabular-nums text-foreground">{value}</p>
      <p className="truncate text-[11px] font-medium text-muted-foreground" title={`${label} — ${helper}`}>{label}</p>
    </div>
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

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card px-4 py-3 shadow-xs">
      <div className="flex items-center gap-2.5">
        <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15">
          {mode === "fees" ? <WalletCards className="size-4" /> : <Armchair className="size-4" />}
        </div>
        <p className="text-xs font-medium text-muted-foreground sm:text-sm">
          {mode === "fees"
            ? "Set the fee for one term and terms per year to calculate annual quotes."
            : "Compare class targets with admitted, reserved, and pending applicants."}
        </p>
      </div>
      <div className="w-full shrink-0 sm:w-auto sm:min-w-36">
        <AdmissionSelect label="Academic year" options={years} value={yearId} onChange={setYearId} className="h-9 w-full rounded-xl bg-card text-xs font-semibold sm:w-auto" />
      </div>
    </div>

    <section aria-label="Planning summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric icon={CheckCircle2} label="Configured" value={`${summary.configured}/${classes.length}`} helper={`${readiness}% of classes are ready`} tone={readiness === 100 ? "success" : "warning"} />
      {mode === "fees" ? <><Metric icon={IndianRupee} label="Annual fees" value={money.format(summary.total)} helper="Total across configured classes" /><Metric icon={Calculator} label="Average annual fee" value={money.format(summary.configured ? Math.round(summary.total / summary.configured) : 0)} helper="Per configured class" /><Metric icon={year?.publicEnabled ? Globe : Lock} label="Parent portal" value={year?.publicEnabled ? "Live" : "Private"} helper={year?.publicEnabled ? "Enquiries are enabled" : "Not open to parents"} tone={year?.publicEnabled ? "success" : "warning"} /></> : <><Metric icon={Users} label="Seat target" value={String(summary.total)} helper={`${occupied} admitted or reserved`} /><Metric icon={Gauge} label="Utilization" value={`${utilization}%`} helper={`${Math.max(0, summary.total - occupied)} planned seats available`} tone={utilization >= 90 ? "warning" : "success"} /><Metric icon={Clock3} label="In pipeline" value={String(summary.pending)} helper="Applications awaiting a decision" /></>}
    </section>

    <AdmissionPanel title={mode === "fees" ? "Class-wise fee structure" : "Class-wise seat capacity"} description={mode === "fees" ? "Configure one term amount; SchoolDB calculates the full-year quote." : "Capacity enforcement is controlled separately for every class."} icon={mode === "fees" ? IndianRupee : Users} action={mode === "fees" && year && classes.length > 0 ? <div className="inline-flex items-center gap-1.5 rounded-xl border border-primary/15 bg-primary/[0.04] px-3 py-1.5 text-[11px] font-bold text-foreground"><Calculator className="size-3.5 text-primary" /><span>Term fee</span><X className="size-3 text-primary" /><span>Terms</span><Equal className="size-3 text-primary" /><span>Annual fee</span></div> : undefined}>
      {!years.length ? <div className="rounded-2xl border border-dashed border-border p-8 text-center"><CircleAlert className="mx-auto size-6 text-muted-foreground" /><p className="mt-3 font-semibold">No admission year is enabled</p><p className="mt-1 text-sm text-muted-foreground">Enable an academic year in Admission Settings to begin planning.</p></div> : !classes.length ? <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Add classes in Academic Setup before configuring admissions.</p> : year ? <>
        <div className="grid gap-3 lg:hidden">{classes.map((item) => {
          const plan = year.planning[item.id]; const count = counts[`${year.id}:${item.id}`] ?? { admitted: 0, pending: 0, reserved: 0 }; const seats = seatSummary(plan?.seatCapacity, count.reserved ?? 0, count.admitted); const yearlyFee = annualFee(plan?.termFee, plan?.termCount);
          return <article key={`${year.id}:${item.id}`} className="rounded-2xl border border-border/70 bg-muted/15 p-4"><div className="mb-3 flex items-center justify-between gap-3"><h3 className="font-bold">{item.name}</h3>{mode === "fees" ? <Badge variant={yearlyFee !== undefined ? "success" : "outline"}>{yearlyFee !== undefined ? money.format(yearlyFee) : "Not configured"}</Badge> : <Badge variant={plan?.enforceCapacity ? "success" : "outline"}>{plan?.enforceCapacity ? "Limit enforced" : "Planning only"}</Badge>}</div>
            {mode === "fees" ? <div className="grid gap-3 sm:grid-cols-3"><div className="space-y-1.5 text-xs font-semibold text-muted-foreground">Term fee<PlanningCell yearId={year.id} classId={item.id} className={item.name} field="termFee" value={plan?.termFee} admin={admin} /></div><div className="space-y-1.5 text-xs font-semibold text-muted-foreground">Terms per year<PlanningCell yearId={year.id} classId={item.id} className={item.name} field="termCount" value={plan?.termCount ?? DEFAULT_ADMISSION_TERM_COUNT} admin={admin} /></div><div className="space-y-1.5 text-xs font-semibold text-muted-foreground">Calculated annual fee<AnnualFeeDisplay termFee={plan?.termFee} termCount={plan?.termCount} /></div></div> : <div className="space-y-3"><PlanningCell yearId={year.id} classId={item.id} className={item.name} field="seatCapacity" value={plan?.seatCapacity} admin={admin} /><div className="grid grid-cols-4 gap-2 text-center text-xs text-muted-foreground"><span><b className="block text-base tabular-nums text-foreground">{count.admitted}</b>Admitted</span><span><b className="block text-base tabular-nums text-foreground">{count.reserved ?? 0}</b>Reserved</span><span><b className="block text-base tabular-nums text-foreground">{count.pending}</b>Pending</span><span><b className="block text-base tabular-nums text-foreground">{seats.available ?? "—"}</b>Available</span></div><div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${plan?.seatCapacity ? Math.min(100, Math.round((count.admitted + (count.reserved ?? 0)) / plan.seatCapacity * 100)) : 0}%` }} /></div>{admin && <Button type="button" size="sm" variant={plan?.enforceCapacity ? "default" : "outline"} className="h-8 w-full rounded-lg text-xs" disabled={busy || plan?.seatCapacity === undefined} onClick={() => void save({ yearId: year.id, classId: item.id, enforceCapacity: !plan?.enforceCapacity })}>{plan?.enforceCapacity ? "Enforced · disable" : "Planning · enforce"}</Button>}</div>}
          </article>;
        })}</div>
        <div className="hidden overflow-x-auto rounded-xl border border-border/70 lg:block"><Table><TableHeader><TableRow className="bg-muted/35"><TableHead className="min-w-36">Class</TableHead>{mode === "fees" ? <><TableHead>Term fee</TableHead><TableHead>Terms / year</TableHead><TableHead className="text-right">Annual fee</TableHead></> : <><TableHead>Capacity</TableHead><TableHead className="text-right">Admitted</TableHead><TableHead className="text-right">Reserved</TableHead><TableHead className="text-right">Pending</TableHead><TableHead className="text-right">Available</TableHead><TableHead className="text-right">Limit</TableHead></>}</TableRow></TableHeader><TableBody>{classes.map((item) => {
          const plan = year.planning[item.id]; const count = counts[`${year.id}:${item.id}`] ?? { admitted: 0, pending: 0, reserved: 0 }; const seats = seatSummary(plan?.seatCapacity, count.reserved ?? 0, count.admitted); const yearlyFee = annualFee(plan?.termFee, plan?.termCount); const rowOccupied = count.admitted + (count.reserved ?? 0); const rowPct = plan?.seatCapacity ? Math.min(100, Math.round((rowOccupied / plan.seatCapacity) * 100)) : 0;
          return <TableRow key={`${year.id}:${item.id}`} className="transition-colors hover:bg-primary/[0.025]"><TableCell><p className="text-sm font-bold text-foreground">{item.name}</p><p className="text-[11px] text-muted-foreground">{mode === "fees" ? yearlyFee !== undefined ? "Fee configured" : "Needs configuration" : plan?.enforceCapacity ? "Limit enforced" : "Planning only"}</p></TableCell>{mode === "fees" ? <><TableCell><PlanningCell yearId={year.id} classId={item.id} className={item.name} field="termFee" value={plan?.termFee} admin={admin} /></TableCell><TableCell><PlanningCell yearId={year.id} classId={item.id} className={item.name} field="termCount" value={plan?.termCount ?? DEFAULT_ADMISSION_TERM_COUNT} admin={admin} /></TableCell><TableCell><AnnualFeeDisplay termFee={plan?.termFee} termCount={plan?.termCount} compact /></TableCell></> : <><TableCell><PlanningCell yearId={year.id} classId={item.id} className={item.name} field="seatCapacity" value={plan?.seatCapacity} admin={admin} /></TableCell><TableCell className="text-right text-sm tabular-nums">{count.admitted}</TableCell><TableCell className="text-right text-sm tabular-nums">{count.reserved ?? 0}</TableCell><TableCell className="text-right text-sm tabular-nums">{count.pending}</TableCell><TableCell className="text-right"><p className="text-sm font-bold tabular-nums text-foreground">{seats.available ?? "—"}</p>{plan?.seatCapacity ? <div className="ml-auto mt-1 h-1 w-14 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${rowPct}%` }} /></div> : null}</TableCell><TableCell className="text-right">{admin ? <Button type="button" size="sm" variant={plan?.enforceCapacity ? "secondary" : "outline"} className={`h-7 rounded-full px-3 text-[11px] font-semibold ${plan?.enforceCapacity ? "bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300" : "bg-card text-muted-foreground"}`} disabled={busy || plan?.seatCapacity === undefined} onClick={() => void save({ yearId: year.id, classId: item.id, enforceCapacity: !plan?.enforceCapacity })}>{plan?.enforceCapacity ? "Enforced" : "Planning · enforce"}</Button> : plan?.enforceCapacity ? <Badge variant="success">Enforced</Badge> : <Badge variant="outline">Planning</Badge>}</TableCell></>}</TableRow>;
        })}</TableBody></Table></div>
      </> : null}
    </AdmissionPanel>
  </div>;
}

export function PublicEnquirySetting({ years }: { years: Year[] }) {
  const { busy, save } = usePlanningSave();
  return <AdmissionPanel title="Parent enquiry portal" icon={Globe}><p className="text-sm text-muted-foreground">Disabled by default. Enable only after school approval. The public form uses consent and server rate limiting.</p>{years.map((year) => <div key={year.id} className="flex items-center justify-between gap-3"><div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{year.name}</span><Badge variant={year.publicEnabled ? "success" : "outline"} className={year.publicEnabled ? "dark:text-emerald-300" : undefined}>{year.publicEnabled ? "Enabled" : "Disabled"}</Badge></div><Button size="sm" disabled={busy} onClick={() => void save({ yearId: year.id, publicEnabled: !year.publicEnabled })}>{year.publicEnabled ? "Disable" : "Enable"}</Button></div>)}</AdmissionPanel>;
}

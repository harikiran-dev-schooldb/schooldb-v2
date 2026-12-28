"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Armchair, Calculator, CheckCircle2, CircleAlert, Clock3, Equal, Gauge, Globe, IndianRupee, Lock, Plus, Trash2, Users, WalletCards } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AdmissionClassChoice, AdmissionYearChoice } from "./AdmissionCalculator";
import { DEFAULT_ADMISSION_TERM_COUNT, MAX_ADMISSION_OTHER_FEES, annualFee, firstYearTotal, otherFeesTotal, type AdmissionOtherFee, type ClassPlanning } from "./planning-policy";
import { AdmissionPanel, AdmissionSelect } from "./AdmissionWorkspaceUI";
import { seatSummary } from "./pipeline-policy";

type Year = AdmissionYearChoice & { publicEnabled: boolean };
type Field = "termFee" | "termCount" | "admissionFee" | "seatCapacity";
type Counts = Record<string, { admitted: number; pending: number; reserved?: number }>;
const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

function usePlanningSave() {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function save(body: object): Promise<boolean> {
    setBusy(true);
    try {
      const response = await fetch("/api/v1/admissions/planning", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw Error(payload.message || "Save failed.");
      toast.success("Admission plan updated");
      router.refresh();
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Save failed.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, save };
}

function PlanningCell({ yearId, classId, className, field, value, admin }: { yearId: string; classId: string; className: string; field: Field; value: number | undefined; admin: boolean }) {
  const [draft, setDraft] = useState(value === undefined ? "" : String(value));
  const { busy, save } = usePlanningSave();
  const original = value === undefined ? "" : String(value);
  const dirty = draft !== original;
  const label = field === "termFee" ? "Term fee" : field === "admissionFee" ? "Admission fee" : field === "termCount" ? "Terms per year" : "Seat capacity";
  const isMoney = field === "termFee" || field === "admissionFee";
  const widthClass = field === "termCount" ? "w-14" : field === "seatCapacity" ? "w-20" : "w-24";
  if (!admin) return <span className="font-semibold tabular-nums">{value === undefined ? "—" : isMoney ? money.format(value) : value}</span>;
  return <form className="inline-flex items-center gap-1.5" onSubmit={(event) => { event.preventDefault(); void save({ yearId, classId, field, value: draft === "" ? null : Number(draft) }); }}>
    <div className={`relative ${widthClass}`}>
      {isMoney && <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-muted-foreground">₹</span>}
      <Input aria-label={`${label} for ${className}`} placeholder={field === "admissionFee" ? "0" : undefined} className={`h-8 rounded-lg bg-card text-right text-xs font-semibold tabular-nums ${isMoney ? "pl-5 pr-2" : "px-2"}`} type="number" inputMode="numeric" min={field === "termCount" ? 1 : 0} max={field === "termCount" ? 12 : field === "seatCapacity" ? 100000 : 100000000} value={draft} onChange={(event) => setDraft(event.target.value)} />
    </div>
    <Button size="sm" variant={dirty ? "default" : "outline"} className={`h-8 rounded-lg px-2 text-[11px] font-semibold ${dirty ? "" : "text-muted-foreground"}`} type="submit" disabled={busy || !dirty}>{busy ? "…" : "Save"}</Button>
  </form>;
}

function OtherFeesEditor({ yearId, classId, className, otherFees, admin }: { yearId: string; classId: string; className: string; otherFees: AdmissionOtherFee[] | undefined; admin: boolean }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<{ label: string; amount: string }[]>([]);
  const { busy, save } = usePlanningSave();
  const total = otherFeesTotal(otherFees);
  const count = otherFees?.length ?? 0;

  function openDialog(nextOpen: boolean) {
    if (nextOpen) {
      setRows(count ? otherFees!.map((item) => ({ label: item.label, amount: String(item.amount) })) : [{ label: "", amount: "" }]);
    }
    setOpen(nextOpen);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const cleaned = rows
      .map((row) => ({ label: row.label.trim(), amount: row.amount === "" ? NaN : Number(row.amount) }))
      .filter((row) => row.label || Number.isFinite(row.amount));
    for (const row of cleaned) {
      if (!row.label) { toast.error("Enter a name for each fee item."); return; }
      if (!Number.isInteger(row.amount) || row.amount < 0 || row.amount > 100000000) { toast.error(`Enter a valid amount for ${row.label}.`); return; }
    }
    const ok = await save({ yearId, classId, otherFees: cleaned });
    if (ok) setOpen(false);
  }

  const draftTotal = rows.reduce((sum, row) => sum + (Number.isFinite(Number(row.amount)) && row.amount !== "" ? Math.max(0, Number(row.amount)) : 0), 0);

  if (!admin) {
    return count ? (
      <span className="inline-flex flex-col items-start text-xs">
        <span className="font-semibold tabular-nums text-foreground">{money.format(total)}</span>
        <span className="text-[10px] text-muted-foreground">{otherFees!.map((item) => item.label).join(", ")}</span>
      </span>
    ) : <span className="text-xs text-muted-foreground">—</span>;
  }

  return (
    <Dialog open={open} onOpenChange={openDialog}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant={count ? "secondary" : "outline"} className="h-8 gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold tabular-nums">
          {count ? (
            <>
              <span>{money.format(total)}</span>
              <span className="rounded-full bg-background/80 px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">{count}</span>
            </>
          ) : (
            <>
              <Plus className="size-3" /> Add
            </>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg rounded-2xl border-border/80 bg-card p-0">
        <DialogHeader className="border-b border-border/60 px-5 py-4">
          <DialogTitle className="text-base font-bold">Other admission fees · {className}</DialogTitle>
          <DialogDescription className="text-xs">
            Optional quote items for the admission process only (e.g. Registration, Caution deposit, Books &amp; uniform, Development fee). Not billed automatically.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => void submit(event)} className="space-y-3 p-5">
          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {rows.map((row, index) => (
              <div key={index} className="flex items-center gap-2">
                <Input
                  aria-label={`Fee label ${index + 1}`}
                  placeholder="e.g. Books & uniform"
                  maxLength={60}
                  value={row.label}
                  onChange={(event) => setRows((current) => current.map((item, i) => i === index ? { ...item, label: event.target.value } : item))}
                  className="h-9 flex-1 rounded-lg bg-card text-xs"
                />
                <div className="relative w-28 shrink-0">
                  <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">₹</span>
                  <Input
                    aria-label={`Fee amount ${index + 1}`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={100000000}
                    placeholder="0"
                    value={row.amount}
                    onChange={(event) => setRows((current) => current.map((item, i) => i === index ? { ...item, amount: event.target.value } : item))}
                    className="h-9 rounded-lg bg-card pl-6 pr-2 text-right text-xs font-semibold tabular-nums"
                  />
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label="Remove fee item"
                  className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                  onClick={() => setRows((current) => current.filter((_, i) => i !== index))}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={rows.length >= MAX_ADMISSION_OTHER_FEES}
              onClick={() => setRows((current) => [...current, { label: "", amount: "" }])}
              className="h-8 rounded-lg text-xs"
            >
              <Plus className="size-3.5" /> Add item
            </Button>
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground">
                Total: <strong className="tabular-nums text-foreground">{money.format(draftTotal)}</strong>
              </span>
              <Button type="submit" size="sm" disabled={busy} className="h-8 rounded-lg px-4 text-xs font-semibold">
                {busy ? "Saving…" : "Save"}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AnnualFeeDisplay({ plan, compact = false }: { plan: ClassPlanning | undefined; compact?: boolean }) {
  const terms = plan?.termCount ?? DEFAULT_ADMISSION_TERM_COUNT;
  const tuition = annualFee(plan?.termFee, terms);
  const admission = plan?.admissionFee ?? 0;
  const extras = otherFeesTotal(plan?.otherFees);
  const total = firstYearTotal(plan);
  const hasExtras = plan?.admissionFee !== undefined || (plan?.otherFees?.length ?? 0) > 0;
  const breakdownParts: string[] = [];
  if (tuition !== undefined) breakdownParts.push(hasExtras ? `Tuition ${money.format(tuition)}` : `${money.format(plan!.termFee!)} × ${terms} terms`);
  if (admission > 0 || plan?.admissionFee !== undefined) breakdownParts.push(`Adm ${money.format(admission)}`);
  if (extras > 0) breakdownParts.push(`Other ${money.format(extras)}`);
  return <div className={compact ? "text-right" : "rounded-xl border border-primary/15 bg-primary/[0.045] px-3 py-2"}>
    <p className="text-sm font-black tabular-nums tracking-tight text-foreground">{total === undefined ? "—" : money.format(total)}</p>
    {breakdownParts.length > 0 && <p className="mt-0.5 text-[10px] font-semibold text-muted-foreground tabular-nums">{breakdownParts.join(" + ")}</p>}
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
      const configured = mode === "fees" ? firstYearTotal(plan) !== undefined : plan?.seatCapacity !== undefined;
      return { configured: result.configured + (configured ? 1 : 0), total: result.total + (mode === "fees" ? firstYearTotal(plan) ?? 0 : plan?.seatCapacity ?? 0), admitted: result.admitted + count.admitted, reserved: result.reserved + (count.reserved ?? 0), pending: result.pending + count.pending };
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
            ? "Set tuition per term plus optional one-time admission and other fees for enquiry quotes."
            : "Compare class targets with admitted, reserved, and pending applicants."}
        </p>
      </div>
      <div className="w-full shrink-0 sm:w-auto sm:min-w-36">
        <AdmissionSelect label="Academic year" options={years} value={yearId} onChange={setYearId} className="h-9 w-full rounded-xl bg-card text-xs font-semibold sm:w-auto" />
      </div>
    </div>

    <section aria-label="Planning summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric icon={CheckCircle2} label="Configured" value={`${summary.configured}/${classes.length}`} helper={`${readiness}% of classes are ready`} tone={readiness === 100 ? "success" : "warning"} />
      {mode === "fees" ? <><Metric icon={IndianRupee} label="Year 1 quote total" value={money.format(summary.total)} helper="Tuition + admission + other fees across configured classes" /><Metric icon={Calculator} label="Avg. Year 1 / class" value={money.format(summary.configured ? Math.round(summary.total / summary.configured) : 0)} helper="Average first-year quote per configured class" /><Metric icon={year?.publicEnabled ? Globe : Lock} label="Parent portal" value={year?.publicEnabled ? "Live" : "Private"} helper={year?.publicEnabled ? "Enquiries are enabled" : "Not open to parents"} tone={year?.publicEnabled ? "success" : "warning"} /></> : <><Metric icon={Users} label="Seat target" value={String(summary.total)} helper={`${occupied} admitted or reserved`} /><Metric icon={Gauge} label="Utilization" value={`${utilization}%`} helper={`${Math.max(0, summary.total - occupied)} planned seats available`} tone={utilization >= 90 ? "warning" : "success"} /><Metric icon={Clock3} label="In pipeline" value={String(summary.pending)} helper="Applications awaiting a decision" /></>}
    </section>

    <AdmissionPanel title={mode === "fees" ? "Class-wise fee structure" : "Class-wise seat capacity"} description={mode === "fees" ? "Admission quotes only — separate from ERP billing fee plans." : "Capacity enforcement is controlled separately for every class."} icon={mode === "fees" ? IndianRupee : Users} action={mode === "fees" && year && classes.length > 0 ? <div className="inline-flex items-center gap-1.5 rounded-xl border border-primary/15 bg-primary/[0.04] px-3 py-1.5 text-[11px] font-bold text-foreground"><Calculator className="size-3.5 text-primary" /><span>Tuition</span><Plus className="size-3 text-primary" /><span>Admission</span><Plus className="size-3 text-primary" /><span>Other</span><Equal className="size-3 text-primary" /><span>Year 1</span></div> : undefined}>
      {!years.length ? <div className="rounded-2xl border border-dashed border-border p-8 text-center"><CircleAlert className="mx-auto size-6 text-muted-foreground" /><p className="mt-3 font-semibold">No admission year is enabled</p><p className="mt-1 text-sm text-muted-foreground">Enable an academic year in Admission Settings to begin planning.</p></div> : !classes.length ? <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Add classes in Academic Setup before configuring admissions.</p> : year ? <>
        <div className="grid gap-3 lg:hidden">{classes.map((item) => {
          const plan = year.planning[item.id]; const count = counts[`${year.id}:${item.id}`] ?? { admitted: 0, pending: 0, reserved: 0 }; const seats = seatSummary(plan?.seatCapacity, count.reserved ?? 0, count.admitted); const yearlyFee = firstYearTotal(plan);
          return <article key={`${year.id}:${item.id}`} className="rounded-2xl border border-border/70 bg-muted/15 p-4"><div className="mb-3 flex items-center justify-between gap-3"><h3 className="font-bold">{item.name}</h3>{mode === "fees" ? <Badge variant={yearlyFee !== undefined ? "success" : "outline"}>{yearlyFee !== undefined ? money.format(yearlyFee) : "Not configured"}</Badge> : <Badge variant={plan?.enforceCapacity ? "success" : "outline"}>{plan?.enforceCapacity ? "Limit enforced" : "Planning only"}</Badge>}</div>
            {mode === "fees" ? <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1.5 text-xs font-semibold text-muted-foreground">Term fee<PlanningCell yearId={year.id} classId={item.id} className={item.name} field="termFee" value={plan?.termFee} admin={admin} /></div><div className="space-y-1.5 text-xs font-semibold text-muted-foreground">Terms per year<PlanningCell yearId={year.id} classId={item.id} className={item.name} field="termCount" value={plan?.termCount ?? DEFAULT_ADMISSION_TERM_COUNT} admin={admin} /></div><div className="space-y-1.5 text-xs font-semibold text-muted-foreground">Admission fee (one-time)<PlanningCell yearId={year.id} classId={item.id} className={item.name} field="admissionFee" value={plan?.admissionFee} admin={admin} /></div><div className="space-y-1.5 text-xs font-semibold text-muted-foreground">Other fees<div><OtherFeesEditor yearId={year.id} classId={item.id} className={item.name} otherFees={plan?.otherFees} admin={admin} /></div></div><div className="space-y-1.5 text-xs font-semibold text-muted-foreground sm:col-span-2">First-year quote<AnnualFeeDisplay plan={plan} /></div></div> : <div className="space-y-3"><PlanningCell yearId={year.id} classId={item.id} className={item.name} field="seatCapacity" value={plan?.seatCapacity} admin={admin} /><div className="grid grid-cols-4 gap-2 text-center text-xs text-muted-foreground"><span><b className="block text-base tabular-nums text-foreground">{count.admitted}</b>Admitted</span><span><b className="block text-base tabular-nums text-foreground">{count.reserved ?? 0}</b>Reserved</span><span><b className="block text-base tabular-nums text-foreground">{count.pending}</b>Pending</span><span><b className="block text-base tabular-nums text-foreground">{seats.available ?? "—"}</b>Available</span></div><div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${plan?.seatCapacity ? Math.min(100, Math.round((count.admitted + (count.reserved ?? 0)) / plan.seatCapacity * 100)) : 0}%` }} /></div>{admin && <Button type="button" size="sm" variant={plan?.enforceCapacity ? "default" : "outline"} className="h-8 w-full rounded-lg text-xs" disabled={busy || plan?.seatCapacity === undefined} onClick={() => void save({ yearId: year.id, classId: item.id, enforceCapacity: !plan?.enforceCapacity })}>{plan?.enforceCapacity ? "Enforced · disable" : "Planning · enforce"}</Button>}</div>}
          </article>;
        })}</div>
        <div className="hidden overflow-x-auto rounded-xl border border-border/70 lg:block"><Table><TableHeader><TableRow className="bg-muted/35"><TableHead className="min-w-28">Class</TableHead>{mode === "fees" ? <><TableHead>Term fee</TableHead><TableHead>Terms / yr</TableHead><TableHead>Admission fee</TableHead><TableHead>Other fees</TableHead><TableHead className="text-right">Year 1 quote</TableHead></> : <><TableHead>Capacity</TableHead><TableHead className="text-right">Admitted</TableHead><TableHead className="text-right">Reserved</TableHead><TableHead className="text-right">Pending</TableHead><TableHead className="text-right">Available</TableHead><TableHead className="text-right">Limit</TableHead></>}</TableRow></TableHeader><TableBody>{classes.map((item) => {
          const plan = year.planning[item.id]; const count = counts[`${year.id}:${item.id}`] ?? { admitted: 0, pending: 0, reserved: 0 }; const seats = seatSummary(plan?.seatCapacity, count.reserved ?? 0, count.admitted); const yearlyFee = firstYearTotal(plan); const rowOccupied = count.admitted + (count.reserved ?? 0); const rowPct = plan?.seatCapacity ? Math.min(100, Math.round((rowOccupied / plan.seatCapacity) * 100)) : 0;
          return <TableRow key={`${year.id}:${item.id}`} className="transition-colors hover:bg-primary/[0.025]"><TableCell><p className="text-sm font-bold text-foreground">{item.name}</p><p className="text-[11px] text-muted-foreground">{mode === "fees" ? yearlyFee !== undefined ? "Fee configured" : "Needs configuration" : plan?.enforceCapacity ? "Limit enforced" : "Planning only"}</p></TableCell>{mode === "fees" ? <><TableCell><PlanningCell yearId={year.id} classId={item.id} className={item.name} field="termFee" value={plan?.termFee} admin={admin} /></TableCell><TableCell><PlanningCell yearId={year.id} classId={item.id} className={item.name} field="termCount" value={plan?.termCount ?? DEFAULT_ADMISSION_TERM_COUNT} admin={admin} /></TableCell><TableCell><PlanningCell yearId={year.id} classId={item.id} className={item.name} field="admissionFee" value={plan?.admissionFee} admin={admin} /></TableCell><TableCell><OtherFeesEditor yearId={year.id} classId={item.id} className={item.name} otherFees={plan?.otherFees} admin={admin} /></TableCell><TableCell><AnnualFeeDisplay plan={plan} compact /></TableCell></> : <><TableCell><PlanningCell yearId={year.id} classId={item.id} className={item.name} field="seatCapacity" value={plan?.seatCapacity} admin={admin} /></TableCell><TableCell className="text-right text-sm tabular-nums">{count.admitted}</TableCell><TableCell className="text-right text-sm tabular-nums">{count.reserved ?? 0}</TableCell><TableCell className="text-right text-sm tabular-nums">{count.pending}</TableCell><TableCell className="text-right"><p className="text-sm font-bold tabular-nums text-foreground">{seats.available ?? "—"}</p>{plan?.seatCapacity ? <div className="ml-auto mt-1 h-1 w-14 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${rowPct}%` }} /></div> : null}</TableCell><TableCell className="text-right">{admin ? <Button type="button" size="sm" variant={plan?.enforceCapacity ? "secondary" : "outline"} className={`h-7 rounded-full px-3 text-[11px] font-semibold ${plan?.enforceCapacity ? "bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300" : "bg-card text-muted-foreground"}`} disabled={busy || plan?.seatCapacity === undefined} onClick={() => void save({ yearId: year.id, classId: item.id, enforceCapacity: !plan?.enforceCapacity })}>{plan?.enforceCapacity ? "Enforced" : "Planning · enforce"}</Button> : plan?.enforceCapacity ? <Badge variant="success">Enforced</Badge> : <Badge variant="outline">Planning</Badge>}</TableCell></>}</TableRow>;
        })}</TableBody></Table></div>
      </> : null}
    </AdmissionPanel>
  </div>;
}

export function PublicEnquirySetting({ years }: { years: Year[] }) {
  const { busy, save } = usePlanningSave();
  return <AdmissionPanel title="Parent enquiry portal" icon={Globe}><p className="text-sm text-muted-foreground">Disabled by default. Enable only after school approval. The public form uses consent and server rate limiting.</p>{years.map((year) => <div key={year.id} className="flex items-center justify-between gap-3"><div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{year.name}</span><Badge variant={year.publicEnabled ? "success" : "outline"} className={year.publicEnabled ? "dark:text-emerald-300" : undefined}>{year.publicEnabled ? "Enabled" : "Disabled"}</Badge></div><Button size="sm" disabled={busy} onClick={() => void save({ yearId: year.id, publicEnabled: !year.publicEnabled })}>{year.publicEnabled ? "Disable" : "Enable"}</Button></div>)}</AdmissionPanel>;
}

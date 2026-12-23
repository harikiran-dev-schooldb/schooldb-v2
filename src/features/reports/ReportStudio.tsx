"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, CalendarClock, ClipboardCheck, Download, FileSpreadsheet, LoaderCircle, Printer, Save, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AcademicYearSelect } from "@/components/common/select/AcademicYearSelect";
import { ClassSelect } from "@/components/common/select/ClassSelect";
import { SectionSelect } from "@/components/common/select/SectionSelect";
import { StrategicWorkflowUpdateForm } from "@/features/strategic-workflows/StrategicWorkflowUpdateForm";
import { createStudioReview, deleteStudioReport, exportStudioReport, interpretStudioRequest, loadStudioWorkspace, previewStudioReport, recordStudioOutcome, saveStudioReport, downloadStudioCsv, auditStudioPrint } from "./studio-actions";
import { STUDIO_CATALOG, defaultStudioColumns, type StudioConfig, type StudioKind, type StudioSchedule, type StudioRow } from "./studio-core";
import type { StudioResult } from "./studio.service";

type Workspace = Extract<Awaited<ReturnType<typeof loadStudioWorkspace>>, { ok: true }>["data"];
type Scope = Pick<StudioConfig, "academicYearId" | "classId" | "sectionId" | "from" | "to">;
const field = "h-10 w-full rounded-xl border border-input bg-background px-3 text-sm";
const examples = ["Class 8 attendance below 75% this month", "Outstanding fees this academic year", "Subject performance last month", "Admissions this month", "Management summary this month"];
const display = (value: string | number | null | undefined) => value == null ? "Unavailable" : typeof value === "number" ? value.toLocaleString("en-IN", { maximumFractionDigits: 2 }) : value;

export function ReportStudio({ schoolSlug, initial, initialKind = "attendance" }: { schoolSlug: string; initial: Scope; initialKind?: StudioKind }) {
  const [config, setConfig] = useState<StudioConfig>({ ...initial, kind: initialKind, columns: defaultStudioColumns(initialKind), groupBy: "", sortBy: "", threshold: 75, term: "", descending: false });
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [workspaceError, setWorkspaceError] = useState("");
  const [report, setReport] = useState<StudioResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [question, setQuestion] = useState("");
  const [name, setName] = useState("");
  const [savedId, setSavedId] = useState("");
  const [schedule, setSchedule] = useState<StudioSchedule>("NONE");
  const [page, setPage] = useState(0);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [jobId, setJobId] = useState("");

  const reload = useCallback(async () => {
    const loaded = await loadStudioWorkspace(schoolSlug);
    if (loaded.ok) {
      setWorkspace(loaded.data); setWorkspaceError("");
      setConfig(current => loaded.data.kinds.includes(current.kind) ? current : { ...current, kind: loaded.data.kinds[0], columns: defaultStudioColumns(loaded.data.kinds[0]), groupBy: "", sortBy: "", term: "", sectionId: "" });
    }
    else setWorkspaceError(loaded.error);
  }, [schoolSlug]);
  useEffect(() => { const timer = window.setTimeout(() => void reload(), 0); return () => window.clearTimeout(timer); }, [reload]);
  useEffect(() => {
    const cleanup = () => document.body.classList.remove("schooldb-studio-print");
    window.addEventListener("afterprint", cleanup);
    return () => { cleanup(); window.removeEventListener("afterprint", cleanup); };
  }, []);

  function update(patch: Partial<StudioConfig>) { setConfig(current => ({ ...current, ...patch })); setReport(null); setJobId(""); setError(""); setPage(0); setReviewOpen(false); }
  function changeKind(kind: StudioKind) { update({ kind, columns: defaultStudioColumns(kind), groupBy: "", sortBy: "", term: "", ...(kind === "admissions" ? { sectionId: "" } : {}) }); }
  async function run(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setError("");
    try { await work(); } catch (e) { setError(e instanceof Error ? e.message : "Unable to complete this request."); }
    finally { setBusy(false); }
  }
  async function generate() {
    await run(async () => {
      setReport(null); setJobId("");
      const result = await previewStudioReport(schoolSlug, config);
      if (!result.ok) throw new Error(result.error);
      setReport(result.data); setPage(0);
    });
  }
  async function ask() {
    await run(async () => {
      const proposed = await interpretStudioRequest(schoolSlug, question, config);
      if (!proposed.ok) throw new Error(proposed.error);
      update(proposed.data);
      toast.success("Report filters prepared. Review them, then generate your report.");
    });
  }
  async function save() {
    await run(async () => {
      const result = await saveStudioReport(schoolSlug, { ...(savedId ? { id: savedId } : {}), name, config, schedule });
      if (!result.ok) throw new Error(result.error);
      toast.success("Report format saved."); setSavedId(result.data); await reload();
    });
  }
  async function workbook() {
    await run(async () => {
      const result = await exportStudioReport(schoolSlug, config);
      if (!result.ok) throw new Error(result.error);
      setJobId(result.data.id);
      window.dispatchEvent(new Event("schooldb:report-exported"));
      toast.success("Workbook queued. Download it from export history when ready.");
    });
  }
  async function csv() {
    await run(async () => {
      const result = await downloadStudioCsv(schoolSlug, config);
      if (!result.ok) throw new Error(result.error);
      const url = URL.createObjectURL(new Blob([result.data.contents], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a"); link.href = url; link.download = result.data.filename; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      window.dispatchEvent(new Event("schooldb:report-exported"));
    });
  }
  async function print() {
    await run(async () => {
      const result = await auditStudioPrint(schoolSlug, config);
      if (!result.ok) throw new Error(result.error);
      setReport(result.data);
      document.body.classList.add("schooldb-studio-print");
      requestAnimationFrame(() => requestAnimationFrame(() => { window.print(); document.body.classList.remove("schooldb-studio-print"); }));
    });
  }
  const catalog = STUDIO_CATALOG[config.kind];
  const labels: Record<string, string> = catalog.columns;
  const pageRows = report?.rows.slice(page * 25, (page + 1) * 25) ?? [];
  const kinds = workspace?.kinds ?? (Object.keys(STUDIO_CATALOG) as StudioKind[]);

  return <section id="report-studio" className="space-y-5 rounded-2xl border bg-card p-4 sm:p-6">
    <div className="space-y-5 print:hidden">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="text-xs font-bold uppercase tracking-widest text-primary">Ask · Report · Act</p><h2 className="mt-1 text-2xl font-bold tracking-tight">Report Studio</h2><p className="mt-2 max-w-3xl text-sm text-muted-foreground">Build a report, save the format and turn findings into an assigned review.</p></div>
        <Link href={`/${schoolSlug}/management-analytics`} className="rounded-xl border px-3 py-2 text-sm font-medium hover:bg-muted">Decision intelligence</Link>
      </header>
      <form onSubmit={e => { e.preventDefault(); void ask(); }} className="rounded-xl border bg-muted/20 p-4">
        <label htmlFor="studio-question" className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="size-4 text-primary" />Ask for a report</label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row"><Input id="studio-question" value={question} onChange={e => setQuestion(e.target.value)} maxLength={300} placeholder="Class 8 attendance below 75% this month" /><Button disabled={busy || !question.trim()} type="submit">Prepare filters</Button></div>
        <div className="mt-3 flex flex-wrap gap-2">{examples.map(q => <button key={q} type="button" className="rounded-lg border bg-background px-2.5 py-1.5 text-xs hover:bg-muted" onClick={() => setQuestion(q)}>{q}</button>)}</div>
        <p className="mt-3 text-xs text-muted-foreground">Supports a report topic, exact class/section, attendance threshold, this month, last month, academic year, or two YYYY-MM-DD dates. Your selected filters remain unless the request replaces them. Review the filters before generating.</p>
      </form>

      <fieldset disabled={busy} className="space-y-4">
        <legend className="sr-only">Report configuration</legend>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <label className="space-y-1.5 text-sm font-medium">Report<select className={field} value={config.kind} onChange={e => changeKind(e.target.value as StudioKind)}>{kinds.map(kind => <option key={kind} value={kind}>{STUDIO_CATALOG[kind].title}</option>)}</select></label>
          <label className="space-y-1.5 text-sm font-medium">Academic year<AcademicYearSelect value={config.academicYearId} onChange={academicYearId => update({ academicYearId, classId: "", sectionId: "" })} /></label>
          <label className="space-y-1.5 text-sm font-medium">Class<ClassSelect value={config.classId} allowAll onChange={classId => update({ classId, sectionId: "" })} /></label>
          <label className="space-y-1.5 text-sm font-medium">Section{config.kind === "admissions" ? <p className="py-2 text-xs text-muted-foreground">Enquiries use applying class.</p> : <SectionSelect classId={config.classId} value={config.sectionId} allowAll onChange={sectionId => update({ sectionId })} />}</label>
          <label className="space-y-1.5 text-sm font-medium">From<Input type="date" value={config.from} onChange={e => update({ from: e.target.value })} /></label>
          <label className="space-y-1.5 text-sm font-medium">To<Input type="date" value={config.to} onChange={e => update({ to: e.target.value })} /></label>
          {config.kind === "attendance" && <label className="space-y-1.5 text-sm font-medium">Attendance below (%)<Input type="number" min={0} max={100} step="0.1" value={config.threshold} onChange={e => update({ threshold: Number(e.target.value) })} /></label>}
          {config.kind === "fees" && <label className="space-y-1.5 text-sm font-medium">Exact term name (optional)<Input value={config.term} maxLength={100} placeholder="All terms" onChange={e => update({ term: e.target.value })} /></label>}
          <label className="space-y-1.5 text-sm font-medium">Group by<select className={field} value={config.groupBy} onChange={e => update({ groupBy: e.target.value })}><option value="">No grouping</option>{catalog.groups.map(key => <option key={key} value={key}>{labels[key]}</option>)}</select></label>
          <label className="space-y-1.5 text-sm font-medium">Sort by<select className={field} value={config.sortBy} onChange={e => update({ sortBy: e.target.value })}><option value="">Default order</option>{Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <label className="flex items-center gap-2 self-end py-2 text-sm"><input type="checkbox" checked={config.descending} onChange={e => update({ descending: e.target.checked })} />Descending within groups</label>
        </div>
        <details className="rounded-xl border p-3"><summary className="cursor-pointer text-sm font-semibold">Columns and order · {config.columns.length} selected</summary>
          <div className="mt-3 flex flex-wrap gap-3">{Object.entries(labels).map(([key, label]) => <label key={key} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={config.columns.includes(key)} onChange={e => update({ columns: e.target.checked ? [...config.columns, key] : config.columns.filter(c => c !== key) })} />{label}</label>)}</div>
          <ol className="mt-4 flex flex-wrap gap-2">{config.columns.map((key, index) => <li key={key} className="flex items-center gap-1 rounded-lg border bg-muted/20 px-2 py-1 text-xs"><span>{labels[key]}</span>{[-1, 1].map(direction => <button key={direction} type="button" className="rounded p-1 hover:bg-muted disabled:opacity-30" aria-label={`Move ${labels[key]} ${direction < 0 ? "earlier" : "later"}`} disabled={index + direction < 0 || index + direction >= config.columns.length} onClick={() => { const columns = [...config.columns]; [columns[index], columns[index + direction]] = [columns[index + direction], columns[index]]; update({ columns }); }}>{direction < 0 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />}</button>)}</li>)}</ol>
        </details>
        <Button type="button" onClick={() => void generate()} disabled={!config.academicYearId || !config.columns.length}>{busy ? <LoaderCircle className="size-4 animate-spin" /> : <FileSpreadsheet className="size-4" />}Generate preview</Button>
      </fieldset>
      {error && <p role="alert" className="rounded-xl border border-destructive/30 p-3 text-sm text-destructive">{error}</p>}

      {report && <section className="space-y-4 rounded-xl border p-4" aria-live="polite">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-bold">{report.title}</h3><p className="mt-1 text-xs text-muted-foreground">{report.academicYear} · {report.className} · {report.sectionName} · {report.config.from} to {report.config.to}</p><p className="mt-1 text-xs text-muted-foreground">{report.rows.length.toLocaleString("en-IN")} rows · Generated {new Date(report.generatedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</p></div>
          <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={busy} onClick={() => void workbook()}><FileSpreadsheet className="size-4" />Excel</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => void csv()}><Download className="size-4" />CSV</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => void print()}><Printer className="size-4" />Print / PDF</Button></div>
        </div>
        {jobId && <p role="status" className="text-sm text-primary">Workbook queued. <a href="#report-export-history" className="underline">Open export history</a> to check progress and download.</p>}
        <ReportTable report={report} rows={pageRows} />
        {report.rows.length > 25 && <div className="flex items-center justify-between gap-2 text-xs"><span>Rows {page * 25 + 1}–{Math.min((page + 1) * 25, report.rows.length)} of {report.rows.length}. Downloads include all rows.</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</Button><Button size="sm" variant="outline" disabled={(page + 1) * 25 >= report.rows.length} onClick={() => setPage(p => p + 1)}>Next</Button></div></div>}
        {!!Object.keys(report.totals).length && <p className="rounded-lg bg-muted/30 p-3 text-sm font-medium">{Object.entries(report.totals).map(([key, value]) => `${labels[key]}: ${display(value)}`).join(" · ")}</p>}
        <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-muted-foreground">{report.notes.map(note => <li key={note}>{note}</li>)}</ul>
        <Link className="inline-block text-sm font-medium text-primary underline" href={`/${schoolSlug}/${catalog.source}`}>Open source records</Link>
        <div className="grid gap-3 border-t pt-4 sm:grid-cols-[1fr_180px_auto]">
          <label className="space-y-1 text-sm font-medium">Save format<Input value={name} maxLength={100} placeholder="Monthly Class 8 attendance" onChange={e => setName(e.target.value)} /></label>
          <label className="space-y-1 text-sm font-medium">Schedule<select className={field} value={schedule} onChange={e => setSchedule(e.target.value as StudioSchedule)}><option value="NONE">On demand</option><option value="WEEKLY">Weekly</option><option value="MONTHLY">Monthly</option></select></label>
          <Button className="self-end" variant="outline" disabled={busy || name.trim().length < 3 || !workspace} onClick={() => void save()}><Save className="size-4" />{savedId ? "Update format" : "Save format"}</Button>
        </div>
        {savedId && <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => { setSavedId(""); setName(""); setSchedule("NONE"); }}>Save as a new format instead</Button>}
        <p className="text-xs text-muted-foreground">Schedules prepare private Excel workbooks at the next daily processing run after 08:00 IST: weekly after seven days, monthly on the first. The date window keeps this report’s length and ends yesterday. Academic year and class stay fixed; schedules need updating for a new year. No messages are sent to families.</p>
        {workspace?.canReview && <><Button variant="outline" type="button" onClick={() => setReviewOpen(v => !v)}><ClipboardCheck className="size-4" />Assign report review</Button>{reviewOpen && <form className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); const data = new FormData(e.currentTarget); void run(async () => { const result = await createStudioReview(schoolSlug, { config, title: data.get("title"), objective: data.get("objective"), ownerUserId: data.get("owner"), due: data.get("due") }); if (!result.ok) throw new Error(result.error); toast.success("Report review assigned."); setReviewOpen(false); await reload(); }); }}>
          <label className="space-y-1 text-sm font-medium sm:col-span-2">Review title<Input name="title" defaultValue={`Review ${report.title.toLowerCase()}`} required minLength={3} maxLength={180} /></label>
          <label className="space-y-1 text-sm font-medium">Staff owner<select name="owner" className={field} required><option value="">Choose staff</option>{workspace.staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <label className="space-y-1 text-sm font-medium">Review by<Input name="due" type="date" required /></label>
          <label className="space-y-1 text-sm font-medium sm:col-span-2">Objective and expected outcome<textarea name="objective" className="w-full rounded-xl border bg-background p-3" rows={2} required minLength={10} maxLength={2000} placeholder="Agree support with the class teacher, then review attendance after 30 days." /></label>
          <p className="text-xs text-muted-foreground sm:col-span-2">The owner receives a confidential workflow with your objective. Raw report rows are not copied into the task.</p><Button type="submit" disabled={busy}>Assign review</Button>
        </form>}</>}
      </section>}

      <section className="rounded-xl border p-4"><h3 className="flex items-center gap-2 font-bold"><CalendarClock className="size-4 text-primary" />My saved reports</h3>
        {workspaceError ? <div className="mt-2 text-sm text-destructive" role="alert">{workspaceError}<Button className="ml-2" variant="outline" size="sm" onClick={() => void reload()}>Retry</Button></div> : !workspace ? <p role="status" className="mt-2 text-sm text-muted-foreground">Loading saved formats…</p> : !workspace.saved.length ? <p className="mt-2 text-sm text-muted-foreground">Generate a report and save its format for your next review.</p> : <div className="mt-3 divide-y">{workspace.saved.map(saved => <div key={saved.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="text-sm font-semibold">{saved.name}</p><p className="mt-1 text-xs text-muted-foreground">{STUDIO_CATALOG[saved.config.kind].title} · {saved.schedule === "NONE" ? "On demand" : `${saved.schedule.toLowerCase()} · next ${saved.nextRunAt ? new Date(saved.nextRunAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) + " IST" : "not scheduled"}`}</p></div><div className="flex items-center gap-2"><Button size="sm" variant="outline" disabled={busy} onClick={() => { update(saved.config); setSavedId(saved.id); setName(saved.name); setSchedule(saved.schedule as StudioSchedule); }}>Use format</Button>{saved.lastJobId && <a className="text-xs text-primary underline" href="#report-export-history">Latest scheduled export</a>}<Button size="icon" variant="ghost" disabled={busy} aria-label={`Remove ${saved.name} and schedule`} onClick={() => void run(async () => { const removed = await deleteStudioReport(schoolSlug, saved.id); if (!removed.ok) throw new Error(removed.error); if (savedId === saved.id) { setSavedId(""); setName(""); setSchedule("NONE"); } await reload(); })}><Trash2 className="size-4" /></Button></div></div>)}</div>}
      </section>
      {!!workspace?.reviews.length && <section className="space-y-3 rounded-xl border p-4"><div><h3 className="font-bold">Report reviews and outcomes</h3><p className="mt-1 text-xs text-muted-foreground">Refresh evidence for a follow-up period and record your observation. Changes in counts or totals alone do not establish improvement or causation.</p></div>{workspace.reviews.map(review => <article key={review.id} className="space-y-3 rounded-xl border p-3"><div className="flex flex-wrap justify-between gap-2"><div><h4 className="font-semibold">{review.title}</h4><p className="mt-1 text-xs text-muted-foreground">{review.owner} · {review.status.replaceAll("_", " ")} · Due {review.dueAt ? new Date(review.dueAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }) : "not set"}</p></div><Button size="sm" variant="outline" disabled={busy} onClick={() => update(review.config)}>Open baseline format</Button></div>
        <Evidence label="Baseline" value={review.baseline} />{review.note && <p className="text-sm">Latest observation: {review.note}</p>}<Evidence label="Latest review evidence" value={review.evidence} />
        <form className="grid gap-2 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); const data = new FormData(e.currentTarget); void run(async () => { const outcome = await recordStudioOutcome(schoolSlug, { id: review.id, from: data.get("from"), to: data.get("to"), note: data.get("note") }); if (!outcome.ok) throw new Error(outcome.error); toast.success("Review observation recorded."); await reload(); }); }}>
          <label className="space-y-1 text-xs font-medium">Follow-up from<Input type="date" name="from" required defaultValue={review.config.from} /></label><label className="space-y-1 text-xs font-medium">Follow-up to<Input type="date" name="to" required defaultValue={review.config.to} /></label>
          <label className="space-y-1 text-xs font-medium sm:col-span-2">Observation<textarea name="note" className="w-full rounded-xl border bg-background p-2 text-sm" required minLength={10} maxLength={1500} rows={2} placeholder="What changed, what was checked and what should happen next?" /></label><Button size="sm" variant="outline" type="submit" disabled={busy}>Record refreshed evidence</Button>
        </form><StrategicWorkflowUpdateForm schoolSlug={schoolSlug} workflowId={review.id} status={review.status} onUpdated={reload} /></article>)}</section>}
    </div>
    {report && <div className="studio-print-sheet hidden"><p className="text-xs">SchoolDB · Ask, Report, Act</p><h1 className="mt-2 text-2xl font-bold">{report.school}</h1><h2 className="mt-1 text-xl font-semibold">{report.title}</h2><p className="my-3 text-sm">{report.academicYear} · {report.className} · {report.sectionName} · {report.config.from} to {report.config.to}<br />Generated {new Date(report.generatedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST · {report.rows.length} rows</p><ReportTable report={report} rows={report.rows} /><p className="mt-3 text-sm">{Object.entries(report.totals).map(([key, value]) => `${labels[key]}: ${display(value)}`).join(" · ")}</p><ul className="mt-3 list-disc pl-4 text-xs">{report.notes.map(note => <li key={note}>{note}</li>)}</ul></div>}
    <style>{`@media print { body.schooldb-studio-print * { visibility: hidden; } body.schooldb-studio-print .studio-print-sheet, body.schooldb-studio-print .studio-print-sheet * { visibility: visible; } body.schooldb-studio-print .studio-print-sheet { display: block !important; position: absolute; inset: 0; padding: 20px; background: white; color: black; } body.schooldb-studio-print .studio-print-sheet table { font-size: 10px; } body.schooldb-studio-print .studio-print-sheet tr { break-inside: avoid; } body.schooldb-studio-print .studio-print-sheet .overflow-x-auto { overflow: visible; } body.schooldb-studio-print .studio-print-sheet th { white-space: normal; } }`}</style>
  </section>;
}

function ReportTable({ report, rows }: { report: StudioResult; rows: StudioRow[] }) {
  const labels: Record<string, string> = STUDIO_CATALOG[report.config.kind].columns;
  if (!report.rows.length) return <p className="rounded-xl bg-muted/20 p-5 text-sm text-muted-foreground">No records match this report. Check your filters and the report notes.</p>;
  const groupKey = report.config.groupBy;
  const groups = new Map<string, StudioRow[]>();
  if (groupKey) for (const row of report.rows) { const key = String(row[groupKey] ?? "Unavailable"); const group = groups.get(key) ?? []; group.push(row); groups.set(key, group); }
  return <div className="overflow-x-auto rounded-lg border"><table className="w-full text-left text-sm"><thead className="bg-muted/40"><tr>{report.config.columns.map(key => <th key={key} scope="col" className="whitespace-nowrap px-3 py-2 font-semibold">{labels[key]}</th>)}</tr></thead><tbody>{rows.map((row, index) => {
    const group = groupKey && (index === 0 || row[groupKey] !== rows[index - 1][groupKey]);
    const key = String(row[groupKey] ?? "Unavailable");
    return <Fragment key={index}>{group && <tr className="border-t bg-muted/20"><th scope="rowgroup" colSpan={report.config.columns.length} className="px-3 py-2 text-xs font-semibold">{labels[groupKey]}: {key} · {groups.get(key)?.length ?? 0} rows in full report</th></tr>}<tr className="border-t">{report.config.columns.map(key => <td key={key} className="px-3 py-2 align-top tabular-nums">{display(row[key])}</td>)}</tr></Fragment>;
  })}</tbody></table></div>;
}
function Evidence({ label, value }: { label: string; value: unknown }) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const e = value as { generatedAt?: string; rows?: number; from?: string; to?: string; totals?: Record<string, number> };
  if (typeof e.rows !== "number") return null;
  return <p className="rounded-lg bg-muted/30 p-2 text-xs"><span className="font-semibold">{label}:</span> {e.rows} rows{e.from && e.to ? ` · ${e.from} to ${e.to}` : ""}{Object.entries(e.totals ?? {}).map(([key, v]) => ` · ${key}: ${display(v)}`).join("")}{e.generatedAt ? ` · ${new Date(e.generatedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST` : ""}</p>;
}

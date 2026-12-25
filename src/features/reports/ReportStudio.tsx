"use client";

import { Fragment, useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowRight, ArrowUpRight, Bookmark, BookOpenCheck, CalendarCheck2, CalendarClock, ChartNoAxesCombined, CircleAlert, CircleCheck, ClipboardCheck, Columns3, Download, FileChartColumn, FileSpreadsheet, History, IndianRupee, LayoutGrid, ListFilter, LoaderCircle, PanelTop, Plus, Printer, Save, SlidersHorizontal, Sparkles, Trash2, UserRoundPlus } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AcademicYearSelect } from "@/components/common/select/AcademicYearSelect";
import { SyllabusSelect } from "@/components/common/select/SyllabusSelect";
import { AcademicBranchSelect } from "@/components/common/select/AcademicBranchSelect";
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

type StudioView = "create" | "saved" | "reviews" | "standard" | "history";
const REPORT_CHOICES = {
  attendance: { title: "Attendance", description: "Find students needing support", icon: CalendarCheck2, tone: "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-300" },
  fees: { title: "Outstanding fees", description: "Review balances and terms", icon: IndianRupee, tone: "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300" },
  academics: { title: "Academics", description: "Understand subject performance", icon: BookOpenCheck, tone: "bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300" },
  admissions: { title: "Admissions", description: "Follow enquiries and progress", icon: UserRoundPlus, tone: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300" },
  management: { title: "Management", description: "See the school-wide picture", icon: ChartNoAxesCombined, tone: "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300" },
} as const;

export function ReportStudio({ schoolSlug, initial, initialKind = "attendance", initialView = "create", standardReports, history }: { schoolSlug: string; initial: Scope; initialKind?: StudioKind; initialView?: string; standardReports?: ReactNode; history?: ReactNode }) {
  const [view, setView] = useState<StudioView>(["create", "saved", "reviews", "standard", "history"].includes(initialView) ? initialView as StudioView : "create");
  const [syllabusId, setSyllabusId] = useState("");
  const [branchId, setBranchId] = useState("");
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
    if (!config.academicYearId || !config.from || !config.to || !config.columns.length || config.from > config.to) {
      setError("Choose an academic year, report columns and a valid date range before generating.");
      return;
    }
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
  const invalidDateRange = Boolean(config.from && config.to && config.from > config.to);

  return (
    <section id="report-studio" className="min-w-0 space-y-5">
      <div className="space-y-5 print:hidden">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-primary/15 bg-primary/8 text-primary"><FileChartColumn className="size-5" /></span>
            <div><h2 className="text-xl font-semibold tracking-tight">Report Studio</h2><p className="mt-0.5 text-sm text-muted-foreground">From a school question to a clear next step.</p></div>
          </div>
          <Button asChild variant="outline" size="sm"><Link href={`/${schoolSlug}/management-analytics`}><ChartNoAxesCombined className="size-4" />Decision intelligence<ArrowUpRight className="size-3.5" /></Link></Button>
        </header>

        <Tabs value={view} onValueChange={value => setView(value as StudioView)} className="min-w-0">
          <div className="max-w-full overflow-x-auto pb-1">
            <TabsList className="w-max min-w-full justify-start gap-1 border-border/70 bg-muted/35 p-1 shadow-none sm:min-w-0">
              <TabsTrigger value="create"><Plus className="mr-1.5 size-3.5" />Create report</TabsTrigger>
              <TabsTrigger value="saved"><Bookmark className="mr-1.5 size-3.5" />Saved reports{workspace && <span className="ml-2 rounded-md bg-current/10 px-1.5 text-[10px] tabular-nums">{workspace.saved.length}</span>}</TabsTrigger>
              <TabsTrigger value="reviews"><ClipboardCheck className="mr-1.5 size-3.5" />Reviews{workspace && workspace.reviews.length > 0 && <span className="ml-2 text-[10px] tabular-nums">{workspace.reviews.length}</span>}</TabsTrigger>
              {standardReports && <TabsTrigger value="standard"><LayoutGrid className="mr-1.5 size-3.5" />Standard reports</TabsTrigger>}
              {history && <TabsTrigger value="history"><History className="mr-1.5 size-3.5" />Export history</TabsTrigger>}
            </TabsList>
          </div>

          <TabsContent value="create" className="mt-5 space-y-5">
            <form onSubmit={e => { e.preventDefault(); void ask(); }} className="relative overflow-hidden rounded-2xl border border-primary/15 bg-gradient-to-br from-primary/5 via-card to-card p-4 sm:p-5">
              <div className="flex items-center gap-2"><Sparkles className="size-4 text-primary" /><label htmlFor="studio-question" className="text-sm font-semibold">What would you like to know?</label><span className="ml-auto hidden rounded-full border bg-card/80 px-2 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline-flex">Start with a question</span></div>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row"><Input id="studio-question" className="h-12 rounded-xl bg-card text-sm shadow-none" value={question} onChange={e => setQuestion(e.target.value)} maxLength={300} disabled={busy} placeholder="e.g. Class 8 attendance below 75% this month" /><Button className="h-12 shrink-0 rounded-xl px-5" disabled={busy || !question.trim()} type="submit">{busy ? <LoaderCircle className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}Prepare report</Button></div>
              <div className="mt-3 flex flex-wrap items-center gap-2"><span className="text-[11px] font-medium text-muted-foreground">Try asking</span>{examples.slice(0, 3).map(q => <button key={q} type="button" disabled={busy} className="rounded-lg border border-border/70 bg-card/80 px-2.5 py-1.5 text-[11px] text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground disabled:opacity-50" onClick={() => setQuestion(q)}>{q}</button>)}</div>
              <details className="mt-3 text-xs text-muted-foreground"><summary className="w-fit cursor-pointer underline-offset-4 hover:underline">Supported questions</summary><p className="mt-2 max-w-3xl leading-relaxed">Use a report topic, exact class and section, attendance threshold, this month, last month, academic year, or two YYYY-MM-DD dates. Existing filters stay selected unless your question replaces them. Check the filters before generating.</p></details>
            </form>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5" aria-label="Choose a report">
              {kinds.map(kind => {
                const choice = REPORT_CHOICES[kind]; const Icon = choice.icon; const active = kind === config.kind;
                return <button key={kind} type="button" aria-pressed={active} disabled={busy} onClick={() => changeKind(kind)} className={cn("group relative flex min-w-0 flex-col items-start rounded-2xl border bg-card p-3.5 text-left transition-[border-color,box-shadow,background-color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 sm:p-4", active ? "border-primary/55 bg-primary/[0.025] shadow-[0_0_0_1px_var(--primary)]" : "border-border/80 hover:border-primary/35 hover:bg-muted/20")}>
                  <span className={cn("mb-3 flex size-9 items-center justify-center rounded-xl", choice.tone)}><Icon className="size-4" /></span>
                  {active && <CircleCheck className="absolute right-3 top-3 size-4 text-primary" />}
                  <span className="text-sm font-semibold leading-snug">{choice.title}</span><span className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{choice.description}</span>
                </button>;
              })}
            </div>

            {error && <p role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/5 p-3 text-sm text-destructive"><CircleAlert className="mt-0.5 size-4 shrink-0" />{error}</p>}
            <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[300px_minmax(0,1fr)] 2xl:grid-cols-[320px_minmax(0,1fr)]">
              <aside className="min-w-0 rounded-2xl border border-border/80 bg-card shadow-sm">
                <div className="flex items-center justify-between border-b px-4 py-4"><div><h3 className="text-sm font-semibold">Report scope</h3><p className="mt-1 text-xs text-muted-foreground">Choose what to include.</p></div><SlidersHorizontal className="size-4 text-muted-foreground" /></div>
                <fieldset disabled={busy} className="min-w-0 space-y-4 p-4">
                  <legend className="sr-only">Report configuration</legend>
                  <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">Academic year<AcademicYearSelect value={config.academicYearId} onChange={academicYearId => { setSyllabusId(""); setBranchId(""); update({ academicYearId, classId: "", sectionId: "" }); }} /></label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="grid min-w-0 gap-1.5 text-xs font-medium text-muted-foreground">Syllabus<SyllabusSelect value={syllabusId} allowAll onChange={value => { setSyllabusId(value); setBranchId(""); update({ classId: "", sectionId: "" }); }} /></label>
                    <label className="grid min-w-0 gap-1.5 text-xs font-medium text-muted-foreground">Branch<AcademicBranchSelect syllabusId={syllabusId} value={branchId} allowAll onChange={value => { setBranchId(value); update({ classId: "", sectionId: "" }); }} /></label>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="grid min-w-0 gap-1.5 text-xs font-medium text-muted-foreground">Class<ClassSelect syllabusId={syllabusId} branchId={branchId} value={config.classId} allowAll onChange={classId => update({ classId, sectionId: "" })} /></label>
                    <label className="grid min-w-0 gap-1.5 text-xs font-medium text-muted-foreground">Section{config.kind === "admissions" ? <span className="flex h-10 items-center rounded-xl border bg-muted/30 px-3 text-xs">All enquiries</span> : <SectionSelect classId={config.classId} value={config.sectionId} allowAll onChange={sectionId => update({ sectionId })} />}</label>
                  </div>
                  <div className="space-y-2"><span className="text-xs font-medium text-muted-foreground">Reporting period</span><div className="grid grid-cols-2 gap-3"><label className="grid min-w-0 gap-1.5 text-[11px] text-muted-foreground">From<Input className="min-w-0 px-2 text-xs" type="date" value={config.from} onChange={e => update({ from: e.target.value })} /></label><label className="grid min-w-0 gap-1.5 text-[11px] text-muted-foreground">To<Input className="min-w-0 px-2 text-xs" type="date" value={config.to} onChange={e => update({ to: e.target.value })} /></label></div>{invalidDateRange && <p className="text-[11px] text-destructive">From date must be on or before To date.</p>}</div>
                  {config.kind === "attendance" && <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">Attendance below (%)<Input type="number" min={0} max={100} step="0.1" value={config.threshold} onChange={e => { const parsed = Number(e.target.value); if (Number.isFinite(parsed)) update({ threshold: Math.min(100, Math.max(0, parsed)) }); }} /></label>}
                  {config.kind === "fees" && <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">Term name (optional)<Input value={config.term} maxLength={100} placeholder="All terms" onChange={e => update({ term: e.target.value })} /></label>}
                  <details className="border-t pt-3"><summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold"><span className="flex items-center gap-2"><Columns3 className="size-3.5 text-muted-foreground" />Columns & order</span><span className="rounded-md bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">{config.columns.length}</span></summary>
                    <div className="mt-3 space-y-2.5">{Object.entries(labels).map(([key, label]) => <label key={key} className="flex items-center gap-2 text-xs"><input className="size-3.5 accent-primary" type="checkbox" checked={config.columns.includes(key)} onChange={e => update({ columns: e.target.checked ? [...config.columns, key] : config.columns.filter(c => c !== key) })} />{label}</label>)}</div>
                    <ol className="mt-4 space-y-1.5">{config.columns.map((key, index) => <li key={key} className="flex items-center justify-between rounded-lg border bg-muted/15 px-2 py-1 text-xs"><span><span className="mr-2 text-muted-foreground">{index + 1}.</span>{labels[key]}</span><div className="flex">{[-1, 1].map(direction => <button key={direction} type="button" className="rounded p-1.5 hover:bg-muted disabled:opacity-25" aria-label={`Move ${labels[key]} ${direction < 0 ? "earlier" : "later"}`} disabled={index + direction < 0 || index + direction >= config.columns.length} onClick={() => { const columns = [...config.columns]; [columns[index], columns[index + direction]] = [columns[index + direction], columns[index]]; update({ columns }); }}>{direction < 0 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />}</button>)}</div></li>)}</ol>
                  </details>
                  <details className="border-t pt-3"><summary className="flex cursor-pointer list-none items-center gap-2 text-xs font-semibold"><ListFilter className="size-3.5 text-muted-foreground" />Grouping & sorting</summary><div className="mt-3 space-y-3">
                    <label className="grid gap-1.5 text-xs text-muted-foreground">Group by<select className={field} value={config.groupBy} onChange={e => update({ groupBy: e.target.value })}><option value="">No grouping</option>{catalog.groups.map(key => <option key={key} value={key}>{labels[key]}</option>)}</select></label>
                    <label className="grid gap-1.5 text-xs text-muted-foreground">Sort by<select className={field} value={config.sortBy} onChange={e => update({ sortBy: e.target.value })}><option value="">Default order</option>{Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
                    <label className="flex items-center gap-2 text-xs"><input className="accent-primary" type="checkbox" checked={config.descending} onChange={e => update({ descending: e.target.checked })} />Descending within groups</label>
                  </div></details>
                  <Button className="h-11 w-full rounded-xl" type="button" onClick={() => void generate()} disabled={!config.academicYearId || !config.from || !config.to || !config.columns.length || invalidDateRange}>{busy ? <LoaderCircle className="size-4 animate-spin" /> : <FileChartColumn className="size-4" />}{busy ? "Preparing…" : "Generate report"}<ArrowRight className="ml-auto size-4" /></Button>
                  <p className="text-center text-[11px] text-muted-foreground">Preview first. Download when you’re ready.</p>
                </fieldset>
              </aside>
              <div className="min-w-0" aria-busy={busy}>
      {report && <section className="space-y-5 rounded-2xl border border-border/80 bg-card p-4 shadow-sm sm:p-5" aria-live="polite">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-bold">{report.title}</h3><p className="mt-1 text-xs text-muted-foreground">{report.academicYear} · {report.className} · {report.sectionName} · {report.config.from} to {report.config.to}</p><p className="mt-1 text-xs text-muted-foreground">{report.rows.length.toLocaleString("en-IN")} rows · Generated {new Date(report.generatedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</p></div>
          <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={busy} onClick={() => void workbook()}><FileSpreadsheet className="size-4" />Excel</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => void csv()}><Download className="size-4" />CSV</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => void print()}><Printer className="size-4" />Print / PDF</Button></div>
        </div>
        {jobId && <p role="status" className="text-sm text-primary">Workbook queued. <button type="button" onClick={() => setView("history")} className="font-semibold underline">Open export history</button> to check progress and download.</p>}
        <div className="grid grid-cols-1 divide-y overflow-hidden rounded-xl border bg-muted/20 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <PreviewMetric label="Matching rows" value={report.rows.length.toLocaleString("en-IN")} />
          <PreviewMetric label="Selected columns" value={String(report.config.columns.length)} />
          <PreviewMetric label="Grouping" value={report.config.groupBy ? labels[report.config.groupBy] : "None"} />
        </div>
        <ReportTable report={report} rows={pageRows} />
        {report.rows.length > 25 && <div className="flex items-center justify-between gap-2 text-xs"><span>Rows {page * 25 + 1}–{Math.min((page + 1) * 25, report.rows.length)} of {report.rows.length}. Downloads include all rows.</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</Button><Button size="sm" variant="outline" disabled={(page + 1) * 25 >= report.rows.length} onClick={() => setPage(p => p + 1)}>Next</Button></div></div>}
        {!!Object.keys(report.totals).length && <p className="rounded-lg bg-muted/30 p-3 text-sm font-medium">{Object.entries(report.totals).map(([key, value]) => `${labels[key]}: ${display(value)}`).join(" · ")}</p>}
        <details className="rounded-xl border bg-muted/15 px-4 py-3"><summary className="cursor-pointer text-xs font-semibold">How this report is calculated</summary><ul className="mt-3 list-disc space-y-2 pl-4 text-xs leading-relaxed text-muted-foreground">{report.notes.map(note => <li key={note}>{note}</li>)}</ul></details>
        <Link className="inline-block text-sm font-medium text-primary underline" href={`/${schoolSlug}/${catalog.source}`}>Open source records</Link>
        <details className="rounded-xl border p-4"><summary className="cursor-pointer text-sm font-semibold">Save this report & schedule</summary><div className="mt-4 grid gap-3 sm:grid-cols-[1fr_160px_auto]">
          <label className="space-y-1 text-sm font-medium">Save format<Input value={name} maxLength={100} placeholder="Monthly Class 8 attendance" onChange={e => setName(e.target.value)} /></label>
          <label className="space-y-1 text-sm font-medium">Schedule<select className={field} value={schedule} onChange={e => setSchedule(e.target.value as StudioSchedule)}><option value="NONE">On demand</option><option value="WEEKLY">Weekly</option><option value="MONTHLY">Monthly</option></select></label>
          <Button className="self-end" variant="outline" disabled={busy || name.trim().length < 3 || !workspace} onClick={() => void save()}><Save className="size-4" />{savedId ? "Update format" : "Save format"}</Button>
        </div>
        {savedId && <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => { setSavedId(""); setName(""); setSchedule("NONE"); }}>Save as a new format instead</Button>}
        <p className="text-xs text-muted-foreground">Schedules prepare private Excel workbooks at the next daily processing run after 08:00 IST: weekly after seven days, monthly on the first. The date window keeps this report’s length and ends yesterday. Academic year and class stay fixed; schedules need updating for a new year. No messages are sent to families.</p></details>
        {workspace?.canReview && <><Button variant="outline" type="button" onClick={() => setReviewOpen(v => !v)}><ClipboardCheck className="size-4" />Assign report review</Button>{reviewOpen && <form className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); const data = new FormData(e.currentTarget); void run(async () => { const result = await createStudioReview(schoolSlug, { config, title: data.get("title"), objective: data.get("objective"), ownerUserId: data.get("owner"), due: data.get("due") }); if (!result.ok) throw new Error(result.error); toast.success("Report review assigned."); setReviewOpen(false); await reload(); }); }}>
          <label className="space-y-1 text-sm font-medium sm:col-span-2">Review title<Input name="title" defaultValue={`Review ${report.title.toLowerCase()}`} required minLength={3} maxLength={180} /></label>
          <label className="space-y-1 text-sm font-medium">Staff owner<select name="owner" className={field} required><option value="">Choose staff</option>{workspace.staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <label className="space-y-1 text-sm font-medium">Review by<Input name="due" type="date" required /></label>
          <label className="space-y-1 text-sm font-medium sm:col-span-2">Objective and expected outcome<textarea name="objective" className="w-full rounded-xl border bg-background p-3" rows={2} required minLength={10} maxLength={2000} placeholder="Agree support with the class teacher, then review attendance after 30 days." /></label>
          <p className="text-xs text-muted-foreground sm:col-span-2">The owner receives a confidential workflow with your objective. Raw report rows are not copied into the task.</p><Button type="submit" disabled={busy}>Assign review</Button>
        </form>}</>}
      </section>}


                {!report && <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm"><div className="flex items-center justify-between border-b px-5 py-4"><div className="flex items-center gap-2"><PanelTop className="size-4 text-muted-foreground" /><h3 className="text-sm font-semibold">Report preview</h3></div><span className="rounded-full border bg-muted/20 px-2.5 py-1 text-[10px] font-medium text-muted-foreground">{catalog.title}</span></div><div className="flex min-h-[430px] flex-col items-center justify-center px-5 py-10 text-center"><div className="w-full max-w-[280px] rounded-xl border bg-background p-4 shadow-[0_8px_30px_-18px_rgb(15_23_42/0.3)]" aria-hidden="true"><div className="mb-4 flex items-center gap-2 border-b pb-3"><span className="flex size-8 items-center justify-center rounded-lg bg-primary/8 text-primary"><FileChartColumn className="size-4" /></span><div className="space-y-1.5"><div className="h-2 w-28 rounded bg-muted-foreground/15" /><div className="h-1.5 w-20 rounded bg-muted-foreground/10" /></div></div>{[0, 1, 2, 3].map(row => <div key={row} className="grid grid-cols-[1.4fr_1fr_0.6fr] gap-4 border-b border-dashed py-3 last:border-0">{[0, 1, 2].map(column => <span key={column} className={cn("h-1.5 rounded", row === 0 ? "bg-primary/15" : "bg-muted-foreground/10")} />)}</div>)}</div><h3 className="mt-7 text-base font-semibold">{busy ? "Preparing your report" : "Your next decision starts here"}</h3><p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">{busy ? "Checking the selected records and preparing your preview." : "Choose a report and set its scope. Your results, totals and download options will appear here."}</p><div className="mt-5 flex flex-wrap justify-center gap-2">{["Excel", "CSV", "Print / PDF"].map(format => <span key={format} className="rounded-md border px-2 py-1 text-[10px] font-medium text-muted-foreground">{format}</span>)}</div></div></section>}
              </div>
            </div>
          </TabsContent>
          <TabsContent value="saved" className="mt-5">      <section className="rounded-2xl border bg-card p-5 sm:p-6"><h3 className="flex items-center gap-2 font-bold"><CalendarClock className="size-4 text-primary" />My saved reports</h3>
        {workspaceError ? <div className="mt-2 text-sm text-destructive" role="alert">{workspaceError}<Button className="ml-2" variant="outline" size="sm" onClick={() => void reload()}>Retry</Button></div> : !workspace ? <p role="status" className="mt-2 text-sm text-muted-foreground">Loading saved formats…</p> : !workspace.saved.length ? <StudioEmpty icon={Bookmark} title="Your best reports, ready to reuse" description="Save a report after previewing it. Its columns, filters and schedule will be waiting here." action={<Button variant="outline" onClick={() => setView("create")}>Create a report<ArrowRight className="size-4" /></Button>} /> : <div className="mt-5 grid gap-4 md:grid-cols-2">{workspace.saved.map(saved => <div key={saved.id} className="flex flex-col items-start justify-between gap-5 rounded-xl border bg-muted/10 p-4"><div><p className="text-sm font-semibold">{saved.name}</p><p className="mt-1 text-xs text-muted-foreground">{STUDIO_CATALOG[saved.config.kind].title} · {saved.schedule === "NONE" ? "On demand" : `${saved.schedule.toLowerCase()} · next ${saved.nextRunAt ? new Date(saved.nextRunAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) + " IST" : "not scheduled"}`}</p></div><div className="flex items-center gap-2"><Button size="sm" variant="outline" disabled={busy} onClick={() => { update(saved.config); setSavedId(saved.id); setName(saved.name); setSchedule(saved.schedule as StudioSchedule); setView("create"); }}>Use format</Button>{saved.lastJobId && <button type="button" className="text-xs text-primary underline" onClick={() => setView("history")}>Latest export</button>}<Button size="icon" variant="ghost" disabled={busy} aria-label={`Remove ${saved.name} and schedule`} onClick={() => void run(async () => { const removed = await deleteStudioReport(schoolSlug, saved.id); if (!removed.ok) throw new Error(removed.error); if (savedId === saved.id) { setSavedId(""); setName(""); setSchedule("NONE"); } await reload(); })}><Trash2 className="size-4" /></Button></div></div>)}</div>}
      </section>
</TabsContent>
          <TabsContent value="reviews" className="mt-5">
            {workspaceError ? <section className="rounded-2xl border bg-card p-5 sm:p-6"><div className="text-sm text-destructive" role="alert">{workspaceError}<Button className="ml-2" variant="outline" size="sm" onClick={() => void reload()}>Retry</Button></div></section> : !workspace ? <section className="rounded-2xl border bg-card p-5 sm:p-6"><p role="status" className="text-sm text-muted-foreground">Loading report reviews…</p></section> : !workspace.reviews.length ? <div className="rounded-2xl border bg-card p-5"><StudioEmpty icon={ClipboardCheck} title="Keep the next step in view" description="Assign a review from a generated report. Track its owner, due date and follow-up evidence here." action={<Button variant="outline" onClick={() => setView("create")}>Build a report<ArrowRight className="size-4" /></Button>} /></div> : <section className="space-y-5 rounded-2xl border bg-card p-5 sm:p-6"><div><h3 className="font-bold">Report reviews and outcomes</h3><p className="mt-1 text-xs text-muted-foreground">Refresh evidence for a follow-up period and record your observation. Changes in counts or totals alone do not establish improvement or causation.</p></div>{workspace.reviews.map(review => <article key={review.id} className="space-y-3 rounded-xl border p-3"><div className="flex flex-wrap justify-between gap-2"><div><h4 className="font-semibold">{review.title}</h4><p className="mt-1 text-xs text-muted-foreground">{review.owner} · {review.status.replaceAll("_", " ")} · Due {review.dueAt ? new Date(review.dueAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }) : "not set"}</p></div><Button size="sm" variant="outline" disabled={busy} onClick={() => { update(review.config); setView("create"); }}>Open baseline format</Button></div>
        <Evidence label="Baseline" value={review.baseline} />{review.note && <p className="text-sm">Latest observation: {review.note}</p>}<Evidence label="Latest review evidence" value={review.evidence} />
        <form className="grid gap-2 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); const data = new FormData(e.currentTarget); void run(async () => { const outcome = await recordStudioOutcome(schoolSlug, { id: review.id, from: data.get("from"), to: data.get("to"), note: data.get("note") }); if (!outcome.ok) throw new Error(outcome.error); toast.success("Review observation recorded."); await reload(); }); }}>
          <label className="space-y-1 text-xs font-medium">Follow-up from<Input type="date" name="from" required defaultValue={review.config.from} /></label><label className="space-y-1 text-xs font-medium">Follow-up to<Input type="date" name="to" required defaultValue={review.config.to} /></label>
          <label className="space-y-1 text-xs font-medium sm:col-span-2">Observation<textarea name="note" className="w-full rounded-xl border bg-background p-2 text-sm" required minLength={10} maxLength={1500} rows={2} placeholder="What changed, what was checked and what should happen next?" /></label><Button size="sm" variant="outline" type="submit" disabled={busy}>Record refreshed evidence</Button>
        </form><StrategicWorkflowUpdateForm schoolSlug={schoolSlug} workflowId={review.id} status={review.status} onUpdated={reload} /></article>)}</section>}
          </TabsContent>
          {standardReports && <TabsContent value="standard" className="mt-5 space-y-5">{standardReports}</TabsContent>}
          {history && <TabsContent value="history" className="mt-5">{history}</TabsContent>}
        </Tabs>
        {view !== "create" && error && <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
      </div>
    {report && <div className="studio-print-sheet hidden"><p className="text-xs">SchoolDB · Ask, Report, Act</p><h1 className="mt-2 text-2xl font-bold">{report.school}</h1><h2 className="mt-1 text-xl font-semibold">{report.title}</h2><p className="my-3 text-sm">{report.academicYear} · {report.className} · {report.sectionName} · {report.config.from} to {report.config.to}<br />Generated {new Date(report.generatedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST · {report.rows.length} rows</p><ReportTable report={report} rows={report.rows} /><p className="mt-3 text-sm">{Object.entries(report.totals).map(([key, value]) => `${labels[key]}: ${display(value)}`).join(" · ")}</p><ul className="mt-3 list-disc pl-4 text-xs">{report.notes.map(note => <li key={note}>{note}</li>)}</ul></div>}
    <style>{`@media print { body.schooldb-studio-print * { visibility: hidden; } body.schooldb-studio-print .studio-print-sheet, body.schooldb-studio-print .studio-print-sheet * { visibility: visible; } body.schooldb-studio-print .studio-print-sheet { display: block !important; position: absolute; inset: 0; padding: 20px; background: white; color: black; } body.schooldb-studio-print .studio-print-sheet table { font-size: 10px; } body.schooldb-studio-print .studio-print-sheet tr { break-inside: avoid; } body.schooldb-studio-print .studio-print-sheet .overflow-x-auto { overflow: visible; } body.schooldb-studio-print .studio-print-sheet th { white-space: normal; } }`}</style>
  </section>
  );
}

function ReportTable({ report, rows }: { report: StudioResult; rows: StudioRow[] }) {
  const labels: Record<string, string> = STUDIO_CATALOG[report.config.kind].columns;
  if (!report.rows.length) return <p className="rounded-xl bg-muted/20 p-5 text-sm text-muted-foreground">No records match this report. Check your filters and the report notes.</p>;
  const groupKey = report.config.groupBy;
  const groups = new Map<string, StudioRow[]>();
  if (groupKey) for (const row of report.rows) { const key = String(row[groupKey] ?? "Unavailable"); const group = groups.get(key) ?? []; group.push(row); groups.set(key, group); }
  return <div className="overflow-x-auto rounded-xl border border-border/80"><table className="w-full text-left text-sm"><thead className="bg-muted/35"><tr>{report.config.columns.map(key => <th key={key} scope="col" className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold text-muted-foreground">{labels[key]}</th>)}</tr></thead><tbody>{rows.map((row, index) => {
    const group = groupKey && (index === 0 || row[groupKey] !== rows[index - 1][groupKey]);
    const key = String(row[groupKey] ?? "Unavailable");
    return <Fragment key={index}>{group && <tr className="border-t bg-muted/20"><th scope="rowgroup" colSpan={report.config.columns.length} className="px-3 py-2 text-xs font-semibold">{labels[groupKey]}: {key} · {groups.get(key)?.length ?? 0} rows in full report</th></tr>}<tr className="border-t border-border/60 transition-colors hover:bg-muted/20">{report.config.columns.map(key => <td key={key} className="px-3 py-3 align-top text-xs tabular-nums">{display(row[key])}</td>)}</tr></Fragment>;
  })}</tbody></table></div>;
}
function Evidence({ label, value }: { label: string; value: unknown }) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const e = value as { generatedAt?: string; rows?: number; from?: string; to?: string; totals?: Record<string, number> };
  if (typeof e.rows !== "number") return null;
  return <p className="rounded-lg bg-muted/30 p-2 text-xs"><span className="font-semibold">{label}:</span> {e.rows} rows{e.from && e.to ? ` · ${e.from} to ${e.to}` : ""}{Object.entries(e.totals ?? {}).map(([key, v]) => ` · ${key}: ${display(v)}`).join("")}{e.generatedAt ? ` · ${new Date(e.generatedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST` : ""}</p>;
}

function PreviewMetric({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0 px-3 py-3 sm:px-4"><p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-1 truncate text-lg font-semibold tabular-nums">{value}</p></div>;
}

function StudioEmpty({ icon: Icon, title, description, action }: { icon: typeof Bookmark; title: string; description: string; action: ReactNode }) {
  return <div className="flex flex-col items-center px-4 py-16 text-center"><span className="flex size-14 items-center justify-center rounded-2xl border bg-muted/25 text-primary"><Icon className="size-6" /></span><h3 className="mt-5 text-lg font-semibold tracking-tight">{title}</h3><p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">{description}</p><div className="mt-6">{action}</div></div>;
}

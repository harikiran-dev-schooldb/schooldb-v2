"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Bookmark,
  BookOpenCheck,
  CalendarCheck2,
  CalendarClock,
  ChartNoAxesCombined,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  ClipboardCheck,
  Columns3,
  Download,
  FileChartColumn,
  FileSpreadsheet,
  History,
  IndianRupee,
  LayoutGrid,
  ListFilter,
  LoaderCircle,
  PanelTop,
  Plus,
  Printer,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserRoundPlus,
} from "lucide-react";
import { toast } from "sonner";

import { PaginationBar } from "@/components/common/PaginationBar";
import { AcademicYearSelect } from "@/components/common/select/AcademicYearSelect";
import { AcademicBranchSelect } from "@/components/common/select/AcademicBranchSelect";
import { ClassSelect } from "@/components/common/select/ClassSelect";
import { SectionSelect } from "@/components/common/select/SectionSelect";
import { SyllabusSelect } from "@/components/common/select/SyllabusSelect";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { StrategicWorkflowUpdateForm } from "@/features/strategic-workflows/StrategicWorkflowUpdateForm";
import { cn } from "@/lib/utils";

import {
  auditStudioPrint,
  createStudioReview,
  deleteStudioReport,
  downloadStudioCsv,
  exportStudioReport,
  interpretStudioRequest,
  loadStudioWorkspace,
  previewStudioReport,
  recordStudioOutcome,
  saveStudioReport,
} from "./studio-actions";
import {
  defaultStudioColumns,
  STUDIO_CATALOG,
  type StudioConfig,
  type StudioKind,
  type StudioRow,
  type StudioSchedule,
} from "./studio-core";
import type { StudioResult } from "./studio.service";

type Workspace = Extract<
  Awaited<ReturnType<typeof loadStudioWorkspace>>,
  { ok: true }
>["data"];
type Scope = Pick<
  StudioConfig,
  "academicYearId" | "syllabusId" | "branchId" | "classId" | "sectionId" | "from" | "to"
>;

const emptySubscribe = () => () => {};
function useIsClient() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

const examples = [
  "Class 8 attendance below 75% this month",
  "Outstanding fees this academic year",
  "Subject performance last month",
  "Admissions this month",
  "Management summary this month",
];
const display = (value: string | number | null | undefined) =>
  value == null
    ? "Unavailable"
    : typeof value === "number"
      ? value.toLocaleString("en-IN", { maximumFractionDigits: 2 })
      : value;

type StudioView = "create" | "saved" | "reviews" | "standard" | "history";
const REPORT_CHOICES = {
  attendance: {
    title: "Attendance",
    description: "Find students needing support",
    icon: CalendarCheck2,
    tone: "bg-primary/12 text-primary dark:bg-primary/20 dark:text-primary",
  },
  fees: {
    title: "Outstanding fees",
    description: "Review balances and terms",
    icon: IndianRupee,
    tone: "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/20 dark:text-brand-accent",
  },
  academics: {
    title: "Academics",
    description: "Understand subject performance",
    icon: BookOpenCheck,
    tone: "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/20 dark:text-brand-accent",
  },
  admissions: {
    title: "Admissions",
    description: "Follow enquiries and progress",
    icon: UserRoundPlus,
    tone: "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/20 dark:text-brand-accent",
  },
  management: {
    title: "Management",
    description: "See the school-wide picture",
    icon: ChartNoAxesCombined,
    tone: "bg-primary/12 text-primary",
  },
} as const;

function reviewStatusVariant(status: string) {
  switch (status.toUpperCase()) {
    case "COMPLETED":
      return "success" as const;
    case "IN_PROGRESS":
      return "info" as const;
    case "CANCELLED":
      return "outline" as const;
    default:
      return "warning" as const;
  }
}

export function ReportStudio({
  schoolSlug,
  initial,
  initialKind = "attendance",
  initialView = "create",
  standardReports,
  history,
}: {
  schoolSlug: string;
  initial: Scope;
  initialKind?: StudioKind;
  initialView?: string;
  standardReports?: ReactNode;
  history?: ReactNode;
}) {
  const isClient = useIsClient();
  const [view, setView] = useState<StudioView>(
    ["create", "saved", "reviews", "standard", "history"].includes(initialView)
      ? (initialView as StudioView)
      : "create",
  );
  const [config, setConfig] = useState<StudioConfig>({
    ...initial,
    kind: initialKind,
    columns: defaultStudioColumns(initialKind),
    groupBy: "",
    sortBy: "",
    threshold: 75,
    term: "",
    descending: false,
  });
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [workspaceError, setWorkspaceError] = useState("");
  const [report, setReport] = useState<StudioResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [question, setQuestion] = useState("");
  const [name, setName] = useState("");
  const [savedId, setSavedId] = useState("");
  const [schedule, setSchedule] = useState<StudioSchedule>("NONE");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewOwner, setReviewOwner] = useState("");
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [sortingOpen, setSortingOpen] = useState(false);
  const [loadedAt, setLoadedAt] = useState(0);
  const [jobId, setJobId] = useState("");
  const scopeRef = useRef<HTMLDivElement>(null);

  const reload = useCallback(async () => {
    const loaded = await loadStudioWorkspace(schoolSlug);
    if (loaded.ok) {
      setWorkspace(loaded.data);
      setLoadedAt(Date.now());
      setWorkspaceError("");
      setConfig((current) =>
        loaded.data.kinds.includes(current.kind)
          ? current
          : {
              ...current,
              kind: loaded.data.kinds[0],
              columns: defaultStudioColumns(loaded.data.kinds[0]),
              groupBy: "",
              sortBy: "",
              term: "",
              sectionId: "",
            },
      );
    } else setWorkspaceError(loaded.error);
  }, [schoolSlug]);

  useEffect(() => {
    const timer = window.setTimeout(() => void reload(), 0);
    return () => window.clearTimeout(timer);
  }, [reload]);

  useEffect(() => {
    const cleanup = () => document.body.classList.remove("schooldb-studio-print");
    window.addEventListener("afterprint", cleanup);
    return () => {
      cleanup();
      window.removeEventListener("afterprint", cleanup);
    };
  }, []);

  function update(patch: Partial<StudioConfig>) {
    setConfig((current) => ({ ...current, ...patch }));
    setReport(null);
    setJobId("");
    setError("");
    setPage(1);
    setReviewOpen(false);
  }

  function changeKind(kind: StudioKind) {
    update({
      kind,
      columns: defaultStudioColumns(kind),
      groupBy: "",
      sortBy: "",
      term: "",
      ...(kind === "admissions" ? { sectionId: "" } : {}),
    });
  }

  async function run(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to complete this request.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function generate() {
    if (
      !config.academicYearId ||
      !config.from ||
      !config.to ||
      !config.columns.length ||
      config.from > config.to
    ) {
      setError(
        "Choose an academic year, report columns and a valid date range before generating.",
      );
      return;
    }
    await run(async () => {
      setReport(null);
      setJobId("");
      const result = await previewStudioReport(schoolSlug, config);
      if (!result.ok) throw new Error(result.error);
      setReport(result.data);
      setPage(1);
    });
  }

  async function ask() {
    await run(async () => {
      const proposed = await interpretStudioRequest(
        schoolSlug,
        question,
        config,
        { syllabusId: config.syllabusId, branchId: config.branchId },
      );
      if (!proposed.ok) throw new Error(proposed.error);
      update(proposed.data);
      toast.success(
        "Report filters prepared. Review them, then generate your report.",
      );
      scopeRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  async function save() {
    await run(async () => {
      const result = await saveStudioReport(schoolSlug, {
        ...(savedId ? { id: savedId } : {}),
        name,
        config,
        schedule,
      });
      if (!result.ok) throw new Error(result.error);
      toast.success("Report format saved.");
      setSavedId(result.data);
      await reload();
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
      const url = URL.createObjectURL(
        new Blob([result.data.contents], { type: "text/csv;charset=utf-8" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = result.data.filename;
      link.click();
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
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          window.print();
          document.body.classList.remove("schooldb-studio-print");
        }),
      );
    });
  }

  const catalog = STUDIO_CATALOG[config.kind];
  const labels: Record<string, string> = catalog.columns;
  const totalPages = report ? Math.max(1, Math.ceil(report.rows.length / pageSize)) : 1;
  const safePage = Math.min(page, totalPages);
  const pageRows = report?.rows.slice((safePage - 1) * pageSize, safePage * pageSize) ?? [];
  const kinds = workspace?.kinds ?? (Object.keys(STUDIO_CATALOG) as StudioKind[]);
  const invalidDateRange = Boolean(config.from && config.to && config.from > config.to);
  const overdueReviewCount =
    workspace && loadedAt > 0
      ? workspace.reviews.filter(
          (review) =>
            review.dueAt &&
            new Date(review.dueAt).getTime() < loadedAt &&
            !["COMPLETED", "CANCELLED"].includes(review.status),
        ).length
      : 0;

  return (
    <section id="report-studio" className="min-w-0 space-y-5">
      <div className="space-y-5 print:hidden">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
              <FileChartColumn className="size-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold tracking-tight">Report Studio</h2>
              <p className="text-xs text-muted-foreground">
                From a school question to a verified report and tracked action.
              </p>
            </div>
          </div>
          <Button asChild variant="outline" size="sm" className="h-9 rounded-xl px-3.5 text-xs font-semibold">
            <Link href={`/${schoolSlug}/management-analytics`}>
              <ChartNoAxesCombined className="size-4 text-primary" />
              Decision intelligence
              <ArrowUpRight className="size-3.5" />
            </Link>
          </Button>
        </header>

        <Tabs
          value={view}
          onValueChange={(value) => setView(value as StudioView)}
          className="min-w-0"
        >
          <div className="max-w-full overflow-x-auto pb-1">
            <TabsList className="w-max min-w-full justify-start gap-1 rounded-2xl border border-border/80 bg-card p-1 shadow-xs sm:min-w-0">
              <TabsTrigger value="create" className="rounded-xl text-xs font-semibold">
                <Plus className="mr-1.5 size-3.5" />
                Create report
              </TabsTrigger>
              <TabsTrigger value="saved" className="rounded-xl text-xs font-semibold">
                <Bookmark className="mr-1.5 size-3.5" />
                Saved reports
                {workspace && (
                  <span className="ml-1.5 rounded-full bg-current/12 px-1.5 py-0.5 text-[10px] leading-none font-bold tabular-nums">
                    {workspace.saved.length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="reviews" className="rounded-xl text-xs font-semibold">
                <ClipboardCheck className="mr-1.5 size-3.5" />
                Reviews
                {workspace && workspace.reviews.length > 0 && (
                  <span
                    className={cn(
                      "ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] leading-none font-bold tabular-nums",
                      overdueReviewCount > 0 && view !== "reviews"
                        ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                        : "bg-current/12",
                    )}
                  >
                    {workspace.reviews.length}
                  </span>
                )}
              </TabsTrigger>
              {standardReports && (
                <TabsTrigger value="standard" className="rounded-xl text-xs font-semibold">
                  <LayoutGrid className="mr-1.5 size-3.5" />
                  Standard reports
                </TabsTrigger>
              )}
              {history && (
                <TabsTrigger value="history" className="rounded-xl text-xs font-semibold">
                  <History className="mr-1.5 size-3.5" />
                  Export history
                </TabsTrigger>
              )}
            </TabsList>
          </div>

          {/* ================= TAB 1: CREATE REPORT ================= */}
          <TabsContent value="create" className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5" aria-label="Choose a report">
              {kinds.map((kind) => {
                const choice = REPORT_CHOICES[kind];
                const Icon = choice.icon;
                const active = kind === config.kind;
                return (
                  <button
                    key={kind}
                    type="button"
                    aria-pressed={active}
                    disabled={busy}
                    onClick={() => changeKind(kind)}
                    className={cn(
                      "group relative flex min-w-0 flex-col items-start rounded-2xl border bg-card p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
                      active
                        ? "border-primary/50 bg-primary/[0.03] shadow-sm ring-1 ring-primary/30"
                        : "border-border/80 hover:border-primary/35 hover:bg-muted/20",
                    )}
                  >
                    <span className={cn("mb-2.5 flex size-9 items-center justify-center rounded-xl", choice.tone)}>
                      <Icon className="size-4" />
                    </span>
                    {active && <CircleCheck className="absolute right-3 top-3 size-4 text-primary" />}
                    <span className="text-sm font-bold leading-snug text-foreground">
                      {choice.title}
                    </span>
                    <span className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                      {choice.description}
                    </span>
                  </button>
                );
              })}
            </div>

            <section
              ref={scopeRef}
              className="premium-card min-w-0 overflow-hidden rounded-2xl bg-card p-4 sm:px-5 sm:py-4"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <SlidersHorizontal className="size-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold tracking-tight">Report scope</h3>
                    <p className="text-[11px] text-muted-foreground">
                      Choose filters, columns, and sort order. Preview first, download when you’re ready.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    aria-expanded={columnsOpen}
                    onClick={() => setColumnsOpen((open) => !open)}
                    className={cn(
                      "h-8 gap-1.5 rounded-xl px-3 text-xs font-semibold",
                      columnsOpen && "border-primary/40 bg-primary/[0.06] text-primary",
                    )}
                  >
                    <Columns3 className="size-3.5 text-primary" />
                    Columns
                    <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] leading-none font-bold tabular-nums text-primary">
                      {config.columns.length}
                    </span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    aria-expanded={sortingOpen}
                    onClick={() => setSortingOpen((open) => !open)}
                    className={cn(
                      "h-8 gap-1.5 rounded-xl px-3 text-xs font-semibold",
                      sortingOpen && "border-primary/40 bg-primary/[0.06] text-primary",
                    )}
                  >
                    <ListFilter className="size-3.5 text-primary" />
                    Group &amp; sort
                    {(config.groupBy || config.sortBy || config.descending) && (
                      <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
                    )}
                  </Button>
                </div>
              </div>

              <fieldset disabled={busy} className="min-w-0 space-y-3">
                <legend className="sr-only">Report configuration</legend>
                <div
                  className={cn(
                    "grid grid-cols-1 items-end gap-2 sm:grid-cols-2 md:grid-cols-4 xl:gap-1.5",
                    config.kind === "attendance"
                      ? "xl:grid-cols-[minmax(82px,0.88fr)_minmax(86px,0.9fr)_minmax(90px,0.96fr)_minmax(86px,0.9fr)_minmax(88px,0.92fr)_minmax(114px,1.12fr)_minmax(114px,1.12fr)_minmax(66px,0.62fr)_auto]"
                      : config.kind === "fees"
                        ? "xl:grid-cols-[minmax(82px,0.86fr)_minmax(84px,0.88fr)_minmax(88px,0.94fr)_minmax(84px,0.88fr)_minmax(86px,0.9fr)_minmax(112px,1.1fr)_minmax(112px,1.1fr)_minmax(84px,0.88fr)_auto]"
                        : "xl:grid-cols-[minmax(88px,0.9fr)_minmax(90px,0.95fr)_minmax(94px,1fr)_minmax(90px,0.95fr)_minmax(92px,0.95fr)_minmax(118px,1.15fr)_minmax(118px,1.15fr)_auto]",
                  )}
                >
                  <label className="grid min-w-0 gap-1 text-[11px] font-semibold text-muted-foreground">
                    <span className="truncate">Academic year</span>
                    <AcademicYearSelect
                      value={config.academicYearId}
                      triggerClassName="h-10 rounded-xl bg-card px-2 text-xs sm:h-9"
                      onChange={(academicYearId) => {
                        update({
                          academicYearId,
                          syllabusId: "",
                          branchId: "",
                          classId: "",
                          sectionId: "",
                        });
                      }}
                    />
                  </label>
                  <label className="grid min-w-0 gap-1 text-[11px] font-semibold text-muted-foreground">
                    <span className="truncate">Syllabus</span>
                    <SyllabusSelect
                      value={config.syllabusId}
                      allowAll
                      triggerClassName="h-10 rounded-xl bg-card px-2 text-xs sm:h-9"
                      onChange={(value) => {
                        update({
                          syllabusId: value,
                          branchId: "",
                          classId: "",
                          sectionId: "",
                        });
                      }}
                    />
                  </label>
                  <label className="grid min-w-0 gap-1 text-[11px] font-semibold text-muted-foreground">
                    <span className="truncate">Branch</span>
                    <AcademicBranchSelect
                      syllabusId={config.syllabusId}
                      value={config.branchId}
                      allowAll
                      triggerClassName="h-10 rounded-xl bg-card px-2 text-xs sm:h-9"
                      onChange={(value) => {
                        update({
                          branchId: value,
                          classId: "",
                          sectionId: "",
                        });
                      }}
                    />
                  </label>
                  <label className="grid min-w-0 gap-1 text-[11px] font-semibold text-muted-foreground">
                    <span className="truncate">Class</span>
                    <ClassSelect
                      syllabusId={config.syllabusId}
                      branchId={config.branchId}
                      value={config.classId}
                      allowAll
                      placeholder="All Classes"
                      triggerClassName="h-10 rounded-xl bg-card px-2 text-xs sm:h-9"
                      onChange={(classId) => update({ classId, sectionId: "" })}
                    />
                  </label>
                  <label className="grid min-w-0 gap-1 text-[11px] font-semibold text-muted-foreground">
                    <span className="truncate">Section</span>
                    {config.kind === "admissions" ? (
                      <span className="flex h-10 items-center truncate rounded-xl border bg-muted/35 px-2 text-xs font-medium text-muted-foreground sm:h-9">
                        All enquiries
                      </span>
                    ) : (
                      <SectionSelect
                        classId={config.classId}
                        value={config.sectionId}
                        allowAll
                        placeholder="All Sections"
                        triggerClassName="h-10 rounded-xl bg-card px-2 text-xs sm:h-9"
                        onChange={(sectionId) => update({ sectionId })}
                      />
                    )}
                  </label>
                  <label className="grid min-w-0 gap-1 text-[11px] font-semibold text-muted-foreground">
                    <span className="truncate">From</span>
                    <Input
                      className="h-10 min-w-0 rounded-xl bg-card px-2 text-xs sm:h-9"
                      type="date"
                      value={config.from}
                      onChange={(e) => update({ from: e.target.value })}
                    />
                  </label>
                  <label className="grid min-w-0 gap-1 text-[11px] font-semibold text-muted-foreground">
                    <span className="truncate">To</span>
                    <Input
                      className="h-10 min-w-0 rounded-xl bg-card px-2 text-xs sm:h-9"
                      type="date"
                      value={config.to}
                      onChange={(e) => update({ to: e.target.value })}
                    />
                  </label>

                  {config.kind === "attendance" && (
                    <label
                      className="grid min-w-0 gap-1 text-[11px] font-semibold text-muted-foreground"
                      title="Attendance below (%)"
                    >
                      <span className="truncate">Below (%)</span>
                      <Input
                        type="number"
                        aria-label="Attendance below (%)"
                        className="h-10 min-w-0 rounded-xl bg-card px-2 text-xs sm:h-9"
                        min={0}
                        max={100}
                        step="0.1"
                        value={config.threshold}
                        onChange={(e) => {
                          const parsed = Number(e.target.value);
                          if (Number.isFinite(parsed)) {
                            update({ threshold: Math.min(100, Math.max(0, parsed)) });
                          }
                        }}
                      />
                    </label>
                  )}

                  {config.kind === "fees" && (
                    <label
                      className="grid min-w-0 gap-1 text-[11px] font-semibold text-muted-foreground"
                      title="Term name (optional)"
                    >
                      <span className="truncate">Term</span>
                      <Input
                        aria-label="Term name (optional)"
                        className="h-10 min-w-0 rounded-xl bg-card px-2 text-xs sm:h-9"
                        value={config.term}
                        maxLength={100}
                        placeholder="All terms"
                        onChange={(e) => update({ term: e.target.value })}
                      />
                    </label>
                  )}

                  <Button
                    className="h-10 w-full whitespace-nowrap rounded-xl bg-gradient-to-b from-primary to-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-sm hover:from-primary/90 hover:to-primary/90 sm:col-span-2 md:col-span-4 sm:h-9 xl:col-span-1 xl:w-auto"
                    type="button"
                    aria-label="Generate report"
                    onClick={() => void generate()}
                    disabled={
                      !config.academicYearId ||
                      !config.from ||
                      !config.to ||
                      !config.columns.length ||
                      invalidDateRange
                    }
                  >
                    {busy ? (
                      <LoaderCircle className="size-3.5 animate-spin" />
                    ) : (
                      <FileChartColumn className="size-3.5" />
                    )}
                    {busy ? "Preparing…" : "Generate"}
                  </Button>
                </div>

                {invalidDateRange && (
                  <p className="text-xs text-destructive">
                    From date must be on or before To date.
                  </p>
                )}

                {columnsOpen && (
                  <div className="grid gap-4 rounded-xl border border-border/75 bg-muted/15 p-3.5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
                    <div>
                      <p className="mb-2 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                        Select columns
                      </p>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
                        {Object.entries(labels).map(([key, label]) => (
                          <label key={key} className="flex cursor-pointer items-center gap-2 text-xs">
                            <Checkbox
                              checked={config.columns.includes(key)}
                              onCheckedChange={(checked) =>
                                update({
                                  columns:
                                    checked === true
                                      ? [...config.columns, key]
                                      : config.columns.filter((c) => c !== key),
                                })
                              }
                            />
                            <span>{label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                    <div className="border-t border-border/60 pt-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4">
                      <p className="mb-2 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                        Column order ({config.columns.length})
                      </p>
                      <ol className="flex flex-wrap gap-1.5">
                        {config.columns.map((key, index) => (
                          <li
                            key={key}
                            className="flex items-center gap-1.5 rounded-lg border border-border/70 bg-card px-2 py-1 text-xs"
                          >
                            <span className="truncate">
                              <span className="mr-1 font-semibold text-muted-foreground tabular-nums">
                                {index + 1}.
                              </span>
                              {labels[key]}
                            </span>
                            <div className="flex shrink-0">
                              {[-1, 1].map((direction) => (
                                <button
                                  key={direction}
                                  type="button"
                                  className="rounded p-0.5 hover:bg-muted disabled:opacity-25"
                                  aria-label={`Move ${labels[key]} ${direction < 0 ? "earlier" : "later"}`}
                                  disabled={
                                    index + direction < 0 ||
                                    index + direction >= config.columns.length
                                  }
                                  onClick={() => {
                                    const columns = [...config.columns];
                                    [columns[index], columns[index + direction]] = [
                                      columns[index + direction],
                                      columns[index],
                                    ];
                                    update({ columns });
                                  }}
                                >
                                  {direction < 0 ? (
                                    <ArrowUp className="size-3" />
                                  ) : (
                                    <ArrowDown className="size-3" />
                                  )}
                                </button>
                              ))}
                            </div>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>
                )}

                {sortingOpen && (
                  <div className="grid grid-cols-1 items-end gap-3 rounded-xl border border-border/75 bg-muted/15 p-3.5 sm:grid-cols-3">
                    <label className="grid gap-1 text-[11px] font-semibold text-muted-foreground">
                      Group by
                      <Select
                        value={config.groupBy || "NONE"}
                        onValueChange={(value) =>
                          update({ groupBy: value === "NONE" ? "" : value })
                        }
                      >
                        <SelectTrigger className="h-9 rounded-xl bg-card text-xs">
                          <SelectValue placeholder="No grouping" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="NONE">No grouping</SelectItem>
                          {catalog.groups.map((key) => (
                            <SelectItem key={key} value={key}>
                              {labels[key]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </label>
                    <label className="grid gap-1 text-[11px] font-semibold text-muted-foreground">
                      Sort by
                      <Select
                        value={config.sortBy || "DEFAULT"}
                        onValueChange={(value) =>
                          update({ sortBy: value === "DEFAULT" ? "" : value })
                        }
                      >
                        <SelectTrigger className="h-9 rounded-xl bg-card text-xs">
                          <SelectValue placeholder="Default order" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="DEFAULT">Default order</SelectItem>
                          {Object.entries(labels).map(([key, label]) => (
                            <SelectItem key={key} value={key}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </label>
                    <label className="flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-border/70 bg-card px-3 text-xs font-medium">
                      <Checkbox
                        checked={config.descending}
                        onCheckedChange={(checked) =>
                          update({ descending: checked === true })
                        }
                      />
                      <span>Descending within groups</span>
                    </label>
                  </div>
                )}
              </fieldset>
            </section>

            {error && (
              <p role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/5 p-3 text-sm text-destructive">
                <CircleAlert className="mt-0.5 size-4 shrink-0" />
                {error}
              </p>
            )}

            <div className="min-w-0" aria-busy={busy}>
                {report ? (
                  <section
                    className="premium-card space-y-4 rounded-2xl bg-card p-4 sm:p-5"
                    aria-live="polite"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-[10.5px] font-bold tracking-[0.14em] text-primary uppercase">
                          Live preview
                        </p>
                        <h3 className="mt-0.5 text-lg font-bold tracking-tight">
                          {report.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {report.academicYear} · {report.syllabusName} ·{" "}
                          {report.branchName} · {report.className} ·{" "}
                          {report.sectionName} · {report.config.from} to{" "}
                          {report.config.to}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                          {report.rows.length.toLocaleString("en-IN")} rows · Generated{" "}
                          {new Date(report.generatedAt).toLocaleString("en-IN", {
                            timeZone: "Asia/Kolkata",
                          })}{" "}
                          IST
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9 rounded-xl border-emerald-600/25 bg-emerald-50/70 text-xs font-semibold text-emerald-800 hover:bg-emerald-100/70 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                          disabled={busy}
                          onClick={() => void workbook()}
                        >
                          <FileSpreadsheet className="size-4" />
                          Excel
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9 rounded-xl text-xs font-semibold"
                          disabled={busy}
                          onClick={() => void csv()}
                        >
                          <Download className="size-4" />
                          CSV
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9 rounded-xl text-xs font-semibold"
                          disabled={busy}
                          onClick={() => void print()}
                        >
                          <Printer className="size-4" />
                          Print / PDF
                        </Button>
                      </div>
                    </div>

                    {jobId && (
                      <p role="status" className="rounded-xl border border-primary/20 bg-primary/5 px-3.5 py-2.5 text-xs font-medium text-primary">
                        Workbook queued.{" "}
                        <button
                          type="button"
                          onClick={() => setView("history")}
                          className="font-bold underline underline-offset-2"
                        >
                          Open export history
                        </button>{" "}
                        to check progress and download.
                      </p>
                    )}

                    <div className="grid grid-cols-1 divide-y overflow-hidden rounded-xl border border-border/80 bg-muted/20 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                      <PreviewMetric
                        label="Matching rows"
                        value={report.rows.length.toLocaleString("en-IN")}
                      />
                      <PreviewMetric
                        label="Selected columns"
                        value={String(report.config.columns.length)}
                      />
                      <PreviewMetric
                        label="Grouping"
                        value={
                          report.config.groupBy
                            ? labels[report.config.groupBy]
                            : "None"
                        }
                      />
                    </div>

                    <ReportTable report={report} rows={pageRows} />

                    {report.rows.length > pageSize && (
                      <PaginationBar
                        page={safePage}
                        pageSize={pageSize}
                        totalItems={report.rows.length}
                        itemLabel="rows"
                        pageSizeOptions={[25, 50, 100]}
                        onPageChange={setPage}
                        onPageSizeChange={(next) => {
                          setPageSize(next);
                          setPage(1);
                        }}
                      />
                    )}

                    {!!Object.keys(report.totals).length && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-primary/15 bg-primary/[0.04] px-3.5 py-2.5 text-xs font-semibold tabular-nums">
                        {Object.entries(report.totals).map(([key, value]) => (
                          <span key={key}>
                            <span className="text-muted-foreground">
                              {labels[key]}:
                            </span>{" "}
                            <span className="text-foreground">{display(value)}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <details className="flex-1 rounded-xl border border-border/75 bg-muted/15 px-3.5 py-2.5">
                        <summary className="cursor-pointer text-xs font-semibold">
                          How this report is calculated
                        </summary>
                        <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-muted-foreground">
                          {report.notes.map((note) => (
                            <li key={note}>{note}</li>
                          ))}
                        </ul>
                      </details>
                      <Button asChild variant="outline" size="sm" className="h-9 rounded-xl text-xs font-semibold">
                        <Link href={`/${schoolSlug}/${catalog.source}`}>
                          Open source records
                          <ArrowRight className="size-3.5" />
                        </Link>
                      </Button>
                    </div>

                    <details className="rounded-xl border border-border/80 bg-muted/10 p-4">
                      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-bold">
                        <span className="flex items-center gap-2">
                          <Save className="size-4 text-primary" />
                          Save this report &amp; schedule
                        </span>
                        <ChevronDown className="size-4 text-muted-foreground" />
                      </summary>
                      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_168px_auto]">
                        <label className="space-y-1 text-xs font-semibold text-foreground/80">
                          Format name
                          <Input
                            className="h-9 bg-card"
                            value={name}
                            maxLength={100}
                            placeholder="Monthly Class 8 attendance"
                            onChange={(e) => setName(e.target.value)}
                          />
                        </label>
                        <label className="space-y-1 text-xs font-semibold text-foreground/80">
                          Schedule
                          <Select
                            value={schedule}
                            onValueChange={(value) =>
                              setSchedule(value as StudioSchedule)
                            }
                          >
                            <SelectTrigger className="h-9 bg-card text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="NONE">On demand</SelectItem>
                              <SelectItem value="WEEKLY">Weekly</SelectItem>
                              <SelectItem value="MONTHLY">Monthly</SelectItem>
                            </SelectContent>
                          </Select>
                        </label>
                        <Button
                          className="h-9 self-end rounded-xl text-xs font-semibold"
                          variant="outline"
                          disabled={busy || name.trim().length < 3 || !workspace}
                          onClick={() => void save()}
                        >
                          <Save className="size-3.5" />
                          {savedId ? "Update format" : "Save format"}
                        </Button>
                      </div>
                      {savedId && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="mt-2 h-8 text-xs"
                          disabled={busy}
                          onClick={() => {
                            setSavedId("");
                            setName("");
                            setSchedule("NONE");
                          }}
                        >
                          Save as a new format instead
                        </Button>
                      )}
                      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
                        Schedules prepare private Excel workbooks at the next daily processing run after 08:00 IST: weekly after seven days, monthly on the first. No messages are sent to families.
                      </p>
                    </details>

                    {workspace?.canReview && (
                      <div className="space-y-3">
                        <Button
                          variant="outline"
                          type="button"
                          className="h-9 rounded-xl text-xs font-semibold"
                          onClick={() => setReviewOpen((v) => !v)}
                        >
                          <ClipboardCheck className="size-4 text-primary" />
                          Assign report review
                        </Button>
                        {reviewOpen && (
                          <form
                            className="grid gap-3 rounded-xl border border-primary/20 bg-primary/[0.02] p-4 sm:grid-cols-2"
                            onSubmit={(e) => {
                              e.preventDefault();
                              const data = new FormData(e.currentTarget);
                              void run(async () => {
                                const result = await createStudioReview(
                                  schoolSlug,
                                  {
                                    config,
                                    title: data.get("title"),
                                    objective: data.get("objective"),
                                    ownerUserId: reviewOwner,
                                    due: data.get("due"),
                                  },
                                );
                                if (!result.ok) throw new Error(result.error);
                                toast.success("Report review assigned.");
                                setReviewOpen(false);
                                setReviewOwner("");
                                await reload();
                              });
                            }}
                          >
                            <label className="space-y-1 text-xs font-semibold sm:col-span-2">
                              Review title
                              <Input
                                name="title"
                                className="h-9 bg-card"
                                defaultValue={`Review ${report.title.toLowerCase()}`}
                                required
                                minLength={3}
                                maxLength={180}
                              />
                            </label>
                            <label className="space-y-1 text-xs font-semibold">
                              Staff owner
                              <Select
                                value={reviewOwner}
                                onValueChange={setReviewOwner}
                              >
                                <SelectTrigger className="h-9 bg-card text-xs">
                                  <SelectValue placeholder="Choose staff" />
                                </SelectTrigger>
                                <SelectContent>
                                  {workspace.staff.map((s) => (
                                    <SelectItem key={s.id} value={s.id}>
                                      {s.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </label>
                            <label className="space-y-1 text-xs font-semibold">
                              Review by
                              <Input name="due" type="date" className="h-9 bg-card" required />
                            </label>
                            <label className="space-y-1 text-xs font-semibold sm:col-span-2">
                              Objective and expected outcome
                              <Textarea
                                name="objective"
                                className="bg-card text-sm"
                                rows={2}
                                required
                                minLength={10}
                                maxLength={2000}
                                placeholder="Agree support with the class teacher, then review attendance after 30 days."
                              />
                            </label>
                            <p className="text-[11px] text-muted-foreground sm:col-span-2">
                              The owner receives a confidential workflow with your objective. Raw report rows are not copied into the task.
                            </p>
                            <div className="sm:col-span-2">
                              <Button
                                type="submit"
                                size="sm"
                                className="h-9 rounded-xl px-4 text-xs font-semibold"
                                disabled={busy || !reviewOwner}
                              >
                                Assign review
                              </Button>
                            </div>
                          </form>
                        )}
                      </div>
                    )}
                  </section>
                ) : (
                  <section className="premium-card overflow-hidden rounded-2xl bg-card">
                    <div className="flex items-center justify-between border-b border-border/80 px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <PanelTop className="size-4 text-primary" />
                        <h3 className="text-sm font-bold">Report preview</h3>
                      </div>
                      <Badge variant="outline" className="rounded-full text-[10px]">
                        {catalog.title}
                      </Badge>
                    </div>
                    <div className="flex min-h-[410px] flex-col items-center justify-center px-5 py-10 text-center">
                      <div
                        className="w-full max-w-[280px] rounded-xl border border-border/80 bg-background p-4 shadow-sm"
                        aria-hidden="true"
                      >
                        <div className="mb-3.5 flex items-center gap-2 border-b pb-3">
                          <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            <FileChartColumn className="size-4" />
                          </span>
                          <div className="space-y-1.5">
                            <div className="h-2 w-28 rounded bg-muted-foreground/20" />
                            <div className="h-1.5 w-20 rounded bg-muted-foreground/12" />
                          </div>
                        </div>
                        {[0, 1, 2, 3].map((row) => (
                          <div
                            key={row}
                            className="grid grid-cols-[1.4fr_1fr_0.6fr] gap-4 border-b border-dashed py-2.5 last:border-0"
                          >
                            {[0, 1, 2].map((column) => (
                              <span
                                key={column}
                                className={cn(
                                  "h-1.5 rounded",
                                  row === 0
                                    ? "bg-primary/20"
                                    : "bg-muted-foreground/12",
                                )}
                              />
                            ))}
                          </div>
                        ))}
                      </div>
                      <h3 className="mt-6 text-base font-bold">
                        {busy
                          ? "Preparing your report…"
                          : "Your next decision starts here"}
                      </h3>
                      <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-muted-foreground">
                        {busy
                          ? "Checking the selected records and preparing your preview."
                          : "Choose a report and set its scope. Results, totals and export actions will appear here."}
                      </p>
                      <div className="mt-4 flex flex-wrap justify-center gap-2">
                        {["Excel", "CSV", "Print / PDF"].map((format) => (
                          <Badge key={format} variant="outline" className="text-[10px] font-semibold">
                            {format}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </section>
                )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void ask();
              }}
              className="premium-card relative overflow-hidden rounded-2xl border-primary/20 bg-gradient-to-br from-primary/[0.06] via-card to-card p-4 sm:p-5"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="size-4 text-primary" />
                <label htmlFor="studio-question" className="text-sm font-bold">
                  What would you like to know?
                </label>
                <span className="ml-auto hidden rounded-full border border-border/80 bg-card/85 px-2.5 py-0.5 text-[10px] font-semibold text-muted-foreground sm:inline-flex">
                  Natural language filters
                </span>
              </div>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <Input
                  id="studio-question"
                  className="h-11 rounded-xl bg-card text-sm shadow-none"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  maxLength={300}
                  disabled={busy}
                  placeholder="e.g. Class 8 attendance below 75% this month"
                />
                <Button
                  className="h-11 shrink-0 rounded-xl bg-gradient-to-b from-primary to-primary px-5 text-primary-foreground shadow-sm hover:from-primary/90 hover:to-primary/90"
                  disabled={busy || !question.trim()}
                  type="submit"
                >
                  {busy ? (
                    <LoaderCircle className="size-4 animate-spin" />
                  ) : (
                    <ArrowRight className="size-4" />
                  )}
                  Prepare report
                </Button>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] font-semibold text-muted-foreground">
                  Try asking
                </span>
                {examples.slice(0, 3).map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={busy}
                    className="rounded-full border border-border/75 bg-card/85 px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/35 hover:text-primary disabled:opacity-50"
                    onClick={() => setQuestion(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>
              <details className="mt-2.5 text-xs text-muted-foreground">
                <summary className="w-fit cursor-pointer underline-offset-4 hover:underline">
                  Supported questions
                </summary>
                <p className="mt-2 max-w-3xl leading-relaxed">
                  Use a report topic, exact class and section, attendance threshold, this month, last month, academic year, or two YYYY-MM-DD dates. Existing filters stay selected unless your question replaces them. Check the filters before generating.
                </p>
              </details>
            </form>
          </TabsContent>

          {/* ================= TAB 2: SAVED REPORTS ================= */}
          <TabsContent value="saved" className="mt-4">
            <section className="premium-card overflow-hidden rounded-2xl bg-card">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 px-5 py-4">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <CalendarClock className="size-4.5" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold tracking-tight">
                      My saved reports
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Reusable formats and automated scheduled Excel deliveries.
                    </p>
                  </div>
                </div>
                {workspace && (
                  <Badge variant="outline" className="rounded-full tabular-nums">
                    {workspace.saved.length} saved
                  </Badge>
                )}
              </div>

              <div className="p-5">
                {workspaceError ? (
                  <div className="flex items-center gap-3 rounded-xl border border-destructive/25 bg-destructive/5 p-4 text-sm text-destructive" role="alert">
                    <span className="flex-1">{workspaceError}</span>
                    <Button variant="outline" size="sm" onClick={() => void reload()}>
                      Retry
                    </Button>
                  </div>
                ) : !workspace ? (
                  <div className="grid gap-3 md:grid-cols-2" role="status">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="h-28 animate-pulse rounded-xl border bg-muted/40" />
                    ))}
                  </div>
                ) : !workspace.saved.length ? (
                  <StudioEmpty
                    icon={Bookmark}
                    title="Your best reports, ready to reuse"
                    description="Save a report after previewing it. Its columns, filters and schedule will be waiting here."
                    action={
                      <Button variant="outline" className="rounded-xl" onClick={() => setView("create")}>
                        Create a report
                        <ArrowRight className="size-4" />
                      </Button>
                    }
                  />
                ) : (
                  <div className="grid gap-3.5 md:grid-cols-2">
                    {workspace.saved.map((saved) => {
                      const choice = REPORT_CHOICES[saved.config.kind];
                      const Icon = choice.icon;
                      const isScheduled = saved.schedule !== "NONE";
                      return (
                        <article
                          key={saved.id}
                          className="group flex flex-col justify-between gap-4 rounded-2xl border border-border/80 bg-card p-4 transition-all hover:border-primary/35 hover:shadow-sm"
                        >
                          <div className="flex items-start gap-3">
                            <span
                              className={cn(
                                "flex size-10 shrink-0 items-center justify-center rounded-xl",
                                choice.tone,
                              )}
                            >
                              <Icon className="size-4.5" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="truncate text-sm font-bold text-foreground">
                                  {saved.name}
                                </h4>
                                <Badge variant={isScheduled ? "info" : "outline"} className="text-[10px]">
                                  {isScheduled
                                    ? saved.schedule.charAt(0) +
                                      saved.schedule.slice(1).toLowerCase()
                                    : "On demand"}
                                </Badge>
                              </div>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {STUDIO_CATALOG[saved.config.kind].title} ·{" "}
                                {saved.config.columns.length} columns
                              </p>
                              {isScheduled && (
                                <p className="mt-1 text-[11px] font-medium text-primary tabular-nums">
                                  Next run:{" "}
                                  {saved.nextRunAt
                                    ? `${new Date(saved.nextRunAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`
                                    : "Not scheduled"}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                className="h-8 rounded-lg px-3 text-xs font-semibold"
                                disabled={busy}
                                onClick={() => {
                                  update(saved.config);
                                  setSavedId(saved.id);
                                  setName(saved.name);
                                  setSchedule(saved.schedule as StudioSchedule);
                                  setView("create");
                                }}
                              >
                                Use format
                              </Button>
                              {saved.lastJobId && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-8 rounded-lg px-3 text-xs font-semibold"
                                  onClick={() => setView("history")}
                                >
                                  Latest export
                                </Button>
                              )}
                            </div>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-8 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                              disabled={busy}
                              aria-label={`Remove ${saved.name} and schedule`}
                              onClick={() =>
                                void run(async () => {
                                  const removed = await deleteStudioReport(
                                    schoolSlug,
                                    saved.id,
                                  );
                                  if (!removed.ok) throw new Error(removed.error);
                                  if (savedId === saved.id) {
                                    setSavedId("");
                                    setName("");
                                    setSchedule("NONE");
                                  }
                                  await reload();
                                })
                              }
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          </TabsContent>

          {/* ================= TAB 3: REVIEWS ================= */}
          <TabsContent value="reviews" className="mt-4">
            <section className="premium-card overflow-hidden rounded-2xl bg-card">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 px-5 py-4">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <ClipboardCheck className="size-4.5" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold tracking-tight">
                      Report reviews &amp; outcomes
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Refresh follow-up evidence and track ownership for assigned reviews.
                    </p>
                  </div>
                </div>
                {workspace && (
                  <div className="flex items-center gap-2">
                    {overdueReviewCount > 0 && (
                      <Badge variant="destructive" className="gap-1 rounded-full tabular-nums">
                        <AlertTriangle className="size-3" />
                        {overdueReviewCount} overdue
                      </Badge>
                    )}
                    <Badge variant="outline" className="rounded-full tabular-nums">
                      {workspace.reviews.length} total
                    </Badge>
                  </div>
                )}
              </div>

              <div className="p-5">
                {workspaceError ? (
                  <div className="flex items-center gap-3 rounded-xl border border-destructive/25 bg-destructive/5 p-4 text-sm text-destructive" role="alert">
                    <span className="flex-1">{workspaceError}</span>
                    <Button variant="outline" size="sm" onClick={() => void reload()}>
                      Retry
                    </Button>
                  </div>
                ) : !workspace ? (
                  <div className="space-y-3" role="status">
                    {[1, 2].map((i) => (
                      <div key={i} className="h-36 animate-pulse rounded-2xl border bg-muted/40" />
                    ))}
                  </div>
                ) : !workspace.reviews.length ? (
                  <StudioEmpty
                    icon={ClipboardCheck}
                    title="Keep the next step in view"
                    description="Assign a review from a generated report. Track its owner, due date and follow-up evidence here."
                    action={
                      <Button variant="outline" className="rounded-xl" onClick={() => setView("create")}>
                        Build a report
                        <ArrowRight className="size-4" />
                      </Button>
                    }
                  />
                ) : (
                  <div className="space-y-4">
                    {workspace.reviews.map((review) => {
                      const isOverdue = Boolean(
                        loadedAt > 0 &&
                          review.dueAt &&
                          new Date(review.dueAt).getTime() < loadedAt &&
                          !["COMPLETED", "CANCELLED"].includes(review.status),
                      );
                      return (
                        <article
                          key={review.id}
                          className={cn(
                            "space-y-4 rounded-2xl border bg-card p-4 sm:p-5",
                            isOverdue
                              ? "border-rose-300/70 dark:border-rose-500/35"
                              : "border-border/80",
                          )}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="text-sm font-bold text-foreground">
                                  {review.title}
                                </h4>
                                <Badge variant={reviewStatusVariant(review.status)} className="text-[10px]">
                                  {review.status.replaceAll("_", " ")}
                                </Badge>
                                {isOverdue && (
                                  <Badge variant="destructive" className="text-[10px]">
                                    Overdue
                                  </Badge>
                                )}
                              </div>
                              <p className="mt-1 text-xs text-muted-foreground">
                                Owner: <span className="font-semibold text-foreground">{review.owner}</span>{" "}
                                · Due{" "}
                                <span className={cn("font-semibold tabular-nums", isOverdue && "text-rose-600 dark:text-rose-400")}>
                                  {review.dueAt
                                    ? new Date(review.dueAt).toLocaleDateString("en-IN", {
                                        timeZone: "Asia/Kolkata",
                                        day: "2-digit",
                                        month: "short",
                                        year: "numeric",
                                      })
                                    : "Not set"}
                                </span>
                              </p>
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 rounded-lg px-3 text-xs font-semibold"
                              disabled={busy}
                              onClick={() => {
                                update(review.config);
                                setView("create");
                              }}
                            >
                              Open baseline
                            </Button>
                          </div>

                          <div className="grid gap-2.5 md:grid-cols-2">
                            <EvidenceCard label="Baseline snapshot" value={review.baseline} />
                            <EvidenceCard label="Latest review evidence" value={review.evidence} />
                          </div>

                          {review.note && (
                            <div className="rounded-xl border border-primary/15 bg-primary/[0.03] px-3.5 py-2.5 text-xs leading-relaxed">
                              <span className="font-bold text-primary">Latest observation:</span>{" "}
                              <span className="text-foreground">{review.note}</span>
                            </div>
                          )}

                          <details className="rounded-xl border border-border/75 bg-muted/15 px-3.5 py-2.5">
                            <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-bold">
                              <span>Record refreshed follow-up evidence</span>
                              <ChevronDown className="size-4 text-muted-foreground" />
                            </summary>
                            <form
                              className="mt-3 grid gap-2.5 border-t border-border/60 pt-3 sm:grid-cols-2"
                              onSubmit={(e) => {
                                e.preventDefault();
                                const data = new FormData(e.currentTarget);
                                void run(async () => {
                                  const outcome = await recordStudioOutcome(
                                    schoolSlug,
                                    {
                                      id: review.id,
                                      from: data.get("from"),
                                      to: data.get("to"),
                                      note: data.get("note"),
                                    },
                                  );
                                  if (!outcome.ok) throw new Error(outcome.error);
                                  toast.success("Review observation recorded.");
                                  await reload();
                                });
                              }}
                            >
                              <label className="space-y-1 text-xs font-semibold">
                                Follow-up from
                                <Input
                                  type="date"
                                  name="from"
                                  className="h-9 bg-card"
                                  required
                                  defaultValue={review.config.from}
                                />
                              </label>
                              <label className="space-y-1 text-xs font-semibold">
                                Follow-up to
                                <Input
                                  type="date"
                                  name="to"
                                  className="h-9 bg-card"
                                  required
                                  defaultValue={review.config.to}
                                />
                              </label>
                              <label className="space-y-1 text-xs font-semibold sm:col-span-2">
                                Observation
                                <Textarea
                                  name="note"
                                  className="bg-card text-sm"
                                  required
                                  minLength={10}
                                  maxLength={1500}
                                  rows={2}
                                  placeholder="What changed, what was checked and what should happen next?"
                                />
                              </label>
                              <div className="sm:col-span-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-9 rounded-xl px-4 text-xs font-semibold"
                                  type="submit"
                                  disabled={busy}
                                >
                                  Record refreshed evidence
                                </Button>
                              </div>
                            </form>
                          </details>

                          <div className="border-t border-border/60 pt-3">
                            <StrategicWorkflowUpdateForm
                              schoolSlug={schoolSlug}
                              workflowId={review.id}
                              status={review.status}
                              onUpdated={reload}
                            />
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          </TabsContent>

          {standardReports && (
            <TabsContent value="standard" className="mt-4 space-y-4">
              {standardReports}
            </TabsContent>
          )}
          {history && (
            <TabsContent value="history" className="mt-4">
              {history}
            </TabsContent>
          )}
        </Tabs>

        {view !== "create" && error && (
          <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 p-3 text-sm text-destructive">
            {error}
          </p>
        )}
      </div>

      {/* Portaled Print Sheet (never trapped inside AppShell / visibility: hidden ancestors) */}
      {isClient && report
        ? createPortal(
            <div className="studio-print-sheet theme-force-light hidden">
              <p className="text-xs font-bold tracking-wider uppercase text-slate-500">
                SchoolDB · Ask, Report, Act
              </p>
              <h1 className="mt-1.5 text-2xl font-bold text-slate-900">
                {report.school}
              </h1>
              <h2 className="mt-0.5 text-lg font-semibold text-slate-800">
                {report.title}
              </h2>
              <p className="my-3 text-xs text-slate-600">
                {report.academicYear} · {report.syllabusName} ·{" "}
                {report.branchName} · {report.className} · {report.sectionName} ·{" "}
                {report.config.from} to {report.config.to}
                <br />
                Generated{" "}
                {new Date(report.generatedAt).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                })}{" "}
                IST · {report.rows.length} rows
              </p>
              <ReportTable report={report} rows={report.rows} />
              {!!Object.keys(report.totals).length && (
                <p className="mt-3 text-xs font-semibold text-slate-800">
                  {Object.entries(report.totals)
                    .map(([key, value]) => `${labels[key]}: ${display(value)}`)
                    .join(" · ")}
                </p>
              )}
              <ul className="mt-3 list-disc space-y-0.5 pl-4 text-[11px] text-slate-600">
                {report.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </div>,
            document.body,
          )
        : null}
    </section>
  );
}

function ReportTable({
  report,
  rows,
}: {
  report: StudioResult;
  rows: StudioRow[];
}) {
  const labels: Record<string, string> = STUDIO_CATALOG[report.config.kind].columns;
  if (!report.rows.length) {
    return (
      <p className="rounded-xl border border-dashed bg-muted/20 p-6 text-center text-sm text-muted-foreground">
        No records match this report. Check your filters and the report notes.
      </p>
    );
  }
  const groupKey = report.config.groupBy;
  const groups = new Map<string, StudioRow[]>();
  if (groupKey) {
    for (const row of report.rows) {
      const key = String(row[groupKey] ?? "Unavailable");
      const group = groups.get(key) ?? [];
      group.push(row);
      groups.set(key, group);
    }
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-border/80">
      <table className="w-full text-left text-sm">
        <thead className="bg-[var(--workspace-table-heading)]">
          <tr>
            {report.config.columns.map((key) => (
              <th
                key={key}
                scope="col"
                className="whitespace-nowrap px-3 py-2.5 text-[11px] font-bold tracking-[0.05em] text-foreground/80 uppercase"
              >
                {labels[key]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const group =
              groupKey && (index === 0 || row[groupKey] !== rows[index - 1][groupKey]);
            const key = String(row[groupKey] ?? "Unavailable");
            return (
              <Fragment key={index}>
                {group && (
                  <tr className="border-t bg-primary/[0.05]">
                    <th
                      scope="rowgroup"
                      colSpan={report.config.columns.length}
                      className="px-3 py-2 text-xs font-bold text-primary"
                    >
                      {labels[groupKey]}: {key} · {groups.get(key)?.length ?? 0} rows
                      in full report
                    </th>
                  </tr>
                )}
                <tr className="border-t border-border/60 transition-colors hover:bg-muted/25">
                  {report.config.columns.map((key) => (
                    <td
                      key={key}
                      className="px-3 py-2.5 align-top text-xs tabular-nums"
                    >
                      {display(row[key])}
                    </td>
                  ))}
                </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function EvidenceCard({ label, value }: { label: string; value: unknown }) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return (
      <div className="rounded-xl border border-dashed border-border/80 bg-muted/15 px-3.5 py-2.5">
        <p className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
          {label}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">Not recorded yet</p>
      </div>
    );
  }
  const e = value as {
    generatedAt?: string;
    rows?: number;
    from?: string;
    to?: string;
    totals?: Record<string, number>;
  };
  if (typeof e.rows !== "number") return null;
  return (
    <div className="rounded-xl border border-border/75 bg-muted/20 px-3.5 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
          {label}
        </p>
        <Badge variant="outline" className="text-[10px] tabular-nums">
          {e.rows.toLocaleString("en-IN")} rows
        </Badge>
      </div>
      {(e.from || e.to) && (
        <p className="mt-1 text-[11px] font-medium text-foreground tabular-nums">
          {e.from ?? "—"} to {e.to ?? "—"}
        </p>
      )}
      {e.totals && Object.keys(e.totals).length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] tabular-nums">
          {Object.entries(e.totals).map(([key, v]) => (
            <span key={key} className="text-muted-foreground">
              {key}: <strong className="text-foreground">{display(v)}</strong>
            </span>
          ))}
        </div>
      )}
      {e.generatedAt && (
        <p className="mt-1 text-[10px] text-muted-foreground tabular-nums">
          Captured{" "}
          {new Date(e.generatedAt).toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
          })}{" "}
          IST
        </p>
      )}
    </div>
  );
}

function PreviewMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 px-3.5 py-2.5">
      <p className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
        {label}
      </p>
      <p className="mt-0.5 truncate text-base font-bold tabular-nums">{value}</p>
    </div>
  );
}

function StudioEmpty({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: typeof Bookmark;
  title: string;
  description: string;
  action: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-4 py-14 text-center">
      <span className="flex size-13 items-center justify-center rounded-2xl border border-primary/15 bg-primary/8 text-primary">
        <Icon className="size-6" />
      </span>
      <h3 className="mt-4 text-base font-bold tracking-tight">{title}</h3>
      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-muted-foreground">
        {description}
      </p>
      <div className="mt-5">{action}</div>
    </div>
  );
}

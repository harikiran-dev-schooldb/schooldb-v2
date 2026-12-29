"use client";

import { useEffect, useMemo, useState } from "react";
import { FeeTermHistory } from "./FeeTermHistory";
import {
  CalendarCheck2,
  Check,
  ChevronRight,
  Download,
  FileJson,
  FileSpreadsheet,
  GraduationCap,
  IndianRupee,
  Printer,
  Search,
  School,
  ShieldCheck,
} from "lucide-react";

import { SearchableStudentSelect } from "@/components/common/select/SearchableStudentSelect";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ReportExportButton } from "@/features/reports/ReportExportButton";
import { cn } from "@/lib/utils";

type Props = {
  schoolSlug: string;
  filters: {
    academicYearId: string;
    syllabusId: string;
    branchId: string;
    classId: string;
    sectionId: string;
    from: string;
    to: string;
  };
  labels?: {
    academicYear?: string;
    syllabusName?: string;
    branchName?: string;
    className?: string;
    sectionName?: string;
  };
  exams: Array<{ id: string; name: string }>;
};

type StudentFeeOption = { id: string; feePlan?: { name?: string } };
type Category = "PEOPLE" | "ATTENDANCE" | "FINANCE" | "OPERATIONS";
type ReportId =
  | "school-summary" | "student-master" | "teacher-master" | "exam-results"
  | "class-attendance" | "fee-term" | "fee-collection" | "fee-outstanding"
  | "payment-history" | "expenses" | "payroll" | "student-ledger"
  | "leave-permissions" | "certificate-register" | "certificate-audit"
  | "library-inventory" | "library-circulation" | "transport-fleet"
  | "transport-routes" | "transport-students" | "school-snapshot";

type ReportDefinition = {
  id: ReportId;
  category: Category;
  title: string;
  description: string;
  format: "XLSX" | "CSV" | "JSON";
};

const categories: Array<{ id: Category; label: string; icon: typeof GraduationCap }> = [
  { id: "PEOPLE", label: "People & academics", icon: GraduationCap },
  { id: "ATTENDANCE", label: "Attendance", icon: CalendarCheck2 },
  { id: "FINANCE", label: "Fees & finance", icon: IndianRupee },
  { id: "OPERATIONS", label: "Operations", icon: School },
];

const reports: ReportDefinition[] = [
  { id: "school-summary", category: "PEOPLE", title: "School summary", description: "A private overview of students, staff, attendance and finance.", format: "CSV" },
  { id: "student-master", category: "PEOPLE", title: "Student master report", description: "Student register for the selected academic scope and status.", format: "XLSX" },
  { id: "teacher-master", category: "PEOPLE", title: "Teacher master report", description: "Current staff register with employment information.", format: "XLSX" },
  { id: "exam-results", category: "PEOPLE", title: "Exam results report", description: "Results for one exam and the selected class roster.", format: "XLSX" },
  { id: "class-attendance", category: "ATTENDANCE", title: "Class attendance report", description: "Section attendance across the selected date range.", format: "XLSX" },
  { id: "fee-term", category: "FINANCE", title: "Fee term summary", description: "Assigned, paid and outstanding totals by fee term.", format: "XLSX" },
  { id: "fee-collection", category: "FINANCE", title: "Fee collection summary", description: "Collection totals for the selected date range.", format: "XLSX" },
  { id: "fee-outstanding", category: "FINANCE", title: "Outstanding fees", description: "Current balances for active students.", format: "XLSX" },
  { id: "payment-history", category: "FINANCE", title: "Payment history", description: "Historical payment audit register for the selected dates.", format: "XLSX" },
  { id: "expenses", category: "FINANCE", title: "Expense report", description: "Recorded school expenses for the selected dates.", format: "XLSX" },
  { id: "payroll", category: "FINANCE", title: "Current-month payroll", description: "Payroll register for the current calendar month.", format: "CSV" },
  { id: "student-ledger", category: "FINANCE", title: "Individual fee ledger", description: "Complete fee ledger for one student and fee plan.", format: "XLSX" },
  { id: "leave-permissions", category: "OPERATIONS", title: "Leave and permissions", description: "Student and staff leave activity for the selected dates.", format: "XLSX" },
  { id: "certificate-register", category: "OPERATIONS", title: "Certificate register", description: "Certificate records within the selected scope.", format: "XLSX" },
  { id: "certificate-audit", category: "OPERATIONS", title: "Certificate audit", description: "Issue-level certificate audit trail.", format: "CSV" },
  { id: "library-inventory", category: "OPERATIONS", title: "Library inventory", description: "Current book and copy inventory.", format: "XLSX" },
  { id: "library-circulation", category: "OPERATIONS", title: "Library circulation", description: "Issue, return and circulation records.", format: "XLSX" },
  { id: "transport-fleet", category: "OPERATIONS", title: "Transport fleet", description: "Vehicle and fleet register.", format: "XLSX" },
  { id: "transport-routes", category: "OPERATIONS", title: "Transport routes", description: "Route, stop and assignment details.", format: "XLSX" },
  { id: "transport-students", category: "OPERATIONS", title: "Transport students", description: "Students currently assigned to transport.", format: "XLSX" },
  { id: "school-snapshot", category: "OPERATIONS", title: "School data snapshot", description: "School-scoped operational data archive.", format: "JSON" },
];

function FormatBadge({ format }: { format: ReportDefinition["format"] }) {
  const Icon = format === "JSON" ? FileJson : FileSpreadsheet;
  const tone =
    format === "XLSX"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
      : format === "CSV"
        ? "border-brand-accent/25 bg-brand-accent/5 text-brand-accent dark:border-brand-accent/30 dark:bg-brand-accent/15 dark:text-brand-accent"
        : "border-brand-accent/25 bg-brand-accent/5 text-brand-accent dark:border-brand-accent/30 dark:bg-brand-accent/15 dark:text-brand-accent";
  return (
    <Badge variant="outline" className={cn("gap-1 rounded-lg text-[10px] font-bold tracking-wide", tone)}>
      <Icon className="size-3" />{format}
    </Badge>
  );
}

const categoryIconMap = {
  PEOPLE: GraduationCap,
  ATTENDANCE: CalendarCheck2,
  FINANCE: IndianRupee,
  OPERATIONS: School,
} as const;

export function ReportExportCenter({ schoolSlug, filters, labels, exams }: Props) {
  const [category, setCategory] = useState<Category>("PEOPLE");
  const [selectedReportId, setSelectedReportId] = useState<ReportId>("school-summary");
  const [search, setSearch] = useState("");
  const [examId, setExamId] = useState(exams[0]?.id ?? "");
  const [studentId, setStudentId] = useState("");
  const [studentStatus, setStudentStatus] = useState("ACTIVE");
  const [installmentName, setInstallmentName] = useState("");
  const [feeStatus, setFeeStatus] = useState("ALL");
  const [termOptions, setTermOptions] = useState<{ year: string; school: string; names: string[] } | null>(null);
  const selectedYear = filters.academicYearId;
  useEffect(() => {
    if (!selectedYear) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ academicYearId: selectedYear, includePaid: "true" });
    void fetch(`/api/v1/fees/outstanding/installment-options?${params}`, { cache: "no-store", signal: controller.signal, headers: { "x-school-slug": schoolSlug } })
      .then(async response => { if (!response.ok) throw new Error("Unable to load terms"); return response.json(); })
      .then(result => { if (!controller.signal.aborted && result.success && Array.isArray(result.data)) setTermOptions({ year: selectedYear, school: schoolSlug, names: result.data.filter((name: unknown): name is string => typeof name === "string" && name.length > 0) }); })
      .catch(() => { if (!controller.signal.aborted) setTermOptions(null); });
    return () => controller.abort();
  }, [selectedYear, schoolSlug]);
  const availableTerms = termOptions?.year === selectedYear && termOptions.school === schoolSlug ? termOptions.names : [];
  const selectedTerm = availableTerms.includes(installmentName) ? installmentName : "";
  const [studentFees, setStudentFees] = useState<StudentFeeOption[]>([]);
  const [studentFeeId, setStudentFeeId] = useState("");

  useEffect(() => {
    if (!studentId) return;
    const controller = new AbortController();
    void fetch(`/api/v1/student-fees?studentId=${encodeURIComponent(studentId)}`, { cache: "no-store", signal: controller.signal })
      .then((response) => response.json())
      .then((result: { success?: boolean; data?: StudentFeeOption[] }) => {
        const rows = result.success && Array.isArray(result.data) ? result.data : [];
        setStudentFees(rows);
        setStudentFeeId(rows[0]?.id ?? "");
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setStudentFees([]);
          setStudentFeeId("");
        }
      });
    return () => controller.abort();
  }, [studentId]);

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (filters.academicYearId) params.set("academicYearId", filters.academicYearId);
    if (filters.syllabusId) params.set("syllabusId", filters.syllabusId);
    if (filters.branchId) params.set("branchId", filters.branchId);
    if (filters.classId) params.set("classId", filters.classId);
    if (filters.sectionId) params.set("sectionId", filters.sectionId);
    if (filters.from) params.set("fromDate", filters.from);
    if (filters.to) params.set("toDate", filters.to);
    return params;
  }, [filters]);

  const reportUrl = (path: string, extra?: Record<string, string>) => {
    const params = new URLSearchParams(query);
    Object.entries(extra ?? {}).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    return `/api/v1/reports/${schoolSlug}/${path}${params.size ? `?${params.toString()}` : ""}`;
  };

  const visibleReports = useMemo(() => {
    const term = search.trim().toLowerCase();
    return reports.filter((report) => report.category === category && (!term || `${report.title} ${report.description} ${report.format}`.toLowerCase().includes(term)));
  }, [category, search]);
  const selectedReport = visibleReports.find((report) => report.id === selectedReportId) ?? visibleReports[0] ?? null;

  function changeCategory(next: string) {
    const nextCategory = next as Category;
    setCategory(nextCategory);
    setSearch("");
    const first = reports.find((report) => report.category === nextCategory);
    if (first) setSelectedReportId(first.id);
  }

  function changeStudent(value: string) {
    setStudentId(value);
    setStudentFees([]);
    setStudentFeeId("");
  }

  const now = new Date();
  const attendanceReady = Boolean(filters.academicYearId && filters.classId && filters.sectionId);
  const examReady = Boolean(examId && filters.classId);
  const ledgerReady = Boolean(studentFeeId);

  function hrefFor(report: ReportDefinition) {
    switch (report.id) {
      case "student-master": return reportUrl("students", { status: studentStatus });
      case "teacher-master": return reportUrl("teachers");
      case "exam-results": return examId ? reportUrl(`exams/${examId}/results`) : "#";
      case "class-attendance": return reportUrl("attendance/class");
      case "fee-term": return reportUrl("fees/term-summary", { installmentName: selectedTerm, studentPaymentStatus: feeStatus });
      case "fee-collection": return reportUrl("fees/collection-summary");
      case "fee-outstanding": return reportUrl("fees/outstanding", { installmentName: selectedTerm, paymentStatus: feeStatus === "PENDING" || feeStatus === "PARTIAL" ? feeStatus : "OUTSTANDING" });
      case "payment-history": return reportUrl("fees/payments");
      case "expenses": return reportUrl("expenses");
      case "payroll": return `/api/v1/operations?kind=payroll-report&year=${now.getFullYear()}&month=${now.getMonth() + 1}`;
      case "student-ledger": return studentFeeId ? `/api/v1/reports/${schoolSlug}/fees/students/${studentFeeId}/ledger` : "#";
      case "leave-permissions": return reportUrl("leave-permissions", { from: filters.from, to: filters.to });
      case "certificate-register": return reportUrl("certificates");
      case "certificate-audit": return "/api/v1/certificate-issues/export";
      case "library-inventory": return reportUrl("library", { report: "inventory" });
      case "library-circulation": return reportUrl("library", { report: "circulation" });
      case "transport-fleet": return reportUrl("transport", { report: "fleet" });
      case "transport-routes": return reportUrl("transport", { report: "routes" });
      case "transport-students": return reportUrl("transport", { report: "students" });
      case "school-snapshot": return "/api/v1/system/export";
      default: return "#";
    }
  }

  function readinessFor(report: ReportDefinition) {
    if (report.id === "fee-term" || report.id === "fee-outstanding") {
      if (!selectedYear) return { ready: false, message: "Select an academic year above." };
      if (termOptions?.year !== selectedYear || termOptions.school !== schoolSlug) return { ready: false, message: "Term options are not available yet. Reload the page if the request failed." };
      if (installmentName && !availableTerms.includes(installmentName)) return { ready: false, message: "Choose a valid term or explicitly select All terms." };
    }
    if (report.id === "school-summary") return { ready: Boolean(filters.academicYearId), message: "Select an academic year above." };
    if (report.id === "class-attendance") return { ready: attendanceReady, message: "Select a class and section in Report filters." };
    if (report.id === "exam-results") return { ready: examReady, message: "Select a class above and an exam here." };
    if (report.id === "student-ledger") return { ready: ledgerReady, message: "Choose a student with an assigned fee plan." };
    return { ready: true, message: "" };
  }

  async function startDirectDownload(report: ReportDefinition, href: string) {
    const needsClientAudit = report.id === "payroll" || report.id === "certificate-audit";
    try {
      if (needsClientAudit) {
        await fetch("/api/v1/report-downloads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reportId: report.id }),
        });
      }
    } finally {
      const download = document.createElement("a");
      download.href = href;
      download.download = "";
      document.body.appendChild(download);
      download.click();
      download.remove();
      window.setTimeout(() => {
        window.dispatchEvent(new Event("schooldb:report-exported"));
      }, 1200);
    }
  }

  return (
    <section className="mt-6 print:hidden">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">Centralized downloads</p>
          <h2 className="mt-1 text-xl font-black tracking-tight">Report export center</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Choose a report, review its scope, and export it in the available format.</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />Private and audited exports</div>
      </div>

      <Card className="premium-card overflow-hidden rounded-2xl border-border/80">
        <CardContent className="p-0">
          <div className="border-b border-border bg-muted/35 p-4 sm:p-5">
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <Tabs value={category} onValueChange={changeCategory} className="overflow-x-auto">
                <TabsList className="w-max">
                  {categories.map(({ id, label, icon: Icon }) => (
                    <TabsTrigger key={id} value={id} className="gap-2"><Icon className="size-4" />{label}</TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
              <div className="relative w-full xl:w-80">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search reports..." className="h-11 rounded-xl bg-card pl-9" />
              </div>
            </div>
          </div>

          <div className="grid xl:grid-cols-[minmax(0,1fr)_430px]">
            <div className="min-w-0 p-4 sm:p-5 lg:p-6">
              {visibleReports.length ? (
                <div className="grid gap-3 md:grid-cols-2">
                  {visibleReports.map((report) => {
                    const selected = report.id === selectedReport?.id;
                    const CategoryIcon = categoryIconMap[report.category];
                    return (
                      <button key={report.id} type="button" onClick={() => setSelectedReportId(report.id)} className={cn("group flex min-h-24 items-start gap-3 rounded-2xl border p-4 text-left transition-all", selected ? "border-primary/45 bg-primary/[0.05] shadow-sm ring-1 ring-primary/20" : "border-border/80 bg-card hover:border-primary/30 hover:shadow-sm") }>
                        <span className={cn("mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl", selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary")}>{selected ? <Check className="size-4" /> : <CategoryIcon className="size-4" />}</span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start justify-between gap-2"><span className="font-bold text-foreground">{report.title}</span><FormatBadge format={report.format} /></span>
                          <span className="mt-1 block text-xs leading-5 text-muted-foreground">{report.description}</span>
                        </span>
                        <ChevronRight className={cn("mt-2 size-4 shrink-0", selected ? "text-primary" : "text-muted-foreground/40")} />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex min-h-60 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/30 text-center">
                  <Search className="size-6 text-muted-foreground" /><p className="mt-3 text-sm font-bold text-foreground">No reports found</p><p className="mt-1 text-xs text-muted-foreground">Try a different report name or format.</p>
                </div>
              )}
            </div>

            <aside className="border-t border-border bg-gradient-to-b from-muted/35 to-card p-5 xl:border-l xl:border-t-0 xl:p-6">
              {selectedReport ? (
                <ExportPanel schoolSlug={schoolSlug} termOptions={availableTerms} installmentName={installmentName} onInstallmentNameChange={setInstallmentName} feeStatus={feeStatus} onFeeStatusChange={setFeeStatus} report={selectedReport} filters={filters} labels={labels} ready={readinessFor(selectedReport).ready} requirement={readinessFor(selectedReport).message} href={hrefFor(selectedReport)} query={query.toString()} onDirectDownload={startDirectDownload} exams={exams} examId={examId} onExamChange={setExamId} studentStatus={studentStatus} onStudentStatusChange={setStudentStatus} studentId={studentId} onStudentChange={changeStudent} studentFees={studentFees} studentFeeId={studentFeeId} onStudentFeeChange={setStudentFeeId} />
              ) : (
                <div className="flex min-h-60 items-center justify-center text-sm text-muted-foreground">Select a report to continue.</div>
              )}
            </aside>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

function ExportPanel({ schoolSlug, termOptions, installmentName, onInstallmentNameChange, feeStatus, onFeeStatusChange, report, filters, labels, ready, requirement, href, query, onDirectDownload, exams, examId, onExamChange, studentStatus, onStudentStatusChange, studentId, onStudentChange, studentFees, studentFeeId, onStudentFeeChange }: {
  schoolSlug: string;
  termOptions: string[];
  installmentName: string;
  onInstallmentNameChange: (value: string) => void;
  feeStatus: string;
  onFeeStatusChange: (value: string) => void;
  report: ReportDefinition;
  filters: Props["filters"];
  labels?: Props["labels"];
  ready: boolean;
  requirement: string;
  href: string;
  query: string;
  onDirectDownload: (report: ReportDefinition, href: string) => Promise<void>;
  exams: Props["exams"];
  examId: string;
  onExamChange: (value: string) => void;
  studentStatus: string;
  onStudentStatusChange: (value: string) => void;
  studentId: string;
  onStudentChange: (value: string) => void;
  studentFees: StudentFeeOption[];
  studentFeeId: string;
  onStudentFeeChange: (value: string) => void;
}) {
  return (
    <div className="xl:sticky xl:top-5">
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">Export setup</p>
      <div className="mt-2 flex items-start justify-between gap-3">
        <div><h3 className="text-lg font-black tracking-tight text-foreground">{report.title}</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">{report.description}</p></div>
        <FormatBadge format={report.format} />
      </div>

      <div className="mt-5 rounded-2xl border border-border/80 bg-card p-4 shadow-sm">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Applied scope</p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
          <ScopeItem label="Academic year" value={filters.academicYearId ? (labels?.academicYear ?? "Selected") : "Required"} />
          <ScopeItem label="Syllabus" value={filters.syllabusId ? (labels?.syllabusName ?? "Selected") : "All syllabi"} />
          <ScopeItem label="Branch" value={filters.branchId ? (labels?.branchName ?? "Selected") : "All branches"} />
          <ScopeItem label="Class" value={filters.classId ? (labels?.className ?? "Selected") : "All classes"} />
          <ScopeItem label="Section" value={filters.sectionId ? (labels?.sectionName ?? "Selected") : "All sections"} />
          <ScopeItem
            label="Dates"
            value={filters.from && filters.to ? `${formatShortDate(filters.from)} – ${formatShortDate(filters.to)}` : "Not selected"}
          />
        </div>
      </div>

      {report.id === "fee-term" || report.id === "fee-outstanding" ? (
        <>
          <Field label="Term / installment name"><Select value={installmentName ? `term:${installmentName}` : "all-terms"} onValueChange={value => onInstallmentNameChange(value === "all-terms" ? "" : value.slice(5))}><SelectTrigger aria-label="Fee term" className="bg-card"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all-terms">All terms</SelectItem>{termOptions.map(name => <SelectItem key={name} value={`term:${name}`}>{name}</SelectItem>)}</SelectContent></Select></Field>
          <Field label={report.id === "fee-term" ? "Student payment status (per term)" : "Installment payment status"}><Select value={report.id === "fee-outstanding" && !["PENDING", "PARTIAL"].includes(feeStatus) ? "OUTSTANDING" : feeStatus} onValueChange={onFeeStatusChange}><SelectTrigger aria-label="Payment status" className="bg-card"><SelectValue /></SelectTrigger><SelectContent>
            {report.id === "fee-term" ? <><SelectItem value="ALL">All statuses</SelectItem><SelectItem value="PAID">Fully paid</SelectItem><SelectItem value="WAIVED">Fully waived</SelectItem></> : null}
            <SelectItem value="OUTSTANDING">Outstanding (unpaid and partial)</SelectItem>
            <SelectItem value="PENDING">Unpaid</SelectItem>
            <SelectItem value="PARTIAL">Partially paid</SelectItem>
          </SelectContent></Select></Field>
          <p className="mt-2 text-xs text-muted-foreground">Uses current balances, not historical balances as of the selected dates. The Fee term summary groups all matching fee categories by student and term. Select a configured installment to restrict the report. If no terms are shown, check the academic year.</p>
        </>
      ) : null}

      {report.id === "student-master" ? (
        <Field label="Student status"><Select value={studentStatus} onValueChange={onStudentStatusChange}><SelectTrigger className="bg-card"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ACTIVE">Active</SelectItem><SelectItem value="INACTIVE">Inactive</SelectItem><SelectItem value="TC_ISSUED">TC issued</SelectItem><SelectItem value="ALUMNI">Alumni</SelectItem><SelectItem value="DROPPED">Dropped</SelectItem><SelectItem value="NOT_COMING">Not coming</SelectItem></SelectContent></Select></Field>
      ) : null}

      {report.id === "exam-results" ? (
        <Field label="Exam"><Select value={examId} onValueChange={onExamChange}><SelectTrigger className="bg-card"><SelectValue placeholder="Select exam" /></SelectTrigger><SelectContent>{exams.map((exam) => <SelectItem key={exam.id} value={exam.id}>{exam.name}</SelectItem>)}</SelectContent></Select></Field>
      ) : null}

      {report.id === "student-ledger" ? (
        <div className="mt-5 space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
          <SearchableStudentSelect value={studentId} onChange={onStudentChange} academicYearId={filters.academicYearId} />
          {studentFees.length > 1 ? (
            <Field label="Assigned fee plan" className="mt-0"><Select value={studentFeeId} onValueChange={onStudentFeeChange}><SelectTrigger><SelectValue placeholder="Select fee plan" /></SelectTrigger><SelectContent>{studentFees.map((fee) => <SelectItem key={fee.id} value={fee.id}>{fee.feePlan?.name ?? "Fee ledger"}</SelectItem>)}</SelectContent></Select></Field>
          ) : null}
        </div>
      ) : null}

      {!ready ? <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-5 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">{requirement}</div> : null}

      {report.id === "school-summary" ? (
        ready ? (
          <ReportExportButton query={query} label="Prepare private CSV" className="mt-5 h-11 w-full justify-center rounded-xl bg-primary text-primary-foreground hover:bg-primary/90" />
        ) : (
          <Button disabled className="mt-5 h-11 w-full rounded-xl"><Download className="size-4" />Prepare private CSV</Button>
        )
      ) : (
        <Button disabled={!ready} onClick={() => void onDirectDownload(report, href)} className="mt-5 h-11 w-full rounded-xl bg-primary font-semibold text-primary-foreground hover:bg-primary/90">
          <Download className="size-4" />Export {report.format}
        </Button>
      )}
      {report.id === "fee-term" && <FeeTermHistory key={`${schoolSlug}:${filters.academicYearId}:${installmentName}`} schoolSlug={schoolSlug} academicYearId={filters.academicYearId} termName={termOptions.includes(installmentName) ? installmentName : ""} />}
      {report.id === "fee-term" && ready && <Button asChild variant="outline" className="mt-2 h-10 w-full rounded-xl"><a href={href + (href.includes("?") ? "&" : "?") + "format=print"} target="_blank" rel="noopener noreferrer"><Printer className="size-4" />Print / Save as PDF</a></Button>}
      <p className="mt-3 text-center text-[11px] leading-4 text-muted-foreground">Private, permission-checked and audit-logged.</p>
    </div>
  );
}

function ScopeItem({ label, value, className }: { label: string; value: string; className?: string }) {
  return <div className={cn("rounded-xl border border-border/60 bg-muted/40 px-3 py-2.5", className)}><p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-1 break-words font-semibold text-foreground">{value}</p></div>;
}

function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return <label className={cn("mt-5 block space-y-1.5 text-xs font-bold text-foreground/80", className)}>{label}{children}</label>;
}

function formatShortDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(`${value}T00:00:00`));
}

"use client";

import { Download, FileSpreadsheet, RefreshCw, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { PaginationBar } from "@/components/common/PaginationBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type ExportJob = {
  id: string;
  status: "QUEUED" | "PROCESSING" | "READY" | "FAILED" | "EXPIRED" | "DOWNLOADED";
  filename: string | null;
  rowCount: number | null;
  error: string | null;
  createdAt: string;
  expiresAt: string | null;
  direct?: boolean;
  performedBy: string;
  performedByRole: string | null;
  reportType: string;
};

function formatRole(role: string | null) {
  return role ? role.toLowerCase().split("_").map((part) => part[0]?.toUpperCase() + part.slice(1)).join(" ") : null;
}

function statusBadgeVariant(status: ExportJob["status"]) {
  switch (status) {
    case "READY":
    case "DOWNLOADED":
      return "success" as const;
    case "FAILED":
      return "destructive" as const;
    case "PROCESSING":
    case "QUEUED":
      return "info" as const;
    case "EXPIRED":
      return "warning" as const;
    default:
      return "outline" as const;
  }
}

export function ReportExportHistory() {
  const [jobs, setJobs] = useState<ExportJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [performer, setPerformer] = useState("ALL");
  const [reportType, setReportType] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [period, setPeriod] = useState("7");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/v1/report-exports", { cache: "no-store" });
      const result = await response.json() as { success?: boolean; data?: ExportJob[] };
      setJobs(result.success && Array.isArray(result.data) ? result.data : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => void load(), 0);
    const refresh = () => void load();
    window.addEventListener("schooldb:report-exported", refresh);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener("schooldb:report-exported", refresh);
    };
  }, [load]);

  const performers = useMemo(
    () => Array.from(new Set(jobs.map((job) => job.performedBy))).sort((a, b) => a.localeCompare(b)),
    [jobs],
  );
  const reportTypes = useMemo(
    () => Array.from(new Set(jobs.map((job) => job.reportType))).sort((a, b) => a.localeCompare(b)),
    [jobs],
  );
  const filteredJobs = useMemo(() => {
    const oldest = new Date();
    oldest.setHours(0, 0, 0, 0);
    oldest.setDate(oldest.getDate() - (Number(period) - 1));
    return jobs.filter((job) =>
      (performer === "ALL" || job.performedBy === performer) &&
      (reportType === "ALL" || job.reportType === reportType) &&
      (status === "ALL" || job.status === status) &&
      new Date(job.createdAt) >= oldest,
    );
  }, [jobs, performer, period, reportType, status]);

  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedJobs = filteredJobs.slice((safePage - 1) * pageSize, safePage * pageSize);

  const filtersActive = performer !== "ALL" || reportType !== "ALL" || status !== "ALL" || period !== "7";
  const resetFilters = () => {
    setPerformer("ALL");
    setReportType("ALL");
    setStatus("ALL");
    setPeriod("7");
    setPage(1);
  };

  return (
    <Card id="report-export-history" className="premium-card mt-5 overflow-hidden rounded-2xl print:hidden">
      <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-border/70 px-4 py-3.5 sm:px-5">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
            Audit Log
          </p>
          <CardTitle className="mt-0.5 text-base font-bold">School export history</CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">All authorized export activity for this school from the last seven days.</p>
        </div>
        <Button variant="outline" size="sm" className="h-8 rounded-xl text-xs" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={loading ? "size-3.5 animate-spin" : "size-3.5"} />Refresh
        </Button>
      </CardHeader>
      <CardContent className="p-4 sm:p-5">
        {jobs.length ? (
          <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-border/80 bg-muted/25 p-2.5">
            <Select value={performer} onValueChange={(v) => { setPerformer(v); setPage(1); }}>
              <SelectTrigger aria-label="Filter by performer" className="h-9 w-full rounded-lg bg-card text-xs sm:w-44"><SelectValue placeholder="All performers" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All performers</SelectItem>
                {performers.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={reportType} onValueChange={(v) => { setReportType(v); setPage(1); }}>
              <SelectTrigger aria-label="Filter by report" className="h-9 w-full rounded-lg bg-card text-xs sm:w-48"><SelectValue placeholder="All reports" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All reports</SelectItem>
                {reportTypes.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
              <SelectTrigger aria-label="Filter by status" className="h-9 w-full rounded-lg bg-card text-xs sm:w-36"><SelectValue placeholder="All statuses" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All statuses</SelectItem>
                <SelectItem value="DOWNLOADED">Downloaded</SelectItem>
                <SelectItem value="READY">Ready</SelectItem>
                <SelectItem value="PROCESSING">Processing</SelectItem>
                <SelectItem value="QUEUED">Queued</SelectItem>
                <SelectItem value="FAILED">Failed</SelectItem>
                <SelectItem value="EXPIRED">Expired</SelectItem>
              </SelectContent>
            </Select>
            <Select value={period} onValueChange={(v) => { setPeriod(v); setPage(1); }}>
              <SelectTrigger aria-label="Filter by date" className="h-9 w-full rounded-lg bg-card text-xs sm:w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Today</SelectItem>
                <SelectItem value="3">Last 3 days</SelectItem>
                <SelectItem value="7">Last 7 days</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="ghost" size="sm" onClick={resetFilters} disabled={!filtersActive} className="h-9 rounded-lg text-xs">
              <RotateCcw className="size-3.5" />Reset
            </Button>
          </div>
        ) : null}
        {loading && !jobs.length ? (
          <div className="space-y-2.5" role="status" aria-label="Loading export history">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-16 animate-pulse rounded-xl border border-border/60 bg-muted/40" />
            ))}
          </div>
        ) : jobs.length ? (
          filteredJobs.length ? (
            <>
              <div className="divide-y divide-border/60 rounded-xl border border-border/80">
                {pagedJobs.map((job) => (
                  <div key={job.id} className="flex flex-col gap-2 px-3.5 py-3 transition-colors hover:bg-muted/35 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15">
                        <FileSpreadsheet className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">{job.filename ?? `Report ${job.id.slice(-8)}`}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(job.createdAt))}
                          {job.rowCount !== null ? ` · ${job.rowCount.toLocaleString("en-IN")} rows` : ""}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          Performed by <span className="font-medium text-foreground">{job.performedBy}</span>
                          {formatRole(job.performedByRole) ? ` · ${formatRole(job.performedByRole)}` : ""}
                        </p>
                        {job.error ? <p className="mt-1 text-xs text-destructive">{job.error}</p> : null}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge variant={statusBadgeVariant(job.status)}>{job.status}</Badge>
                      {job.status === "READY" && !job.direct ? (
                        <Button asChild variant="outline" size="sm" className="h-8 rounded-lg text-xs">
                          <a href={`/api/v1/report-exports/${job.id}/download`}><Download className="size-3.5" />Download</a>
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-3">
                <PaginationBar
                  page={safePage}
                  pageSize={pageSize}
                  totalItems={filteredJobs.length}
                  itemLabel="exports"
                  pageSizeOptions={[10, 25, 50]}
                  onPageChange={setPage}
                  onPageSizeChange={(size) => {
                    setPageSize(size);
                    setPage(1);
                  }}
                />
              </div>
            </>
          ) : (
            <p className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground">No exports match these filters.</p>
          )
        ) : (
          <p className="py-6 text-center text-sm text-muted-foreground">No exports have been requested in the last seven days.</p>
        )}
      </CardContent>
    </Card>
  );
}

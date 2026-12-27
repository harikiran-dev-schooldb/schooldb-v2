"use client";

import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock3,
  FileCheck2,
  LoaderCircle,
  Search,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatSchoolDateTime } from "@/lib/date-time";

type Result = {
  applicationNo: string;
  studentName: string;
  status: string;
  submittedAt: string;
  entranceStage?: string;
  entranceAt?: string | null;
  interviewStage?: string;
  interviewAt?: string | null;
  documentReviewRequired?: boolean;
  academicYear: { name: string };
  applyingClass: { name: string };
  preferredSection: { name: string } | null;
  history: { toStatus: string; createdAt: string }[];
  documents: {
    id: string;
    type: string;
    originalName: string;
    createdAt: string;
    reviewStatus?: string;
  }[];
};

const label = (value: string) =>
  value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

function statusVariant(status: string) {
  if (["APPROVED", "CONVERTED", "ENROLLED", "VERIFIED"].includes(status))
    return "success" as const;
  if (["REJECTED", "CANCELLED", "WITHDRAWN"].includes(status))
    return "destructive" as const;
  if (["UNDER_REVIEW", "WAITLISTED", "PENDING"].includes(status))
    return "warning" as const;
  return "default" as const;
}

export function AdmissionTracker({ schoolSlug }: { schoolSlug: string }) {
  const [applicationNo, setApplicationNo] = useState("");
  const [mobile, setMobile] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  async function track(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch(
        `/api/v1/public/admissions/${schoolSlug}/track`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ applicationNo, mobile }),
        },
      );
      const payload = await response.json();
      if (!payload.success) {
        throw new Error(payload.message || "Application not found.");
      }
      setResult(payload.data);
    } catch (trackError) {
      setError(
        trackError instanceof Error
          ? trackError.message
          : "Unable to track application.",
      );
    } finally {
      setBusy(false);
    }
  }

  const stages = result
    ? ([
        ["Entrance examination", result.entranceStage, result.entranceAt],
        ["Interview", result.interviewStage, result.interviewAt],
      ] as const).filter(([, stage]) => Boolean(stage))
    : [];

  return (
    <div className="space-y-6">
      <form onSubmit={track} className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="track-app-no">Application number</Label>
          <Input
            id="track-app-no"
            value={applicationNo}
            onChange={(event) =>
              setApplicationNo(event.target.value.toUpperCase())
            }
            placeholder="APP-2026-XXXXXX"
            required
            className="h-11 bg-card"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="track-mobile">Registered mobile number</Label>
          <Input
            id="track-mobile"
            value={mobile}
            onChange={(event) =>
              setMobile(event.target.value.replace(/\D/g, "").slice(0, 10))
            }
            placeholder="10-digit mobile number"
            inputMode="numeric"
            required
            className="h-11 bg-card"
          />
        </div>
        <Button className="h-11 sm:col-span-2" disabled={busy}>
          {busy ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <Search className="size-4" />
          )}
          Track application
        </Button>
      </form>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-destructive/25 bg-destructive/10 p-4 text-sm font-medium text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <Card className="overflow-hidden border-primary/20 bg-card shadow-sm">
          <CardHeader className="border-b border-border/70 bg-primary/[0.03] px-5 py-4 sm:px-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">
                  {result.applicationNo}
                </p>
                <CardTitle className="mt-1 truncate text-xl font-extrabold">
                  {result.studentName}
                </CardTitle>
                <CardDescription className="mt-1">
                  {result.academicYear.name} · {result.applyingClass.name}
                  {result.preferredSection
                    ? ` / ${result.preferredSection.name}`
                    : ""}
                </CardDescription>
              </div>
              <Badge variant={statusVariant(result.status)} className="shrink-0">
                {label(result.status)}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-6 p-5 sm:p-6">
            <div>
              <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                Application progress
              </p>
              <ol className="relative space-y-4 border-l border-border/80 pl-5">
                {result.history.map((entry, index) => (
                  <li key={`${entry.createdAt}-${index}`} className="relative">
                    <span
                      className="absolute -left-[29px] top-0.5 flex size-4 items-center justify-center rounded-full bg-card"
                      aria-hidden="true"
                    >
                      {index === 0 ? (
                        <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Clock3 className="size-3.5 text-muted-foreground" />
                      )}
                    </span>
                    <p
                      className={
                        index === 0
                          ? "text-sm font-bold text-foreground"
                          : "text-sm font-medium text-foreground/85"
                      }
                    >
                      {label(entry.toStatus)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatSchoolDateTime(entry.createdAt)}
                    </p>
                  </li>
                ))}
              </ol>
            </div>

            {stages.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {stages.map(([title, stage, at]) => (
                  <div
                    key={title}
                    className="rounded-2xl border border-border/75 bg-muted/20 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
                        <CalendarClock className="size-4 text-primary" />
                        {title}
                      </p>
                      <Badge variant={statusVariant(stage!)}>
                        {label(stage!)}
                      </Badge>
                    </div>
                    {stage === "SCHEDULED" && at ? (
                      <p className="mt-2 text-xs font-medium text-muted-foreground">
                        {formatSchoolDateTime(at)} IST
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            )}

            {result.documentReviewRequired &&
              (!result.documents.length ||
                result.documents.some((d) => d.reviewStatus !== "VERIFIED")) && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/[0.06] p-4 text-sm text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <p className="leading-5">
                    Document verification is pending. Contact the admissions office for any required action.
                  </p>
                </div>
              )}

            {result.documents.length > 0 && (
              <div className="border-t border-border/70 pt-5">
                <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  Documents received
                </p>
                <div className="grid gap-2">
                  {result.documents.map((document) => (
                    <div
                      key={document.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-muted/20 px-3.5 py-2.5 text-sm"
                    >
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <FileCheck2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span className="truncate font-medium text-foreground">
                          {document.originalName}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          · {label(document.type)}
                        </span>
                      </span>
                      {document.reviewStatus ? (
                        <Badge variant={statusVariant(document.reviewStatus)}>
                          {label(document.reviewStatus)}
                        </Badge>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

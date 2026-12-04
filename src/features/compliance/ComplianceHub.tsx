"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileWarning,
  LoaderCircle,
  RefreshCw,
  Send,
  ShieldCheck,
  UserRoundCheck,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type CaseStatus = "OPEN" | "NOTICE_SENT" | "ACKNOWLEDGED" | "RESOLVED";
type NoticeChannel = "EMAIL" | "WHATSAPP" | "REGISTERED_POST" | "IN_PERSON" | "OTHER";

type Overview = {
  scope: {
    academicYear: { id: string; name: string } | null;
    udiseCode: string;
    threshold: number;
  };
  summary: {
    students: number;
    readinessScore: number;
    udiseReady: number;
    apaarReady: number;
    penReady: number;
    lowAttendance: number;
    openCases: number;
  };
  identityRows: Array<{
    enrollmentId: string;
    studentId: string;
    admissionNo: string;
    fullName: string;
    className: string;
    sectionName: string;
    rollNo: number | null;
    score: number;
    coreReady: boolean;
    apaarReady: boolean;
    penReady: boolean;
    parentContactAvailable: boolean;
    issues: Array<{ key: string; label: string }>;
  }>;
  attendanceRows: Array<{
    enrollmentId: string;
    studentId: string;
    admissionNo: string;
    fullName: string;
    className: string;
    sectionName: string;
    attendancePercentage: number;
    markedSessions: number;
    absent: number;
    parentContactAvailable: boolean;
    complianceCase: null | {
      id: string;
      status: CaseStatus;
      updatedAt: string;
      notices: Array<{
        id: string;
        channel: NoticeChannel;
        recipientMasked: string | null;
        evidenceReference: string | null;
        sentAt: string;
        acknowledgedAt: string | null;
      }>;
    };
  }>;
};

type NoticeTarget = Overview["attendanceRows"][number];

async function fetchOverview() {
  const response = await fetch("/api/v1/compliance", { cache: "no-store" });
  const payload = await response.json();
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || "Unable to load compliance data.");
  }
  return payload.data as Overview;
}

const CHANNEL_LABELS: Record<NoticeChannel, string> = {
  EMAIL: "Email",
  WHATSAPP: "WhatsApp",
  REGISTERED_POST: "Registered post",
  IN_PERSON: "In-person meeting",
  OTHER: "Other evidence",
};

function percentage(part: number, whole: number) {
  return whole ? Math.round((part / whole) * 100) : 0;
}

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  tone = "primary",
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: typeof ShieldCheck;
  tone?: "primary" | "success" | "warning";
}) {
  const tones = {
    primary: "bg-primary/10 text-primary",
    success: "bg-emerald-500/10 text-emerald-700",
    warning: "bg-amber-500/10 text-amber-700",
  };
  return (
    <Card>
      <CardContent className="flex items-start gap-4 p-5">
        <div className={`grid size-11 shrink-0 place-items-center rounded-2xl ${tones[tone]}`}>
          <Icon className="size-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
          <p className="mt-1 text-2xl font-black tracking-tight">{value}</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{detail}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function ReadinessBar({ score }: { score: number }) {
  return (
    <div className="flex min-w-32 items-center gap-3">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div
          className={`h-full rounded-full ${score >= 80 ? "bg-emerald-500" : score >= 55 ? "bg-amber-500" : "bg-rose-500"}`}
          style={{ width: `${score}%` }}
        />
      </div>
      <span className="w-9 text-right text-sm font-bold">{score}%</span>
    </div>
  );
}

function statusBadge(status: CaseStatus) {
  const labels: Record<CaseStatus, string> = {
    OPEN: "Open",
    NOTICE_SENT: "Notice recorded",
    ACKNOWLEDGED: "Acknowledged",
    RESOLVED: "Resolved",
  };
  const variants: Record<CaseStatus, "warning" | "info" | "success" | "outline"> = {
    OPEN: "warning",
    NOTICE_SENT: "info",
    ACKNOWLEDGED: "success",
    RESOLVED: "outline",
  };
  return <Badge variant={variants[status]}>{labels[status]}</Badge>;
}

export function ComplianceHub({ schoolSlug }: { schoolSlug: string }) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [target, setTarget] = useState<NoticeTarget | null>(null);
  const [channel, setChannel] = useState<NoticeChannel>("EMAIL");
  const [evidenceReference, setEvidenceReference] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      setOverview(await fetchOverview());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to load compliance data.");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchOverview()
      .then((data) => {
        if (active) setOverview(data);
      })
      .catch((error: unknown) => {
        if (active) {
          toast.error(error instanceof Error ? error.message : "Unable to load compliance data.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const priorityRows = useMemo(
    () => overview?.identityRows.filter((row) => row.issues.length > 0).slice(0, 100) ?? [],
    [overview],
  );

  async function recordNotice() {
    if (!target) return;
    setSaving(true);
    try {
      const response = await fetch("/api/v1/compliance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enrollmentId: target.enrollmentId,
          channel,
          evidenceReference: evidenceReference.trim() || undefined,
          notes: notes.trim() || undefined,
        }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message || "Unable to record notice evidence.");
      toast.success("Attendance warning evidence recorded.");
      setTarget(null);
      setEvidenceReference("");
      setNotes("");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to record notice evidence.");
    } finally {
      setSaving(false);
    }
  }

  async function changeCase(caseId: string, status: "OPEN" | "ACKNOWLEDGED" | "RESOLVED") {
    try {
      const response = await fetch(`/api/v1/compliance/cases/${caseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message || "Unable to update the case.");
      toast.success("Compliance case updated.");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update the case.");
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="flex min-h-72 items-center justify-center gap-3 text-muted-foreground">
          <LoaderCircle className="size-5 animate-spin" /> Preparing compliance workspace...
        </CardContent>
      </Card>
    );
  }

  if (!overview?.scope.academicYear) {
    return (
      <Card>
        <CardContent className="flex min-h-72 flex-col items-center justify-center text-center">
          <FileWarning className="size-10 text-amber-600" />
          <h2 className="mt-4 text-lg font-bold">Activate an academic year first</h2>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Compliance readiness is calculated against active enrollments and attendance in the current academic year.
          </p>
        </CardContent>
      </Card>
    );
  }

  const total = overview.summary.students;
  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-primary/15 bg-gradient-to-br from-primary/[0.09] via-card to-emerald-500/[0.06] p-5 shadow-sm sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap gap-2">
              <Badge variant={overview.scope.udiseCode ? "success" : "warning"}>
                {overview.scope.udiseCode ? `UDISE+ ${overview.scope.udiseCode}` : "UDISE+ code required"}
              </Badge>
              <Badge variant="info">{overview.scope.academicYear.name}</Badge>
              <Badge variant="outline">Attendance threshold {overview.scope.threshold}%</Badge>
            </div>
            <h2 className="mt-4 text-2xl font-black tracking-tight">Submission readiness and attendance evidence</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
              Resolve identity gaps before statutory exports, then preserve a dated record of every low-attendance parent warning and acknowledgement.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void load()} disabled={refreshing}>
              <RefreshCw className={`size-4 ${refreshing ? "animate-spin" : ""}`} /> Refresh
            </Button>
            <Button asChild>
              <Link href="/api/v1/compliance/udise-export" prefetch={false}>
                <Download className="size-4" /> Export readiness CSV
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Overall readiness" value={`${overview.summary.readinessScore}%`} detail={`${total} active student record${total === 1 ? "" : "s"} reviewed`} icon={ShieldCheck} />
        <MetricCard label="UDISE core ready" value={`${overview.summary.udiseReady}/${total}`} detail={`${percentage(overview.summary.udiseReady, total)}% have complete core identity and contact fields`} icon={ClipboardCheck} tone="success" />
        <MetricCard label="APAAR recorded" value={`${overview.summary.apaarReady}/${total}`} detail={`${overview.summary.penReady}/${total} also have PEN recorded`} icon={BadgeCheck} tone="success" />
        <MetricCard label="Attendance attention" value={overview.summary.lowAttendance} detail={`${overview.summary.openCases} evidence case${overview.summary.openCases === 1 ? "" : "s"} currently open`} icon={AlertTriangle} tone="warning" />
      </section>

      <Card>
        <CardHeader className="border-b border-border/60">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Student identity</p>
              <CardTitle className="mt-1">Records needing attention</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">Prioritized by lowest readiness score. Sensitive identity values are never displayed here.</p>
            </div>
            <Badge variant={priorityRows.length ? "warning" : "success"}>{priorityRows.length} need review</Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {priorityRows.length === 0 ? (
            <div className="flex min-h-48 flex-col items-center justify-center p-6 text-center">
              <UserRoundCheck className="size-9 text-emerald-600" />
              <p className="mt-3 font-bold">All active student records are ready</p>
              <p className="mt-1 text-sm text-muted-foreground">No identity or parent-contact gaps were detected.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-sm">
                <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr><th className="px-5 py-3">Student</th><th className="px-5 py-3">Class</th><th className="px-5 py-3">Readiness</th><th className="px-5 py-3">Missing information</th></tr>
                </thead>
                <tbody>
                  {priorityRows.map((row) => (
                    <tr key={row.enrollmentId} className="border-t border-border/60 align-top">
                      <td className="px-5 py-4"><p className="font-bold">{row.fullName}</p><p className="text-xs text-muted-foreground">Admission {row.admissionNo}</p></td>
                      <td className="px-5 py-4">{row.className} · {row.sectionName}{row.rollNo ? <p className="text-xs text-muted-foreground">Roll {row.rollNo}</p> : null}</td>
                      <td className="px-5 py-4"><ReadinessBar score={row.score} /></td>
                      <td className="px-5 py-4"><div className="flex max-w-xl flex-wrap gap-1.5">{row.issues.map((issue) => <Badge key={issue.key} variant={issue.key === "APAAR_ID" || issue.key === "PEN_NO" ? "info" : "warning"}>{issue.label}</Badge>)}</div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-border/60">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-600">Attendance compliance</p>
              <CardTitle className="mt-1">Parent warning and evidence register</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">Only students with recorded attendance below {overview.scope.threshold}% appear here.</p>
            </div>
            <Badge variant={overview.attendanceRows.length ? "warning" : "success"}>{overview.attendanceRows.length} below threshold</Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {overview.attendanceRows.length === 0 ? (
            <div className="flex min-h-48 flex-col items-center justify-center p-6 text-center">
              <CheckCircle2 className="size-9 text-emerald-600" />
              <p className="mt-3 font-bold">No attendance intervention is required</p>
              <p className="mt-1 text-sm text-muted-foreground">Students with no attendance opportunities are not incorrectly treated as 0%.</p>
            </div>
          ) : (
            <div className="divide-y divide-border/60">
              {overview.attendanceRows.map((row) => {
                const complianceCase = row.complianceCase;
                const latestNotice = complianceCase?.notices[0];
                return (
                  <article key={row.enrollmentId} className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">{row.fullName}</h3>{complianceCase ? statusBadge(complianceCase.status) : <Badge variant="warning">No notice recorded</Badge>}</div>
                      <p className="mt-1 text-sm text-muted-foreground">{row.className} · {row.sectionName} · Admission {row.admissionNo}</p>
                      <p className="mt-2 text-sm"><strong className="text-rose-600">{row.attendancePercentage}%</strong> across {row.markedSessions} marked session{row.markedSessions === 1 ? "" : "s"} · {row.absent} absent</p>
                      {latestNotice ? <p className="mt-1 text-xs text-muted-foreground">Latest evidence: {CHANNEL_LABELS[latestNotice.channel]} · {latestNotice.recipientMasked} · {new Date(latestNotice.sentAt).toLocaleDateString("en-IN")}</p> : null}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" onClick={() => { setTarget(row); setChannel(row.parentContactAvailable ? "EMAIL" : "IN_PERSON"); }}><Send className="size-4" /> Record warning</Button>
                      {complianceCase?.status === "NOTICE_SENT" ? <Button variant="outline" onClick={() => void changeCase(complianceCase.id, "ACKNOWLEDGED")}>Acknowledge</Button> : null}
                      {complianceCase && complianceCase.status !== "RESOLVED" ? <Button onClick={() => void changeCase(complianceCase.id, "RESOLVED")}>Resolve</Button> : null}
                      {complianceCase?.status === "RESOLVED" ? <Button variant="outline" onClick={() => void changeCase(complianceCase.id, "OPEN")}>Reopen</Button> : null}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(target)} onOpenChange={(open) => { if (!open && !saving) setTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record attendance warning</DialogTitle>
            <DialogDescription>
              Save evidence that the school contacted the family. This records the event; it does not automatically send a message.
            </DialogDescription>
          </DialogHeader>
          {target ? <div className="rounded-xl border bg-muted/30 p-3 text-sm"><p className="font-bold">{target.fullName}</p><p className="text-muted-foreground">{target.attendancePercentage}% attendance · {target.className} {target.sectionName}</p></div> : null}
          <div className="space-y-2">
            <label htmlFor="notice-channel" className="text-sm font-semibold">Contact channel</label>
            <select id="notice-channel" value={channel} onChange={(event) => setChannel(event.target.value as NoticeChannel)} className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm outline-none focus:ring-4 focus:ring-primary/10">
              {Object.entries(CHANNEL_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <div className="space-y-2"><label htmlFor="evidence-reference" className="text-sm font-semibold">Evidence reference</label><Input id="evidence-reference" value={evidenceReference} onChange={(event) => setEvidenceReference(event.target.value)} placeholder="Registered post receipt, email reference or meeting register" maxLength={500} /></div>
          <div className="space-y-2"><label htmlFor="notice-notes" className="text-sm font-semibold">Notes</label><Textarea id="notice-notes" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="What was communicated and any response received" maxLength={1000} /></div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTarget(null)} disabled={saving}>Cancel</Button>
            <Button onClick={() => void recordNotice()} disabled={saving}>{saving ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-4" />} Save evidence</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <p className="text-xs text-muted-foreground">Workspace: /{schoolSlug}/compliance · Export contains readiness indicators, not Aadhaar values.</p>
    </div>
  );
}

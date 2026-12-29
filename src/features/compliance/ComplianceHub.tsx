"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileWarning,
  LoaderCircle,
  Pencil,
  RefreshCw,
  Send,
  Settings2,
  ShieldCheck,
  Upload,
  UserRoundCheck,
} from "lucide-react";
import { toast } from "sonner";

import { PaginationBar } from "@/components/common/PaginationBar";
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
type ConsentStatus = "PENDING" | "RECEIVED" | "DECLINED" | "NOT_REQUIRED";
type ApaarWorkflowStatus = "NOT_SUBMITTED" | "SUBMITTED" | "GENERATED" | "REJECTED";
type ApaarStage = "MISSING_DATA" | "NEEDS_CONSENT" | "READY" | "SUBMITTED" | "GENERATED" | "REJECTED";
type DeadlineStatus = "UPCOMING" | "COMPLETED" | "CANCELLED";
type DeadlineCategory = "UDISE" | "APAAR" | "ATTENDANCE" | "BOARD" | "OTHER";

type StudentProfile = {
  fullName: string | null;
  fatherName: string | null;
  motherName: string | null;
  guardianName: string | null;
  fatherPhone: string | null;
  motherPhone: string | null;
  guardianPhone: string | null;
  fatherEmail: string | null;
  motherEmail: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  joinedDate: string | null;
  nationality: string | null;
  apaarId: string | null;
  penNo: string | null;
};

type Overview = {
  contactPrivacyPreview?: boolean;
  scope: {
    academicYear: { id: string; name: string } | null;
    udiseCode: string;
    threshold: number;
    today: string;
  };
  summary: {
    students: number;
    readinessScore: number;
    udiseReady: number;
    apaarReady: number;
    apaarSubmitted: number;
    apaarActionable: number;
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
    profile: StudentProfile;
    apaarConsent: null | {
      id: string;
      status: ConsentStatus;
      evidenceReference: string | null;
      notes: string | null;
      receivedAt: string | null;
      updatedAt: string;
    };
    apaarStage: ApaarStage;
    apaarWorkflow: null | {
      id: string;
      status: ApaarWorkflowStatus;
      submissionReference: string | null;
      rejectionReason: string | null;
      submittedAt: string | null;
      generatedAt: string | null;
      updatedAt: string;
    };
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
        deliveryStatus: "RECORDED" | "QUEUED" | "SENT" | "FAILED";
        providerReference: string | null;
        deliveryError: string | null;
      }>;
    };
  }>;
  deadlines: Array<{
    id: string;
    title: string;
    category: DeadlineCategory;
    dueDate: string;
    status: DeadlineStatus;
    notes: string | null;
    completedAt: string | null;
  }>;
};

type NoticeTarget = Overview["attendanceRows"][number];
type IdentityTarget = Overview["identityRows"][number];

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

const PROFILE_FIELDS: Array<{ key: keyof StudentProfile; label: string; type?: "email" | "date" }> = [
  { key: "fullName", label: "Full name" },
  { key: "fatherName", label: "Father name" },
  { key: "motherName", label: "Mother name" },
  { key: "guardianName", label: "Guardian name" },
  { key: "fatherPhone", label: "Father phone" },
  { key: "motherPhone", label: "Mother phone" },
  { key: "guardianPhone", label: "Guardian phone" },
  { key: "fatherEmail", label: "Father email", type: "email" },
  { key: "motherEmail", label: "Mother email", type: "email" },
  { key: "email", label: "Student email", type: "email" },
  { key: "address", label: "Address" },
  { key: "city", label: "City" },
  { key: "state", label: "State" },
  { key: "pincode", label: "PIN code" },
  { key: "joinedDate", label: "Joining date", type: "date" },
  { key: "nationality", label: "Nationality" },
  { key: "apaarId", label: "APAAR ID" },
  { key: "penNo", label: "PEN number" },
];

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
    primary: "bg-primary/5 text-primary ring-primary/[0.175] dark:bg-primary/15 dark:text-primary dark:ring-primary/25",
    success: "bg-emerald-50 text-emerald-600 ring-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/25",
    warning: "bg-amber-50 text-amber-600 ring-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/25",
  };
  return (
    <div className="flex items-start gap-3.5 rounded-2xl border border-border/80 bg-card px-4 py-3.5">
      <div className={`grid size-10 shrink-0 place-items-center rounded-xl ring-1 ${tones[tone]}`}>
        <Icon className="size-4.5" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{label}</p>
        <p className="mt-0.5 text-xl font-black tracking-tight tabular-nums text-foreground">{value}</p>
        <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">{detail}</p>
      </div>
    </div>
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

function apaarStageBadge(stage: ApaarStage) {
  const labels: Record<ApaarStage, string> = {
    MISSING_DATA: "Missing data",
    NEEDS_CONSENT: "Needs consent",
    READY: "Ready to submit",
    SUBMITTED: "Submitted",
    GENERATED: "Generated",
    REJECTED: "Rejected",
  };
  const variants: Record<ApaarStage, "warning" | "info" | "success" | "outline"> = {
    MISSING_DATA: "warning",
    NEEDS_CONSENT: "warning",
    READY: "success",
    SUBMITTED: "info",
    GENERATED: "success",
    REJECTED: "warning",
  };
  return <Badge variant={variants[stage]}>{labels[stage]}</Badge>;
}

export function ComplianceHub({ schoolSlug, initialStudentId = "" }: { schoolSlug: string; initialStudentId?: string }) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [target, setTarget] = useState<NoticeTarget | null>(null);
  const [channel, setChannel] = useState<NoticeChannel>("EMAIL");
  const [deliver, setDeliver] = useState(false);
  const [evidenceReference, setEvidenceReference] = useState("");
  const [notes, setNotes] = useState("");
  const [editingStudent, setEditingStudent] = useState<IdentityTarget | null>(null);
  const [studentDraft, setStudentDraft] = useState<StudentProfile | null>(null);
  const [consentTarget, setConsentTarget] = useState<IdentityTarget | null>(null);
  const [consentStatus, setConsentStatus] = useState<ConsentStatus>("PENDING");
  const [consentEvidence, setConsentEvidence] = useState("");
  const [consentNotes, setConsentNotes] = useState("");
  const [apaarTarget, setApaarTarget] = useState<IdentityTarget | null>(null);
  const [apaarStatus, setApaarStatus] = useState<ApaarWorkflowStatus>("NOT_SUBMITTED");
  const [apaarReference, setApaarReference] = useState("");
  const [apaarRejectionReason, setApaarRejectionReason] = useState("");
  const [apaarId, setApaarId] = useState("");
  const [udiseOpen, setUdiseOpen] = useState(false);
  const [udiseCode, setUdiseCode] = useState("");
  const [deadlineOpen, setDeadlineOpen] = useState(false);
  const [deadlineTitle, setDeadlineTitle] = useState("");
  const [deadlineCategory, setDeadlineCategory] = useState<DeadlineCategory>("UDISE");
  const [deadlineDate, setDeadlineDate] = useState("");
  const [deadlineNotes, setDeadlineNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [identitySearch, setIdentitySearch] = useState("");
  const [focusedStudentId, setFocusedStudentId] = useState(initialStudentId);
  const [stageFilter, setStageFilter] = useState<ApaarStage | "ALL">("ALL");
  const [identityPage, setIdentityPage] = useState(1);
  const [identityPageSize, setIdentityPageSize] = useState(15);
  const [deadlinesPage, setDeadlinesPage] = useState(1);
  const [deadlinesPageSize, setDeadlinesPageSize] = useState(10);
  const [attendancePage, setAttendancePage] = useState(1);
  const [attendancePageSize, setAttendancePageSize] = useState(10);
  const [activeTab, setActiveTab] = useState<"identity" | "deadlines" | "attendance">("identity");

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

  const matchedIdentityRows = useMemo(() => {
    const term = identitySearch.trim().toLowerCase();
    return (overview?.identityRows ?? []).filter(row => (!focusedStudentId || row.studentId === focusedStudentId) && (stageFilter === "ALL" || row.apaarStage === stageFilter) && [row.fullName, row.admissionNo, row.className, row.sectionName].some(value => value.toLowerCase().includes(term))).sort((a, b) => a.score - b.score);
  }, [overview, identitySearch, stageFilter, focusedStudentId]);
  const identityPages = Math.max(1, Math.ceil(matchedIdentityRows.length / identityPageSize));
  const safeIdentityPage = Math.min(identityPage, identityPages);
  const priorityRows = matchedIdentityRows.slice((safeIdentityPage - 1) * identityPageSize, safeIdentityPage * identityPageSize);
  const deadlineList = overview?.deadlines ?? [];
  const deadlinePages = Math.max(1, Math.ceil(deadlineList.length / deadlinesPageSize));
  const safeDeadlinesPage = Math.min(deadlinesPage, deadlinePages);
  const pagedDeadlines = deadlineList.slice((safeDeadlinesPage - 1) * deadlinesPageSize, safeDeadlinesPage * deadlinesPageSize);
  const attendanceList = overview?.attendanceRows ?? [];
  const attendancePages = Math.max(1, Math.ceil(attendanceList.length / attendancePageSize));
  const safeAttendancePage = Math.min(attendancePage, attendancePages);
  const pagedAttendanceRows = attendanceList.slice((safeAttendancePage - 1) * attendancePageSize, safeAttendancePage * attendancePageSize);
  const needsReviewCount = useMemo(
    () => overview?.identityRows.filter((row) => row.issues.length > 0).length ?? 0,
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
          deliver,
          evidenceReference: evidenceReference.trim() || undefined,
          notes: notes.trim() || undefined,
        }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message || "Unable to record notice evidence.");
      const result = payload.data?.notice;
      if (result?.deliveryStatus === "FAILED") {
        toast.error(result.deliveryError || "Delivery failed; the attempt was recorded.");
      } else {
        toast.success(deliver ? "Attendance warning processed and recorded." : "Attendance warning evidence recorded.");
      }
      setTarget(null);
      setDeliver(false);
      setEvidenceReference("");
      setNotes("");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to record notice evidence.");
    } finally {
      setSaving(false);
    }
  }

  function openStudentEditor(row: IdentityTarget) {
    setEditingStudent(row);
    setStudentDraft({
      ...row.profile,
      joinedDate: row.profile.joinedDate ? row.profile.joinedDate.slice(0, 10) : null,
    });
  }

  async function saveStudent() {
    if (!editingStudent || !studentDraft) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/v1/compliance/students/${editingStudent.studentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(PROFILE_FIELDS.filter(field => !overview?.contactPrivacyPreview || !["fatherPhone", "motherPhone", "guardianPhone"].includes(field.key)).map(field => [field.key, studentDraft[field.key]]))),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message || "Unable to update the student record.");
      toast.success("Student compliance record updated.");
      setEditingStudent(null);
      setStudentDraft(null);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update the student record.");
    } finally {
      setSaving(false);
    }
  }

  function openConsent(row: IdentityTarget) {
    setConsentTarget(row);
    setConsentStatus(row.apaarConsent?.status ?? "PENDING");
    setConsentEvidence(row.apaarConsent?.evidenceReference ?? "");
    setConsentNotes(row.apaarConsent?.notes ?? "");
  }

  async function saveConsent() {
    if (!consentTarget) return;
    setSaving(true);
    try {
      const response = await fetch("/api/v1/compliance/consents", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: consentTarget.studentId,
          status: consentStatus,
          evidenceReference: consentEvidence.trim() || undefined,
          notes: consentNotes.trim() || undefined,
        }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message || "Unable to update APAAR consent.");
      toast.success("APAAR consent updated.");
      setConsentTarget(null);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update APAAR consent.");
    } finally {
      setSaving(false);
    }
  }

  function openApaarWorkflow(row: IdentityTarget) {
    setApaarTarget(row);
    setApaarStatus(row.apaarStage === "GENERATED" ? "GENERATED" : row.apaarWorkflow?.status ?? "NOT_SUBMITTED");
    setApaarReference(row.apaarWorkflow?.submissionReference ?? "");
    setApaarRejectionReason(row.apaarWorkflow?.rejectionReason ?? "");
    setApaarId(row.profile.apaarId ?? "");
  }

  async function saveApaarWorkflow() {
    if (!apaarTarget) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/v1/compliance/apaar/${apaarTarget.studentId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: apaarStatus,
          submissionReference: apaarReference.trim() || undefined,
          rejectionReason: apaarRejectionReason.trim() || undefined,
          apaarId: apaarStatus === "GENERATED" ? apaarId.trim() : undefined,
        }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message || "Unable to update the APAAR workflow.");
      toast.success("APAAR workflow updated.");
      setApaarTarget(null);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update the APAAR workflow.");
    } finally {
      setSaving(false);
    }
  }

  async function saveUdise() {
    setSaving(true);
    try {
      const response = await fetch("/api/v1/compliance/udise", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ udiseCode: udiseCode.trim() }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message || "Unable to save UDISE+ code.");
      toast.success("UDISE+ code saved.");
      setUdiseOpen(false);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save UDISE+ code.");
    } finally {
      setSaving(false);
    }
  }

  async function createDeadline() {
    setSaving(true);
    try {
      const response = await fetch("/api/v1/compliance/deadlines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: deadlineTitle, category: deadlineCategory, dueDate: deadlineDate, notes: deadlineNotes.trim() || undefined }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message || "Unable to create the deadline.");
      toast.success("Compliance deadline created.");
      setDeadlineOpen(false);
      setDeadlineTitle("");
      setDeadlineDate("");
      setDeadlineNotes("");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create the deadline.");
    } finally {
      setSaving(false);
    }
  }

  async function changeDeadline(deadlineId: string, status: DeadlineStatus) {
    try {
      const response = await fetch(`/api/v1/compliance/deadlines/${deadlineId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message || "Unable to update the deadline.");
      toast.success("Compliance deadline updated.");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update the deadline.");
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

  if (!overview) return <Card><CardContent className="space-y-3 p-6 text-center"><p role="alert">Compliance data could not be loaded.</p><Button type="button" variant="outline" disabled={refreshing} onClick={() => void load()}>Retry</Button></CardContent></Card>;

  if (!overview.scope.academicYear) {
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
    <div className="space-y-4">
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={overview.scope.udiseCode ? "success" : "warning"}>
            {overview.scope.udiseCode ? `UDISE+ ${overview.scope.udiseCode}` : "UDISE+ code required"}
          </Badge>
          <Badge variant="info">{overview.scope.academicYear.name}</Badge>
          <Badge variant="outline">Attendance threshold {overview.scope.threshold}%</Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => { setUdiseCode(overview.scope.udiseCode); setUdiseOpen(true); }}>
            <Settings2 className="size-3.5" /> Configure UDISE+
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href={`/${schoolSlug}/bulk-operations/students`}>
              <Upload className="size-3.5" /> Bulk onboarding
            </Link>
          </Button>
          <Button size="sm" variant="outline" onClick={() => void load()} disabled={refreshing}>
            <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button asChild size="sm">
            <Link href="/api/v1/compliance/udise-export" prefetch={false}>
              <Download className="size-3.5" /> Export CSV
            </Link>
          </Button>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Overall readiness" value={`${overview.summary.readinessScore}%`} detail={`${total} active student record${total === 1 ? "" : "s"} reviewed`} icon={ShieldCheck} />
        <MetricCard label="UDISE core ready" value={`${overview.summary.udiseReady}/${total}`} detail={`${percentage(overview.summary.udiseReady, total)}% have complete core identity and contact fields`} icon={ClipboardCheck} tone="success" />
        <MetricCard label="APAAR generated" value={`${overview.summary.apaarReady}/${total}`} detail={`${overview.summary.apaarActionable} ready · ${overview.summary.apaarSubmitted} submitted · ${overview.summary.penReady}/${total} have PEN`} icon={BadgeCheck} tone="success" />
        <MetricCard label="Attendance attention" value={overview.summary.lowAttendance} detail={`${overview.summary.openCases} evidence case${overview.summary.openCases === 1 ? "" : "s"} currently open`} icon={AlertTriangle} tone="warning" />
      </section>

      <div className="sticky top-0 z-20 -mx-1 bg-background/90 px-1 py-1.5 backdrop-blur-md print:hidden">
        <div role="tablist" aria-label="Compliance sections" className="inline-flex flex-wrap items-center gap-1 rounded-2xl border bg-card p-1 shadow-xs">
          {([
            { id: "identity", label: `Student Identity (${needsReviewCount})` },
            { id: "deadlines", label: `Statutory Deadlines (${overview.deadlines.length})` },
            { id: "attendance", label: `Attendance Warnings (${overview.attendanceRows.length})` },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${activeTab === tab.id ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <Card className={activeTab !== "deadlines" ? "hidden print:block" : ""}>
        <CardHeader className="border-b border-border/60">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Compliance calendar</p>
              <CardTitle className="mt-1">Statutory deadlines</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">Track UDISE+, APAAR, attendance and board submission dates for this academic year.</p>
            </div>
            <Button onClick={() => setDeadlineOpen(true)}><CalendarDays className="size-4" /> Add deadline</Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {overview.deadlines.length === 0 ? (
            <div className="flex min-h-36 flex-col items-center justify-center p-6 text-center">
              <CalendarDays className="size-8 text-muted-foreground" />
              <p className="mt-3 font-bold">No compliance deadlines added</p>
              <p className="mt-1 text-sm text-muted-foreground">Add the next submission date so it stays visible to school administrators.</p>
            </div>
          ) : (
            <>
              <div className="divide-y divide-border/60">
                {pagedDeadlines.map((deadline) => {
                  const overdue = deadline.status === "UPCOMING" && deadline.dueDate.slice(0, 10) < overview.scope.today;
                  return <div key={deadline.id} className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-muted/35 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                    <div><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-bold text-foreground">{deadline.title}</p><Badge variant={deadline.status === "COMPLETED" ? "success" : overdue ? "warning" : "info"}>{deadline.status === "COMPLETED" ? "Completed" : overdue ? "Overdue" : deadline.category}</Badge></div><p className="mt-1 text-xs text-muted-foreground">Due {new Date(deadline.dueDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}{deadline.notes ? ` · ${deadline.notes}` : ""}</p></div>
                    <div className="flex gap-2">{deadline.status !== "COMPLETED" ? <Button size="sm" variant="outline" className="h-8 rounded-lg text-xs" onClick={() => void changeDeadline(deadline.id, "COMPLETED")}>Mark complete</Button> : <Button size="sm" variant="outline" className="h-8 rounded-lg text-xs" onClick={() => void changeDeadline(deadline.id, "UPCOMING")}>Reopen</Button>}{deadline.status !== "CANCELLED" ? <Button size="sm" variant="ghost" className="h-8 rounded-lg text-xs" onClick={() => void changeDeadline(deadline.id, "CANCELLED")}>Cancel</Button> : null}</div>
                  </div>;
                })}
              </div>
              <div className="border-t border-border/60 px-4 py-3 sm:px-5">
                <PaginationBar
                  page={safeDeadlinesPage}
                  pageSize={deadlinesPageSize}
                  totalItems={deadlineList.length}
                  itemLabel="deadlines"
                  pageSizeOptions={[10, 25, 50]}
                  onPageChange={setDeadlinesPage}
                  onPageSizeChange={(size) => { setDeadlinesPageSize(size); setDeadlinesPage(1); }}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card className={activeTab !== "identity" ? "hidden print:block" : ""}>
        <CardHeader className="border-b border-border/60">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Student identity</p>
              <CardTitle className="mt-1">Records needing attention</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">Prioritized by lowest readiness score. Sensitive identity values are never displayed here.</p>
            </div>
            <Badge variant={needsReviewCount ? "warning" : "success"}>{needsReviewCount} need review</Badge>
          </div>
        </CardHeader>
        <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2.5">
          {focusedStudentId && <Button type="button" size="sm" variant="secondary" onClick={() => { setFocusedStudentId(""); setIdentityPage(1); }}>Focused student · Show all</Button>}
          <Input aria-label="Find student compliance records" placeholder="Name, admission number, class or section" value={identitySearch} onChange={event => { setIdentitySearch(event.target.value); setIdentityPage(1); }} className="h-9 w-full rounded-xl sm:max-w-xs"/>
          <select aria-label="APAAR workflow stage" value={stageFilter} onChange={event => { setStageFilter(event.target.value as ApaarStage | "ALL"); setIdentityPage(1); }} className="h-9 rounded-xl border border-input bg-card pl-3 pr-9 text-xs font-medium"><option value="ALL">All APAAR stages</option>{(["MISSING_DATA","NEEDS_CONSENT","READY","SUBMITTED","GENERATED","REJECTED"] as const).map(stage => <option key={stage} value={stage}>{stage.replaceAll("_", " ")}</option>)}</select>
          <Button type="button" variant="ghost" size="sm" className="h-9 rounded-xl text-xs" onClick={() => { setIdentitySearch(""); setStageFilter("ALL"); setFocusedStudentId(""); setIdentityPage(1); }}>Clear</Button>
          <span className="ml-auto text-xs font-medium tabular-nums text-muted-foreground" aria-live="polite">{matchedIdentityRows.length.toLocaleString("en-IN")} matching</span>
        </div>
        <CardContent className="p-0">
          {priorityRows.length === 0 ? (
            <div className="flex min-h-48 flex-col items-center justify-center p-6 text-center">
              <UserRoundCheck className="size-9 text-emerald-600" />
              <p className="mt-3 font-bold">No matching student records</p>
              <p className="mt-1 text-sm text-muted-foreground">Change the filters, or use bulk onboarding if the year has no students.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1080px] text-sm">
                <thead className="bg-muted/35 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                  <tr><th className="px-5 py-3">Student</th><th className="px-5 py-3">Class</th><th className="px-5 py-3">Readiness</th><th className="px-5 py-3">Missing information</th><th className="px-5 py-3">APAAR consent</th><th className="px-5 py-3">APAAR workflow</th><th className="px-5 py-3 text-right">Action</th></tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {priorityRows.map((row) => (
                    <tr key={row.enrollmentId} className="align-top transition-colors hover:bg-muted/30">
                      <td className="px-5 py-3.5"><p className="font-bold text-foreground">{row.fullName}</p><p className="text-xs text-muted-foreground">Admission {row.admissionNo}</p></td>
                      <td className="px-5 py-3.5 text-xs font-medium">{row.className} · {row.sectionName}{row.rollNo ? <p className="mt-0.5 text-muted-foreground">Roll {row.rollNo}</p> : null}</td>
                      <td className="px-5 py-3.5"><ReadinessBar score={row.score} /></td>
                      <td className="px-5 py-3.5"><div className="flex max-w-xl flex-wrap gap-1.5">{row.issues.length ? row.issues.map((issue) => <Badge key={issue.key} variant={issue.key === "APAAR_ID" || issue.key === "PEN_NO" ? "info" : "warning"}>{issue.label}</Badge>) : <Badge variant="success">Complete</Badge>}</div></td>
                      <td className="px-5 py-3.5"><Button size="sm" variant="outline" className="h-8 rounded-lg text-xs" onClick={() => openConsent(row)}>{row.apaarConsent?.status ? row.apaarConsent.status.replaceAll("_", " ") : "Record status"}</Button></td>
                      <td className="px-5 py-3.5">{apaarStageBadge(row.apaarStage)}{row.apaarWorkflow?.submissionReference ? <p className="mt-1 max-w-40 truncate text-xs text-muted-foreground">{row.apaarWorkflow.submissionReference}</p> : null}</td>
                      <td className="px-5 py-3.5"><div className="flex justify-end gap-2"><Button size="sm" variant="outline" className="h-8 rounded-lg text-xs" onClick={() => openApaarWorkflow(row)}>Update APAAR</Button><Button size="sm" className="h-8 rounded-lg text-xs" onClick={() => openStudentEditor(row)}><Pencil className="size-3.5" /> Fix record</Button></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {matchedIdentityRows.length > 0 && (
            <div className="border-t border-border/60 px-4 py-3 sm:px-5">
              <PaginationBar
                page={safeIdentityPage}
                pageSize={identityPageSize}
                totalItems={matchedIdentityRows.length}
                itemLabel="students"
                pageSizeOptions={[10, 15, 25, 50]}
                onPageChange={setIdentityPage}
                onPageSizeChange={(size) => { setIdentityPageSize(size); setIdentityPage(1); }}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <Card className={activeTab !== "attendance" ? "hidden print:block" : ""}>
        <CardHeader className="border-b border-border/60">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-600 dark:text-amber-400">Attendance compliance</p>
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
            <>
              <div className="divide-y divide-border/60">
                {pagedAttendanceRows.map((row) => {
                  const complianceCase = row.complianceCase;
                  const latestNotice = complianceCase?.notices[0];
                  return (
                    <article key={row.enrollmentId} className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-muted/35 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-bold text-foreground">{row.fullName}</h3>{complianceCase ? statusBadge(complianceCase.status) : <Badge variant="warning">No notice recorded</Badge>}</div>
                        <p className="mt-0.5 text-xs text-muted-foreground">{row.className} · {row.sectionName} · Admission {row.admissionNo}</p>
                        <p className="mt-1.5 text-xs"><span className="mr-1.5 inline-flex rounded-md bg-rose-50 px-1.5 py-0.5 font-bold tabular-nums text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">{row.attendancePercentage}%</span>across {row.markedSessions} marked session{row.markedSessions === 1 ? "" : "s"} · {row.absent} absent</p>
                        {latestNotice ? <p className="mt-1 text-[11px] text-muted-foreground">Latest evidence: {CHANNEL_LABELS[latestNotice.channel]} · {latestNotice.recipientMasked} · {latestNotice.deliveryStatus.toLowerCase()} · {new Date(latestNotice.sentAt).toLocaleDateString("en-IN")}</p> : null}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" className="h-8 rounded-lg text-xs" onClick={() => { setTarget(row); setChannel(row.parentContactAvailable ? "EMAIL" : "IN_PERSON"); }}><Send className="size-3.5" /> Record warning</Button>
                        {complianceCase?.status === "NOTICE_SENT" ? <Button size="sm" variant="outline" className="h-8 rounded-lg text-xs" onClick={() => void changeCase(complianceCase.id, "ACKNOWLEDGED")}>Acknowledge</Button> : null}
                        {complianceCase && complianceCase.status !== "RESOLVED" ? <Button size="sm" className="h-8 rounded-lg text-xs" onClick={() => void changeCase(complianceCase.id, "RESOLVED")}>Resolve</Button> : null}
                        {complianceCase?.status === "RESOLVED" ? <Button size="sm" variant="outline" className="h-8 rounded-lg text-xs" onClick={() => void changeCase(complianceCase.id, "OPEN")}>Reopen</Button> : null}
                      </div>
                    </article>
                  );
                })}
              </div>
              <div className="border-t border-border/60 px-4 py-3 sm:px-5">
                <PaginationBar
                  page={safeAttendancePage}
                  pageSize={attendancePageSize}
                  totalItems={attendanceList.length}
                  itemLabel="warnings"
                  pageSizeOptions={[10, 25, 50]}
                  onPageChange={setAttendancePage}
                  onPageSizeChange={(size) => { setAttendancePageSize(size); setAttendancePage(1); }}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(target)} onOpenChange={(open) => { if (!open && !saving) setTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record attendance warning</DialogTitle>
            <DialogDescription>
              Send an approved email or WhatsApp warning now, or record evidence of contact completed outside SchoolDB.
            </DialogDescription>
          </DialogHeader>
          {target ? <div className="rounded-xl border bg-muted/30 p-3 text-sm"><p className="font-bold">{target.fullName}</p><p className="text-muted-foreground">{target.attendancePercentage}% attendance · {target.className} {target.sectionName}</p></div> : null}
          <div className="space-y-2">
            <label htmlFor="notice-channel" className="text-sm font-semibold">Contact channel</label>
            <select id="notice-channel" value={channel} onChange={(event) => setChannel(event.target.value as NoticeChannel)} className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm outline-none focus:ring-4 focus:ring-primary/10">
              {Object.entries(CHANNEL_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          {channel === "EMAIL" || channel === "WHATSAPP" ? <label className="flex items-start gap-3 rounded-xl border bg-muted/30 p-3 text-sm"><input type="checkbox" checked={deliver} onChange={(event) => setDeliver(event.target.checked)} className="mt-0.5 size-4" /><span><strong>Send through SchoolDB now</strong><span className="mt-0.5 block text-xs leading-5 text-muted-foreground">Email uses Resend. WhatsApp requires family opt-in, automation enabled, and the approved attendance template.</span></span></label> : null}
          <div className="space-y-2"><label htmlFor="evidence-reference" className="text-sm font-semibold">Evidence reference</label><Input id="evidence-reference" value={evidenceReference} onChange={(event) => setEvidenceReference(event.target.value)} placeholder="Registered post receipt, email reference or meeting register" maxLength={500} /></div>
          <div className="space-y-2"><label htmlFor="notice-notes" className="text-sm font-semibold">Notes</label><Textarea id="notice-notes" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="What was communicated and any response received" maxLength={1000} /></div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTarget(null)} disabled={saving}>Cancel</Button>
            <Button onClick={() => void recordNotice()} disabled={saving}>{saving ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-4" />} {deliver ? "Send and record" : "Save evidence"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editingStudent)} onOpenChange={(open) => { if (!open && !saving) { setEditingStudent(null); setStudentDraft(null); } }}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader><DialogTitle>Fix student compliance record</DialogTitle><DialogDescription>Update only the fields used for UDISE+, APAAR, PEN and parent-contact readiness. All changes are tenant-scoped and audited.</DialogDescription></DialogHeader>
          {editingStudent ? <div className="rounded-xl border bg-muted/30 p-3 text-sm"><p className="font-bold">{editingStudent.fullName}</p><p className="text-muted-foreground">Admission {editingStudent.admissionNo} · {editingStudent.className} {editingStudent.sectionName}</p></div> : null}
          {overview?.contactPrivacyPreview && <p className="text-sm text-muted-foreground">Parent phone fields are protected. Existing numbers are retained and cannot be edited here.</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            {studentDraft ? PROFILE_FIELDS.filter(field => !overview?.contactPrivacyPreview || !["fatherPhone", "motherPhone", "guardianPhone"].includes(field.key)).map((field) => <div key={field.key} className={field.key === "address" ? "space-y-2 sm:col-span-2" : "space-y-2"}><label htmlFor={`profile-${field.key}`} className="text-sm font-semibold">{field.label}</label><Input id={`profile-${field.key}`} type={field.type || "text"} value={studentDraft[field.key] ?? ""} onChange={(event) => setStudentDraft((current) => current ? { ...current, [field.key]: event.target.value || null } : current)} /></div>) : null}
          </div>
          <DialogFooter><Button variant="outline" onClick={() => { setEditingStudent(null); setStudentDraft(null); }} disabled={saving}>Cancel</Button><Button onClick={() => void saveStudent()} disabled={saving}>{saving ? <LoaderCircle className="size-4 animate-spin" /> : <Pencil className="size-4" />} Save corrections</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(consentTarget)} onOpenChange={(open) => { if (!open && !saving) setConsentTarget(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>APAAR consent register</DialogTitle><DialogDescription>Record the parent or guardian decision and the reference to the paper or digital evidence held by the school.</DialogDescription></DialogHeader>
          {consentTarget ? <div className="rounded-xl border bg-muted/30 p-3 text-sm"><p className="font-bold">{consentTarget.fullName}</p><p className="text-muted-foreground">Admission {consentTarget.admissionNo}</p></div> : null}
          <div className="space-y-2"><label htmlFor="consent-status" className="text-sm font-semibold">Consent status</label><select id="consent-status" value={consentStatus} onChange={(event) => setConsentStatus(event.target.value as ConsentStatus)} className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm"><option value="PENDING">Pending</option><option value="RECEIVED">Received</option><option value="DECLINED">Declined</option><option value="NOT_REQUIRED">Not required</option></select></div>
          <div className="space-y-2"><label htmlFor="consent-evidence" className="text-sm font-semibold">Evidence reference</label><Input id="consent-evidence" value={consentEvidence} onChange={(event) => setConsentEvidence(event.target.value)} placeholder="Consent form number, file reference or register page" maxLength={500} /></div>
          <div className="space-y-2"><label htmlFor="consent-notes" className="text-sm font-semibold">Notes</label><Textarea id="consent-notes" value={consentNotes} onChange={(event) => setConsentNotes(event.target.value)} maxLength={1000} /></div>
          <DialogFooter><Button variant="outline" onClick={() => setConsentTarget(null)} disabled={saving}>Cancel</Button><Button onClick={() => void saveConsent()} disabled={saving}>{saving ? <LoaderCircle className="size-4 animate-spin" /> : <BadgeCheck className="size-4" />} Save consent</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(apaarTarget)} onOpenChange={(open) => { if (!open && !saving) setApaarTarget(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>APAAR workflow</DialogTitle><DialogDescription>Move a ready student through submission, generation or rejection. Every change is school-scoped and audited.</DialogDescription></DialogHeader>
          {apaarTarget ? <div className="rounded-xl border bg-muted/30 p-3 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-bold">{apaarTarget.fullName}</p><p className="text-muted-foreground">Admission {apaarTarget.admissionNo} · PEN {apaarTarget.profile.penNo || "missing"}</p></div>{apaarStageBadge(apaarTarget.apaarStage)}</div></div> : null}
          <div className="space-y-2"><label htmlFor="apaar-workflow-status" className="text-sm font-semibold">Workflow status</label><select id="apaar-workflow-status" value={apaarStatus} onChange={(event) => setApaarStatus(event.target.value as ApaarWorkflowStatus)} className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm"><option value="NOT_SUBMITTED">Not submitted</option><option value="SUBMITTED">Submitted</option><option value="GENERATED">Generated</option><option value="REJECTED">Rejected</option></select></div>
          <div className="space-y-2"><label htmlFor="apaar-submission-reference" className="text-sm font-semibold">Submission reference</label><Input id="apaar-submission-reference" value={apaarReference} onChange={(event) => setApaarReference(event.target.value)} placeholder="UDISE+ batch, acknowledgement or register reference" maxLength={500} /></div>
          {apaarStatus === "GENERATED" ? <div className="space-y-2"><label htmlFor="generated-apaar-id" className="text-sm font-semibold">12-digit APAAR ID</label><Input id="generated-apaar-id" inputMode="numeric" value={apaarId} onChange={(event) => setApaarId(event.target.value.replace(/\D/g, "").slice(0, 12))} placeholder="12 digits" maxLength={12} /></div> : null}
          {apaarStatus === "REJECTED" ? <div className="space-y-2"><label htmlFor="apaar-rejection-reason" className="text-sm font-semibold">Rejection reason</label><Textarea id="apaar-rejection-reason" value={apaarRejectionReason} onChange={(event) => setApaarRejectionReason(event.target.value)} placeholder="Record the mismatch or rejection returned by the authority" maxLength={1000} /></div> : null}
          <DialogFooter><Button variant="outline" onClick={() => setApaarTarget(null)} disabled={saving}>Cancel</Button><Button onClick={() => void saveApaarWorkflow()} disabled={saving || (apaarStatus === "GENERATED" && apaarId.length !== 12) || (apaarStatus === "REJECTED" && apaarRejectionReason.trim().length < 3)}>{saving ? <LoaderCircle className="size-4 animate-spin" /> : <BadgeCheck className="size-4" />} Save workflow</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={udiseOpen} onOpenChange={(open) => { if (!saving) setUdiseOpen(open); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Configure UDISE+</DialogTitle><DialogDescription>Enter the school&apos;s official 11-digit UDISE+ code. This is included in readiness exports and required for core readiness.</DialogDescription></DialogHeader>
          <div className="space-y-2"><label htmlFor="udise-code" className="text-sm font-semibold">UDISE+ code</label><Input id="udise-code" inputMode="numeric" value={udiseCode} onChange={(event) => setUdiseCode(event.target.value.replace(/\D/g, "").slice(0, 11))} placeholder="11 digits" maxLength={11} /></div>
          <DialogFooter><Button variant="outline" onClick={() => setUdiseOpen(false)} disabled={saving}>Cancel</Button><Button onClick={() => void saveUdise()} disabled={saving || udiseCode.length !== 11}>{saving ? <LoaderCircle className="size-4 animate-spin" /> : <Settings2 className="size-4" />} Save UDISE+</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deadlineOpen} onOpenChange={(open) => { if (!saving) setDeadlineOpen(open); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add compliance deadline</DialogTitle><DialogDescription>Create a visible school-level deadline for the active academic year.</DialogDescription></DialogHeader>
          <div className="space-y-2"><label htmlFor="deadline-title" className="text-sm font-semibold">Title</label><Input id="deadline-title" value={deadlineTitle} onChange={(event) => setDeadlineTitle(event.target.value)} placeholder="Example: UDISE+ student data submission" maxLength={200} /></div>
          <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><label htmlFor="deadline-category" className="text-sm font-semibold">Category</label><select id="deadline-category" value={deadlineCategory} onChange={(event) => setDeadlineCategory(event.target.value as DeadlineCategory)} className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm"><option value="UDISE">UDISE+</option><option value="APAAR">APAAR</option><option value="ATTENDANCE">Attendance</option><option value="BOARD">Board</option><option value="OTHER">Other</option></select></div><div className="space-y-2"><label htmlFor="deadline-date" className="text-sm font-semibold">Due date</label><Input id="deadline-date" type="date" value={deadlineDate} onChange={(event) => setDeadlineDate(event.target.value)} /></div></div>
          <div className="space-y-2"><label htmlFor="deadline-notes" className="text-sm font-semibold">Notes</label><Textarea id="deadline-notes" value={deadlineNotes} onChange={(event) => setDeadlineNotes(event.target.value)} maxLength={1000} /></div>
          <DialogFooter><Button variant="outline" onClick={() => setDeadlineOpen(false)} disabled={saving}>Cancel</Button><Button onClick={() => void createDeadline()} disabled={saving || deadlineTitle.trim().length < 3 || !deadlineDate}>{saving ? <LoaderCircle className="size-4 animate-spin" /> : <CalendarDays className="size-4" />} Add deadline</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <p className="text-xs text-muted-foreground">Workspace: /{schoolSlug}/compliance · Export contains readiness indicators, not Aadhaar values.</p>
    </div>
  );
}

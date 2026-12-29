"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import {
  GraduationCap,
  HandHeart,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/common/PageHeader";
import { PaginationBar } from "@/components/common/PaginationBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ALUMNI_ENGAGEMENT_STATUSES, canContactAlumnus, engagementLabel } from "./alumni";

type Alumni = {
  id: string;
  graduationYear: number;
  graduationClass: string | null;
  currentCity: string | null;
  higherEducation: string | null;
  occupation: string | null;
  organization: string | null;
  linkedinUrl: string | null;
  contactConsent: boolean;
  engagementStatus: (typeof ALUMNI_ENGAGEMENT_STATUSES)[number];
  lastContactedAt: string | null;
  notes: string | null;
  student: {
    id: string;
    fullName: string | null;
    admissionNo: string;
    email: string | null;
    phone: string | null;
    imageUrl: string | null;
  };
};

type Candidate = {
  id: string;
  fullName: string | null;
  admissionNo: string;
  currentClass: string | null;
};

type AlumniData = {
  alumni: Alumni[];
  candidates: Candidate[];
  pagination: { page: number; pageSize: number; totalItems: number };
  years: number[];
  graduationClasses: string[];
  metrics: { total: number; consented: number; engaged: number; displayed: number };
};

const EMPTY: AlumniData = {
  alumni: [],
  candidates: [],
  pagination: { page: 1, pageSize: 25, totalItems: 0 },
  years: [],
  graduationClasses: [],
  metrics: { total: 0, consented: 0, engaged: 0, displayed: 0 },
};

const fieldClass =
  "h-10 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15";
const textAreaClass =
  "min-h-24 w-full rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15";

const metricTones = {
  indigo: {
    ring: "ring-primary/15",
    icon: "bg-primary/12 text-primary dark:bg-primary/20 dark:text-primary",
  },
  emerald: {
    ring: "ring-brand-accent/15",
    icon: "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/20 dark:text-brand-accent",
  },
  amber: {
    ring: "ring-brand-accent/15",
    icon: "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/20 dark:text-brand-accent",
  },
  violet: {
    ring: "ring-brand-accent/15",
    icon: "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/20 dark:text-brand-accent",
  },
} as const;

function Metric({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof UsersRound;
  label: string;
  value: number;
  tone: keyof typeof metricTones;
}) {
  const styles = metricTones[tone];
  return (
    <div
      className={`flex items-start justify-between gap-3 rounded-2xl border bg-card p-4 shadow-xs ring-1 ${styles.ring}`}
    >
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          {label}
        </p>
        <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">
          {value}
        </p>
      </div>
      <div
        className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${styles.icon}`}
      >
        <Icon className="size-5" />
      </div>
    </div>
  );
}

export function AlumniHub({ initialStudentId = "" }: { initialStudentId?: string }) {
  const [data, setData] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const requestVersion = useRef(0);
  const requestRef = useRef<AbortController | null>(null);
  const [search, setSearch] = useState("");
  const [focusedStudentId, setFocusedStudentId] = useState(initialStudentId);
  const [year, setYear] = useState("");
  const [status, setStatus] = useState("");
  const [graduationClass, setGraduationClass] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [graduateOpen, setGraduateOpen] = useState(false);
  const [graduateDraft, setGraduateDraft] = useState({
    studentId: "",
    graduationYear: String(new Date().getFullYear()),
    graduationClass: "",
    contactConsent: false,
  });
  const [editing, setEditing] = useState<Alumni | null>(null);
  const [editDraft, setEditDraft] = useState<Record<string, string | boolean>>({});

  const load = useCallback(async () => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    const version = ++requestVersion.current;
    setLoading(true);
    setLoadError(false);
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (search.trim()) params.set("search", search.trim());
      if (focusedStudentId) params.set("studentId", focusedStudentId);
      if (year) params.set("graduationYear", year);
      if (graduationClass) params.set("graduationClass", graduationClass);
      if (status) params.set("engagementStatus", status);
      const response = await fetch(`/api/v1/alumni?${params}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      const json = await response.json();
      if (!response.ok || !json.success) {
        throw new Error(json.message || "Unable to load alumni.");
      }
      if (version === requestVersion.current && !controller.signal.aborted) {
        setData(json.data);
      }
    } catch {
      if (version === requestVersion.current && !controller.signal.aborted) {
        setData(EMPTY);
        setLoadError(true);
      }
    } finally {
      if (version === requestVersion.current && !controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [search, status, year, focusedStudentId, graduationClass, page, pageSize]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250);
    return () => {
      window.clearTimeout(timer);
      requestRef.current?.abort();
    };
  }, [load]);

  const safePage = data.pagination.page;
  const paginatedAlumni = data.alumni;

  async function graduate() {
    if (!graduateDraft.studentId) return toast.error("Select a student.");
    setSaving(true);
    try {
      const response = await fetch("/api/v1/alumni", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...graduateDraft,
          graduationYear: Number(graduateDraft.graduationYear),
        }),
      });
      const json = await response.json();
      if (!response.ok || !json.success) {
        throw new Error(json.message || "Unable to create alumni profile.");
      }
      toast.success(json.message);
      setGraduateOpen(false);
      setGraduateDraft({
        studentId: "",
        graduationYear: String(new Date().getFullYear()),
        graduationClass: "",
        contactConsent: false,
      });
      await load();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to create alumni profile.",
      );
    } finally {
      setSaving(false);
    }
  }

  function beginEdit(alumnus: Alumni) {
    setEditing(alumnus);
    setEditDraft({
      graduationYear: String(alumnus.graduationYear),
      graduationClass: alumnus.graduationClass || "",
      currentCity: alumnus.currentCity || "",
      higherEducation: alumnus.higherEducation || "",
      occupation: alumnus.occupation || "",
      organization: alumnus.organization || "",
      linkedinUrl: alumnus.linkedinUrl || "",
      contactConsent: alumnus.contactConsent,
      engagementStatus: alumnus.engagementStatus,
      notes: alumnus.notes || "",
    });
  }

  async function saveEdit() {
    if (!editing) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/v1/alumni/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...editDraft,
          graduationYear: Number(editDraft.graduationYear),
        }),
      });
      const json = await response.json();
      if (!response.ok || !json.success) {
        throw new Error(json.message || "Unable to update alumni profile.");
      }
      toast.success(json.message);
      setEditing(null);
      await load();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to update alumni profile.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function markContacted(alumnus: Alumni) {
    if (!canContactAlumnus(alumnus)) {
      return toast.error("Outreach requires consent and must respect Do not contact status.");
    }
    try {
      const response = await fetch(`/api/v1/alumni/${alumnus.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lastContactedAt: new Date().toISOString(),
          engagementStatus:
            alumnus.engagementStatus === "UNCONTACTED"
              ? "CONTACTED"
              : alumnus.engagementStatus,
        }),
      });
      const json = await response.json();
      if (!response.ok || !json.success) {
        throw new Error(json.message || "Unable to record outreach.");
      }
      toast.success("Outreach recorded.");
      await load();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to record outreach.",
      );
    }
  }

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        title="Alumni register"
        description="Former students by graduating batch and class. Keep education, career and contact preferences up to date."
        action={
          <Button
            onClick={() => {
              const candidate = focusedStudentId
                ? data.candidates.find((item) => item.id === focusedStudentId)
                : undefined;
              if (candidate) {
                setGraduateDraft((draft) => ({
                  ...draft,
                  studentId: candidate.id,
                  graduationClass: candidate.currentClass || "",
                }));
              }
              setGraduateOpen(true);
            }}
          >
            <Plus className="size-4" /> Graduate student
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          icon={GraduationCap}
          label="Total alumni"
          value={data.metrics.total}
          tone="indigo"
        />
        <Metric
          icon={ShieldCheck}
          label="Outreach permitted"
          value={data.metrics.consented}
          tone="emerald"
        />
        <Metric
          icon={HandHeart}
          label="Engaged / mentors"
          value={data.metrics.engaged}
          tone="amber"
        />
        <Metric
          icon={UsersRound}
          label="Matching alumni"
          value={data.metrics.displayed}
          tone="violet"
        />
      </div>

      <Card className="rounded-2xl border shadow-xs">
        <CardContent className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-[minmax(220px,1fr)_150px_160px_190px_auto]">
          <label className="relative">
            <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
            <input
              className={`${fieldClass} pl-9`}
              value={search}
              onChange={(event) => { setSearch(event.target.value); setPage(1); }}
              aria-label="Search alumni"
              placeholder="Name, admission no., role or company"
            />
          </label>
          <select className={fieldClass} value={year} onChange={event => { setYear(event.target.value); setPage(1); }} aria-label="Graduating batch">
            <option value="">All batches</option>{data.years.map(batch => <option key={batch} value={batch}>{batch} batch</option>)}
          </select>
          <select className={fieldClass} value={graduationClass} onChange={event => { setGraduationClass(event.target.value); setPage(1); }} aria-label="Graduation class">
            <option value="">All leaving classes</option>{data.graduationClasses.map(label => <option key={label} value={label}>{label}</option>)}
          </select>
          <select
            aria-label="Engagement stage"
            className={fieldClass}
            value={status}
            onChange={(event) => { setStatus(event.target.value); setPage(1); }}
          >
            <option value="">All engagement stages</option>
            {ALUMNI_ENGAGEMENT_STATUSES.map((item) => (
              <option key={item} value={item}>
                {engagementLabel(item)}
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setSearch("");
              setYear("");
              setStatus("");
              setFocusedStudentId("");
              setGraduationClass("");
              setPage(1);
            }}
          >
            Clear filters
          </Button>
        </CardContent>
      </Card>

      {loadError ? (
        <Card className="rounded-2xl">
          <CardContent className="p-5 text-center">
            <p role="alert">Alumni directory unavailable.</p>
            <Button
              type="button"
              variant="outline"
              className="mt-3"
              onClick={() => void load()}
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : loading ? (
        <div className="flex min-h-52 items-center justify-center text-muted-foreground">
          <LoaderCircle className="mr-2 size-5 animate-spin" /> Loading alumni…
        </div>
      ) : data.alumni.length === 0 ? (
        <Card className="rounded-2xl border-dashed">
          <CardContent className="flex min-h-56 flex-col items-center justify-center text-center">
            <GraduationCap className="mb-3 size-10 text-muted-foreground/40" />
            <h2 className="font-semibold text-foreground">No alumni found</h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Graduate an active student or adjust the directory filters.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <section className="overflow-hidden rounded-2xl border bg-card shadow-xs">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/20 px-4 py-3">
              <h2 className="text-sm font-semibold">Graduated students</h2>
              <p className="text-xs text-muted-foreground">Latest batch first · class & section · admission number</p>
            </header>
            <Table className="min-w-[1120px]">
              <TableHeader><TableRow>
                {["Alumnus", "Admission no.", "Batch", "Leaving class", "Education / career", "Contact preference", "Engagement", "Actions"].map(label => <TableHead key={label} className="px-4 text-xs">{label}</TableHead>)}
              </TableRow></TableHeader>
              <TableBody>
                {paginatedAlumni.map((alumnus, index) => {
                  const previous = paginatedAlumni[index - 1];
                  const groupStart = !previous || previous.graduationYear !== alumnus.graduationYear || previous.graduationClass !== alumnus.graduationClass;
                  const contactAllowed = canContactAlumnus(alumnus);
                  return <Fragment key={alumnus.id}>
                    {groupStart && <TableRow className="bg-muted/30 hover:bg-muted/30"><TableCell colSpan={8} className="px-4 py-2 text-xs font-semibold">{alumnus.graduationYear} batch<span className="mx-2 text-muted-foreground">/</span>{alumnus.graduationClass || "Leaving class not recorded"}</TableCell></TableRow>}
                    <TableRow>
                      <TableCell className="px-4 py-3"><button type="button" className="text-left text-sm font-semibold text-foreground hover:text-primary hover:underline" onClick={() => beginEdit(alumnus)}>{alumnus.student.fullName || "Unnamed alumnus"}</button>{alumnus.currentCity && <p className="mt-1 text-xs text-muted-foreground">{alumnus.currentCity}</p>}</TableCell>
                      <TableCell className="px-4 font-mono text-xs">{alumnus.student.admissionNo}</TableCell>
                      <TableCell className="px-4 text-sm tabular-nums">{alumnus.graduationYear}</TableCell>
                      <TableCell className="px-4 text-sm">{alumnus.graduationClass || "Not recorded"}</TableCell>
                      <TableCell className="max-w-56 px-4 text-xs"><p>{[alumnus.occupation, alumnus.organization].filter(Boolean).join(" · ") || alumnus.higherEducation || "Not recorded"}</p>{alumnus.higherEducation && (alumnus.occupation || alumnus.organization) && <p className="mt-1 text-muted-foreground">{alumnus.higherEducation}</p>}</TableCell>
                      <TableCell className="max-w-64 px-4 text-xs"><span className={contactAllowed ? "font-medium text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"}>{contactAllowed ? "Outreach permitted" : alumnus.engagementStatus === "DO_NOT_CONTACT" ? "Do not contact" : "Consent not recorded"}</span>{contactAllowed && <><p className="mt-1 truncate text-muted-foreground" title={alumnus.student.email ?? undefined}>{alumnus.student.email}</p><p className="text-muted-foreground">{alumnus.student.phone}</p></>}</TableCell>
                      <TableCell className="px-4"><Badge variant="outline">{engagementLabel(alumnus.engagementStatus)}</Badge>{alumnus.lastContactedAt && <p className="mt-1 text-[11px] text-muted-foreground">Last contact {new Date(alumnus.lastContactedAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</p>}</TableCell>
                      <TableCell className="px-4"><div className="flex items-center gap-2"><Button size="icon" variant="ghost" aria-label={`Edit ${alumnus.student.fullName || alumnus.student.admissionNo}`} onClick={() => beginEdit(alumnus)}><Pencil className="size-4" /></Button><Button size="sm" variant="outline" disabled={!contactAllowed} onClick={() => void markContacted(alumnus)}>Record outreach</Button></div></TableCell>
                    </TableRow>
                  </Fragment>;
                })}
              </TableBody>
            </Table>
          </section>

          <div>
            <PaginationBar
              className="px-4 py-4 sm:px-5"
              page={safePage}
              pageSize={pageSize}
              totalItems={data.pagination.totalItems}
              itemLabel="alumni"
              pageSizeOptions={[10, 25, 50]}
              onPageChange={setPage}
              onPageSizeChange={(nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              }}
            />
          </div>
        </div>
      )}

      <Dialog
        open={graduateOpen}
        onOpenChange={(open) => {
          if (!saving) setGraduateOpen(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Graduate student</DialogTitle>
            <DialogDescription>
              This changes the student status to Alumni and closes active
              enrollments. The transition is audited.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <label className="block text-sm font-semibold text-foreground">
              Student
              <select
                className={`${fieldClass} mt-1.5`}
                value={graduateDraft.studentId}
                onChange={(event) => {
                  const candidate = data.candidates.find(
                    (item) => item.id === event.target.value,
                  );
                  setGraduateDraft((draft) => ({
                    ...draft,
                    studentId: event.target.value,
                    graduationClass: candidate?.currentClass || "",
                  }));
                }}
              >
                <option value="">Select an active student</option>
                {data.candidates.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.fullName || "Unnamed student"} ·{" "}
                    {candidate.admissionNo}
                    {candidate.currentClass ? ` · ${candidate.currentClass}` : ""}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold text-foreground">
                Graduation year
                <input
                  className={`${fieldClass} mt-1.5`}
                  value={graduateDraft.graduationYear}
                  onChange={(event) =>
                    setGraduateDraft((draft) => ({
                      ...draft,
                      graduationYear: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="text-sm font-semibold text-foreground">
                Graduating class
                <input
                  className={`${fieldClass} mt-1.5`}
                  value={graduateDraft.graduationClass}
                  onChange={(event) =>
                    setGraduateDraft((draft) => ({
                      ...draft,
                      graduationClass: event.target.value,
                    }))
                  }
                />
              </label>
            </div>
            <label className="flex items-start gap-3 rounded-xl border p-3 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 size-4"
                checked={graduateDraft.contactConsent}
                onChange={(event) =>
                  setGraduateDraft((draft) => ({
                    ...draft,
                    contactConsent: event.target.checked,
                  }))
                }
              />
              <span>
                <strong className="block text-foreground">
                  Contact consent is on file
                </strong>
                <span className="text-muted-foreground">
                  Only enable this when the school has evidence of alumni
                  outreach consent.
                </span>
              </span>
            </label>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setGraduateOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button onClick={() => void graduate()} disabled={saving}>
              {saving && <LoaderCircle className="size-4 animate-spin" />}{" "}
              Graduate student
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open && !saving) setEditing(null);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit alumni profile</DialogTitle>
            <DialogDescription>
              Maintain career details, consent, and engagement for{" "}
              {editing?.student.fullName || "this alumnus"}.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              ["graduationYear", "Graduation year"],
              ["graduationClass", "Graduating class"],
              ["currentCity", "Current city"],
              ["occupation", "Occupation"],
              ["organization", "Organization"],
              ["higherEducation", "Higher education"],
              ["linkedinUrl", "LinkedIn URL"],
            ].map(([key, label]) => (
              <label
                key={key}
                className={`text-sm font-semibold text-foreground ${
                  key === "linkedinUrl" ? "sm:col-span-2" : ""
                }`}
              >
                {label}
                <input
                  className={`${fieldClass} mt-1.5`}
                  value={String(editDraft[key] ?? "")}
                  onChange={(event) =>
                    setEditDraft((draft) => ({
                      ...draft,
                      [key]: event.target.value,
                    }))
                  }
                />
              </label>
            ))}
            <label className="text-sm font-semibold text-foreground">
              Engagement
              <select
                className={`${fieldClass} mt-1.5`}
                value={String(editDraft.engagementStatus || "UNCONTACTED")}
                onChange={(event) =>
                  setEditDraft((draft) => ({
                    ...draft,
                    engagementStatus: event.target.value,
                  }))
                }
              >
                {ALUMNI_ENGAGEMENT_STATUSES.map((item) => (
                  <option key={item} value={item}>
                    {engagementLabel(item)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-3 self-end rounded-xl border p-3 text-sm font-semibold text-foreground">
              <input
                type="checkbox"
                className="size-4"
                checked={Boolean(editDraft.contactConsent)}
                onChange={(event) =>
                  setEditDraft((draft) => ({
                    ...draft,
                    contactConsent: event.target.checked,
                  }))
                }
              />{" "}
              Contact consent on file
            </label>
            <label className="text-sm font-semibold text-foreground sm:col-span-2">
              Notes
              <textarea
                className={`${textAreaClass} mt-1.5`}
                value={String(editDraft.notes || "")}
                onChange={(event) =>
                  setEditDraft((draft) => ({
                    ...draft,
                    notes: event.target.value,
                  }))
                }
              />
            </label>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditing(null)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button onClick={() => void saveEdit()} disabled={saving}>
              {saving && <LoaderCircle className="size-4 animate-spin" />} Save
              profile
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

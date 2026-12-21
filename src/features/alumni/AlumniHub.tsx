"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BriefcaseBusiness,
  GraduationCap,
  HandHeart,
  LoaderCircle,
  MapPin,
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
import { ALUMNI_ENGAGEMENT_STATUSES, engagementLabel } from "./alumni";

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
  metrics: { total: number; consented: number; engaged: number; displayed: number };
};

const EMPTY: AlumniData = {
  alumni: [],
  candidates: [],
  metrics: { total: 0, consented: 0, engaged: 0, displayed: 0 },
};

const fieldClass =
  "h-10 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15";
const textAreaClass =
  "min-h-24 w-full rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15";

const metricTones = {
  indigo: {
    ring: "ring-indigo-500/15",
    icon: "bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300",
  },
  emerald: {
    ring: "ring-emerald-500/15",
    icon: "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300",
  },
  amber: {
    ring: "ring-amber-500/15",
    icon: "bg-amber-500/12 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300",
  },
  violet: {
    ring: "ring-violet-500/15",
    icon: "bg-violet-500/12 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300",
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
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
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
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (focusedStudentId) params.set("studentId", focusedStudentId);
      if (year) params.set("graduationYear", year);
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
        setPage(1);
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
  }, [search, status, year, focusedStudentId]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250);
    return () => {
      window.clearTimeout(timer);
      requestRef.current?.abort();
    };
  }, [load]);

  const totalPages = Math.max(1, Math.ceil(data.alumni.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedAlumni = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return data.alumni.slice(start, start + pageSize);
  }, [data.alumni, safePage, pageSize]);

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
    if (!alumnus.contactConsent) {
      return toast.error("Record contact consent before outreach.");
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
        title="Alumni Network"
        description="Graduate students, maintain career profiles, and track consent-led engagement."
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
          label="Contact consent"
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
          label="In current view"
          value={data.metrics.displayed}
          tone="violet"
        />
      </div>

      <Card className="rounded-2xl border shadow-xs">
        <CardContent className="grid gap-3 p-4 md:grid-cols-[1fr_150px_190px_auto]">
          <label className="relative">
            <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
            <input
              className={`${fieldClass} pl-9`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search alumni"
              placeholder="Name, admission no., role or company"
            />
          </label>
          <input
            className={fieldClass}
            value={year}
            onChange={(event) => setYear(event.target.value)}
            inputMode="numeric"
            aria-label="Graduation year"
            placeholder="Graduation year"
          />
          <select
            aria-label="Engagement stage"
            className={fieldClass}
            value={status}
            onChange={(event) => setStatus(event.target.value)}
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
          <div className="grid gap-4 lg:grid-cols-2">
            {paginatedAlumni.map((alumnus) => (
              <Card
                key={alumnus.id}
                className="rounded-2xl border shadow-xs transition-colors hover:border-indigo-500/30"
              >
                <CardContent className="space-y-3.5 p-5">
                  <div className="flex items-start gap-3.5">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-indigo-500/12 font-bold text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
                      {alumnus.student.fullName?.charAt(0) || "A"}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-sm font-semibold text-foreground">
                          {alumnus.student.fullName || "Unnamed alumnus"}
                        </h2>
                        <Badge variant="outline">
                          {engagementLabel(alumnus.engagementStatus)}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        <span className="font-mono">
                          {alumnus.student.admissionNo}
                        </span>{" "}
                        · Class of {alumnus.graduationYear}
                        {alumnus.graduationClass
                          ? ` · ${alumnus.graduationClass}`
                          : ""}
                      </p>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Edit alumni profile"
                      onClick={() => beginEdit(alumnus)}
                    >
                      <Pencil className="size-4" />
                    </Button>
                  </div>

                  <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                    <p className="flex items-center gap-2">
                      <BriefcaseBusiness className="size-3.5 shrink-0 text-muted-foreground" />
                      {[alumnus.occupation, alumnus.organization]
                        .filter(Boolean)
                        .join(" at ") || "Career not recorded"}
                    </p>
                    <p className="flex items-center gap-2">
                      <MapPin className="size-3.5 shrink-0 text-muted-foreground" />
                      {alumnus.currentCity || "Location not recorded"}
                    </p>
                  </div>

                  <div className="rounded-xl bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
                    {alumnus.contactConsent ? (
                      <span>
                        <strong className="text-emerald-600 dark:text-emerald-400">
                          Consent recorded.
                        </strong>{" "}
                        {[alumnus.student.email, alumnus.student.phone]
                          .filter(Boolean)
                          .join(" · ") || "No contact details on student record."}
                      </span>
                    ) : (
                      <span>
                        <strong className="text-amber-600 dark:text-amber-400">
                          No outreach consent.
                        </strong>{" "}
                        Contact details remain hidden.
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <p className="text-xs text-muted-foreground">
                      {alumnus.lastContactedAt
                        ? `Last contacted ${new Date(alumnus.lastContactedAt).toLocaleDateString("en-IN")}`
                        : "No outreach recorded"}
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!alumnus.contactConsent}
                      onClick={() => void markContacted(alumnus)}
                    >
                      Record outreach
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="rounded-2xl border bg-card px-4 py-3 shadow-xs">
            <PaginationBar
              page={safePage}
              pageSize={pageSize}
              totalItems={data.alumni.length}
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

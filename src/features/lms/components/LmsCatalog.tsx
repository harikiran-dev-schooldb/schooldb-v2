"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  FileText,
  FolderKanban,
  GraduationCap,
  Plus,
  Search,
  Sparkles,
  Trash2,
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SyllabusSelect } from "@/components/common/select/SyllabusSelect";
import { AcademicBranchSelect } from "@/components/common/select/AcademicBranchSelect";
import { ClassSelect } from "@/components/common/select/ClassSelect";
import type { LmsCourseSummary, LmsOptionsData } from "../types";

type CourseListPayload = {
  items: LmsCourseSummary[];
  stats: {
    totalCourses: number;
    publishedCourses: number;
    totalModules: number;
    totalLessons: number;
  };
};

const STATUS_BADGE: Record<
  LmsCourseSummary["status"],
  { label: string; variant: "default" | "secondary" | "outline" }
> = {
  PUBLISHED: { label: "Published", variant: "default" },
  DRAFT: { label: "Draft", variant: "secondary" },
  ARCHIVED: { label: "Archived", variant: "outline" },
};

export function LmsCatalog() {
  const params = useParams<{ schoolSlug: string }>();
  const router = useRouter();
  const schoolSlug = params.schoolSlug;

  const [data, setData] = useState<CourseListPayload | null>(null);
  const [options, setOptions] = useState<LmsOptionsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [syllabusFilter, setSyllabusFilter] = useState<string>("");
  const [branchFilter, setBranchFilter] = useState<string>("");
  const [classFilter, setClassFilter] = useState<string>("");

  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [academicYearId, setAcademicYearId] = useState("");
  const [formSyllabusId, setFormSyllabusId] = useState("");
  const [formBranchId, setFormBranchId] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED">("DRAFT");

  const [reloadKey, setReloadKey] = useState(0);
  const reloadCourses = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams();
    if (search.trim()) qs.set("search", search.trim());
    if (statusFilter !== "ALL") qs.set("status", statusFilter);
    if (classFilter) qs.set("classId", classFilter);

    void fetch(`/api/v1/lms/courses?${qs.toString()}`, { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.message || "Failed to load courses.");
        if (active) setData(json.data);
      })
      .catch((err) => {
        if (active) {
          toast.error(err instanceof Error ? err.message : "Failed to load courses.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [search, statusFilter, classFilter, reloadKey]);

  useEffect(() => {
    void fetch("/api/v1/lms/options", { cache: "no-store" })
      .then((res) => res.json())
      .then((json) => {
        if (json?.data) {
          const opts = json.data as LmsOptionsData;
          setOptions(opts);
          const activeYear = opts.academicYears.find((y) => y.active) ?? opts.academicYears[0];
          if (activeYear) setAcademicYearId(activeYear.id);
        }
      })
      .catch(() => {});
  }, []);

  const selectedClassSections = useMemo(
    () => options?.classes.find((c) => c.id === classId)?.sections ?? [],
    [options, classId],
  );

  async function handleCreateCourse(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !classId) {
      toast.error("Please enter a course title and select a class.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/lms/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          academicYearId: academicYearId || null,
          classId,
          sectionId: sectionId || null,
          subjectId: subjectId || null,
          teacherId: teacherId || null,
          status,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not create course.");
      toast.success("Course created.");
      setCreateOpen(false);
      setTitle("");
      setDescription("");
      setSectionId("");
      setSubjectId("");
      router.push(`/${schoolSlug}/lms/${json.data.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create course.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteCourse(courseId: string, courseTitle: string) {
    if (!window.confirm(`Delete "${courseTitle}" and all its chapters and lessons?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/v1/lms/courses/${courseId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not delete course.");
      toast.success("Course deleted.");
      reloadCourses();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete course.");
    }
  }

  const stats = data?.stats ?? {
    totalCourses: 0,
    publishedCourses: 0,
    totalModules: 0,
    totalLessons: 0,
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Courses
            </CardTitle>
            <GraduationCap className="size-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalCourses}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Published
            </CardTitle>
            <Sparkles className="size-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.publishedCourses}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Chapters
            </CardTitle>
            <FolderKanban className="size-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalModules}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Lessons
            </CardTitle>
            <FileText className="size-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalLessons}</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-4 border-b border-border/60 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search courses or subjects..."
                className="pl-9"
              />
            </div>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 rounded-xl border border-input bg-card px-3 text-sm"
            >
              <option value="ALL">All statuses</option>
              <option value="PUBLISHED">Published</option>
              <option value="DRAFT">Draft</option>
              <option value="ARCHIVED">Archived</option>
            </select>

            <SyllabusSelect
              value={syllabusFilter}
              allowAll
              triggerClassName="h-10 w-full sm:w-36"
              onChange={(val) => {
                setSyllabusFilter(val ?? "");
                setBranchFilter("");
                setClassFilter("");
              }}
            />

            <AcademicBranchSelect
              syllabusId={syllabusFilter || undefined}
              value={branchFilter}
              allowAll
              triggerClassName="h-10 w-full sm:w-36"
              onChange={(val) => {
                setBranchFilter(val ?? "");
                setClassFilter("");
              }}
            />

            <ClassSelect
              syllabusId={syllabusFilter || undefined}
              branchId={branchFilter || undefined}
              value={classFilter}
              allowAll
              triggerClassName="h-10 w-full sm:w-40"
              onChange={(val) => setClassFilter(val ?? "")}
            />
          </div>

          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="mr-1.5 size-4" />
            New course
          </Button>
        </CardHeader>

        <CardContent className="pt-6">
          {loading ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-44 animate-pulse rounded-xl border border-border/60 bg-muted/40"
                />
              ))}
            </div>
          ) : !data?.items.length ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-14 text-center">
              <span className="mb-3 grid size-12 place-items-center rounded-xl bg-secondary text-primary">
                <BookOpen className="size-6" />
              </span>
              <h3 className="text-base font-semibold">No courses yet</h3>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Create your first course to organize chapters, study notes, video lessons, and student progress tracking.
              </p>
              <Button className="mt-4" onClick={() => setCreateOpen(true)}>
                <Plus className="mr-1.5 size-4" />
                Create course
              </Button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {data.items.map((course) => {
                const badge = STATUS_BADGE[course.status];
                return (
                  <Card
                    key={course.id}
                    className="flex flex-col justify-between transition-shadow hover:shadow-md"
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7 text-muted-foreground hover:text-destructive"
                          onClick={() => handleDeleteCourse(course.id, course.title)}
                          aria-label={`Delete ${course.title}`}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                      <CardTitle className="mt-2 line-clamp-2 text-base">
                        <Link
                          href={`/${schoolSlug}/lms/${course.id}`}
                          className="hover:text-primary hover:underline"
                        >
                          {course.title}
                        </Link>
                      </CardTitle>
                      <p className="text-xs font-medium text-muted-foreground">
                        {course.class.name}
                        {course.section ? ` · Sec ${course.section.name}` : " · All sections"}
                        {course.subject ? ` · ${course.subject.name}` : ""}
                      </p>
                    </CardHeader>

                    <CardContent className="flex flex-1 flex-col justify-between gap-4">
                      <p className="line-clamp-2 text-sm text-muted-foreground">
                        {course.description || "No description added yet."}
                      </p>

                      <div className="flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
                        <span>
                          {course.moduleCount} chapter{course.moduleCount === 1 ? "" : "s"} ·{" "}
                          {course.lessonCount} lesson{course.lessonCount === 1 ? "" : "s"}
                        </span>
                        <Link
                          href={`/${schoolSlug}/lms/${course.id}`}
                          className="font-semibold text-primary hover:underline"
                        >
                          Manage →
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create LMS course</DialogTitle>
            <DialogDescription>
              Set up a course for a class and subject, then add chapters and lessons.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateCourse} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="lms-course-title">Course title</Label>
              <Input
                id="lms-course-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Grade 10 Physics — Term 1"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Syllabus</Label>
                <SyllabusSelect
                  value={formSyllabusId}
                  allowAll
                  disabled={submitting}
                  onChange={(val) => {
                    setFormSyllabusId(val ?? "");
                    setFormBranchId("");
                    setClassId("");
                    setSectionId("");
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Branch</Label>
                <AcademicBranchSelect
                  syllabusId={formSyllabusId || undefined}
                  value={formBranchId}
                  allowAll
                  disabled={submitting}
                  onChange={(val) => {
                    setFormBranchId(val ?? "");
                    setClassId("");
                    setSectionId("");
                  }}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Class</Label>
                <ClassSelect
                  syllabusId={formSyllabusId || undefined}
                  branchId={formBranchId || undefined}
                  value={classId}
                  disabled={submitting}
                  placeholder="Select class"
                  onChange={(val) => {
                    setClassId(val ?? "");
                    setSectionId("");
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lms-course-section">Section (optional)</Label>
                <select
                  id="lms-course-section"
                  value={sectionId}
                  onChange={(e) => setSectionId(e.target.value)}
                  disabled={!classId}
                  className="h-9 w-full appearance-none rounded-md border border-input bg-card px-3 pr-8 text-sm text-foreground disabled:opacity-50"
                >
                  <option value="">All sections</option>
                  {selectedClassSections.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="lms-course-subject">Subject</Label>
                <select
                  id="lms-course-subject"
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="h-9 w-full appearance-none rounded-md border border-input bg-card px-3 pr-8 text-sm text-foreground"
                >
                  <option value="">General / Unassigned</option>
                  {(options?.subjects ?? []).map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lms-course-teacher">Lead teacher (optional)</Label>
                <select
                  id="lms-course-teacher"
                  value={teacherId}
                  onChange={(e) => setTeacherId(e.target.value)}
                  className="h-9 w-full appearance-none rounded-md border border-input bg-card px-3 pr-8 text-sm text-foreground"
                >
                  <option value="">Assign automatically / none</option>
                  {(options?.teachers ?? []).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="lms-course-year">Academic year</Label>
                <select
                  id="lms-course-year"
                  value={academicYearId}
                  onChange={(e) => setAcademicYearId(e.target.value)}
                  className="h-9 w-full appearance-none rounded-md border border-input bg-card px-3 pr-8 text-sm text-foreground"
                >
                  {(options?.academicYears ?? []).map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.name}
                      {y.active ? " (Active)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lms-course-status">Initial status</Label>
                <select
                  id="lms-course-status"
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as "DRAFT" | "PUBLISHED")
                  }
                  className="h-9 w-full appearance-none rounded-md border border-input bg-card px-3 pr-8 text-sm text-foreground"
                >
                  <option value="DRAFT">Draft (hidden from students)</option>
                  <option value="PUBLISHED">Published (visible to students)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lms-course-description">Description</Label>
              <Textarea
                id="lms-course-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Learning objectives, syllabus overview, or instructions..."
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Creating..." : "Create & open builder"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

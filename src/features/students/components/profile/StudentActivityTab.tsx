"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  FileEdit,
  FileUp,
  GraduationCap,
  UserPlus,
  UserRound,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PaginationBar } from "@/components/common/PaginationBar";
import { formatSchoolDateMedium, formatSchoolTime } from "@/lib/date-time";

type ActivityType =
  | "STUDENT_CREATED"
  | "PROFILE_UPDATED"
  | "ENROLLMENT_CREATED"
  | "ENROLLMENT_CHANGED"
  | "ATTENDANCE_MARKED"
  | "FEE_PAYMENT"
  | "FEE_CONCESSION"
  | "STATUS_CHANGED"
  | "PARENT_UPDATED"
  | "DOCUMENT_UPLOADED"
  | "DOCUMENT_DELETED"
  | "STUDENT_PROMOTED"
  | "DOCUMENT_UPDATED"
  | "FEE_ASSIGNED"
  | "FEE_PAYMENT_VOIDED"
  | "EXAM_MARKS_UPDATED"
  | "EXAM_RESULT_PUBLISHED"
  | "LEAVE_REQUEST_CREATED"
  | "LEAVE_REQUEST_UPDATED"
  | "HOUSE_ASSIGNED"
  | "TRANSPORT_ASSIGNED"
  | "TRANSPORT_REMOVED"
  | "LIBRARY_BOOK_ISSUED"
  | "LIBRARY_BOOK_RETURNED"
  | "LIBRARY_BOOK_RENEWED"
  | "CERTIFICATE_ISSUED"
  | "CERTIFICATE_CANCELLED";

type StudentActivity = {
  id: string;
  type: ActivityType;
  title: string;
  description: string | null;
  performedByUserId: string | null;
  performedBy: { id: string; firstName: string | null; lastName: string | null } | null;
  metadata: unknown;
  createdAt: string;
};

type Props = {
  studentId: string;
};

function changedFieldLabels(metadata: unknown) {
  if (!metadata || typeof metadata !== "object" || !("fields" in metadata)) return [];
  const fields = (metadata as { fields?: unknown }).fields;
  if (!Array.isArray(fields)) return [];
  return fields.flatMap((field) => {
    if (typeof field === "object" && field && "label" in field) {
      const label = (field as { label?: unknown }).label;
      return typeof label === "string" && label.trim() ? [label] : [];
    }
    if (typeof field !== "string") return [];
    return [
      field
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/^./, (value) => value.toUpperCase()),
    ];
  });
}

function usefulActivities(items: StudentActivity[]) {
  return items.filter((activity) => {
    if (activity.title === "Attendance finalized") return false;
    const legacyGenericProfileUpdate =
      activity.type === "PROFILE_UPDATED" &&
      changedFieldLabels(activity.metadata).length === 0 &&
      activity.description?.startsWith("Profile information for ");
    return !legacyGenericProfileUpdate;
  });
}

function formatDate(value: string) {
  return formatSchoolDateMedium(value);
}

function formatTime(value: string) {
  return formatSchoolTime(value);
}

function getActivityConfig(type: ActivityType) {
  switch (type) {
    case "STUDENT_CREATED":
    case "CERTIFICATE_ISSUED":
    case "CERTIFICATE_CANCELLED":
      return {
        label: type === "STUDENT_CREATED" ? "Student Created" : "Certificate",
        icon: type === "STUDENT_CREATED" ? UserPlus : CheckCircle2,
        className:
          "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300",
        badgeClassName:
          "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300",
      };

    case "PROFILE_UPDATED":
    case "EXAM_MARKS_UPDATED":
      return {
        label: type === "PROFILE_UPDATED" ? "Profile Updated" : "Exam Marks",
        icon: type === "PROFILE_UPDATED" ? FileEdit : GraduationCap,
        className:
          "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/20 dark:text-brand-accent",
        badgeClassName:
          "border-brand-accent/25 bg-brand-accent/5 text-brand-accent dark:border-brand-accent/60 dark:bg-brand-accent/[0.075] dark:text-brand-accent",
      };

    case "ENROLLMENT_CREATED":
    case "ENROLLMENT_CHANGED":
    case "STUDENT_PROMOTED":
    case "EXAM_RESULT_PUBLISHED":
      return {
        label:
          type === "ENROLLMENT_CREATED"
            ? "Enrollment"
            : type === "ENROLLMENT_CHANGED"
              ? "Enrollment Changed"
              : type === "STUDENT_PROMOTED"
                ? "Promotion"
                : "Exam Result",
        icon: GraduationCap,
        className: "bg-secondary text-primary",
        badgeClassName:
          "border-primary/25 bg-secondary text-secondary-foreground",
      };

    case "ATTENDANCE_MARKED":
    case "LEAVE_REQUEST_CREATED":
    case "LEAVE_REQUEST_UPDATED":
      return {
        label: type === "ATTENDANCE_MARKED" ? "Attendance" : "Leave Request",
        icon: CalendarDays,
        className:
          "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/20 dark:text-brand-accent",
        badgeClassName:
          "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300",
      };

    case "FEE_PAYMENT":
    case "FEE_ASSIGNED":
      return {
        label: type === "FEE_PAYMENT" ? "Fee Payment" : "Fee Assigned",
        icon: CreditCard,
        className:
          "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/20 dark:text-brand-accent",
        badgeClassName:
          "border-brand-accent/25 bg-brand-accent/5 text-brand-accent dark:border-brand-accent/60 dark:bg-brand-accent/[0.075] dark:text-brand-accent",
      };

    case "FEE_CONCESSION":
      return {
        label: "Fee Concession",
        icon: CreditCard,
        className:
          "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/20 dark:text-brand-accent",
        badgeClassName:
          "border-brand-accent/25 bg-brand-accent/5 text-brand-accent dark:border-brand-accent/60 dark:bg-brand-accent/[0.075] dark:text-brand-accent",
      };

    case "STATUS_CHANGED":
    case "FEE_PAYMENT_VOIDED":
    case "DOCUMENT_DELETED":
      return {
        label:
          type === "STATUS_CHANGED"
            ? "Status Changed"
            : type === "FEE_PAYMENT_VOIDED"
              ? "Payment Voided"
              : "Document Deleted",
        icon:
          type === "STATUS_CHANGED"
            ? AlertCircle
            : type === "FEE_PAYMENT_VOIDED"
              ? CreditCard
              : FileUp,
        className:
          "bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300",
        badgeClassName:
          "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300",
      };

    case "PARENT_UPDATED":
    case "HOUSE_ASSIGNED":
      return {
        label:
          type === "PARENT_UPDATED" ? "Parent Information" : "House Assignment",
        icon: UserRound,
        className:
          "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/20 dark:text-brand-accent",
        badgeClassName:
          "border-brand-accent/25 bg-brand-accent/5 text-brand-accent dark:border-brand-accent/60 dark:bg-brand-accent/[0.075] dark:text-brand-accent",
      };

    case "DOCUMENT_UPLOADED":
    case "DOCUMENT_UPDATED":
      return {
        label:
          type === "DOCUMENT_UPLOADED"
            ? "Document Uploaded"
            : "Document Updated",
        icon: type === "DOCUMENT_UPLOADED" ? FileUp : FileEdit,
        className:
          "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/20 dark:text-brand-accent",
        badgeClassName:
          "border-brand-accent/25 bg-brand-accent/5 text-brand-accent dark:border-brand-accent/60 dark:bg-brand-accent/[0.075] dark:text-brand-accent",
      };

    case "TRANSPORT_ASSIGNED":
    case "TRANSPORT_REMOVED":
      return {
        label: "Transport",
        icon: ArrowRight,
        className:
          "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/20 dark:text-brand-accent",
        badgeClassName:
          "border-brand-accent/25 bg-brand-accent/5 text-brand-accent dark:border-brand-accent/60 dark:bg-brand-accent/[0.075] dark:text-brand-accent",
      };

    case "LIBRARY_BOOK_ISSUED":
    case "LIBRARY_BOOK_RETURNED":
    case "LIBRARY_BOOK_RENEWED":
      return {
        label: "Library",
        icon: FileEdit,
        className:
          "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/20 dark:text-brand-accent",
        badgeClassName:
          "border-brand-accent/20 bg-brand-accent/10 text-brand-accent dark:border-brand-accent/60 dark:bg-brand-accent/50 dark:text-brand-accent",
      };

    default:
      return {
        label: "Activity",
        icon: Activity,
        className: "bg-muted text-muted-foreground",
        badgeClassName: "border-border bg-muted/60 text-muted-foreground",
      };
  }
}

export function StudentActivityTab({ studentId }: Props) {
  const [activities, setActivities] = useState<StudentActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const [activityFilter, setActivityFilter] = useState("ALL");
  const [retryVersion, setRetryVersion] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const types = useMemo(
    () => [...new Set(activities.map((item) => item.type))],
    [activities],
  );
  const visibleActivities = useMemo(
    () =>
      activityFilter === "ALL"
        ? activities
        : activities.filter((item) => item.type === activityFilter),
    [activities, activityFilter],
  );

  const totalPages = Math.max(1, Math.ceil(visibleActivities.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedActivities = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return visibleActivities.slice(start, start + pageSize);
  }, [visibleActivities, safePage, pageSize]);

  useEffect(() => {
    let cancelled = false;

    async function loadActivities() {
      try {
        setLoading(true);
        const response = await fetch(`/api/v1/students/${studentId}/activity`, {
          cache: "no-store",
        });
        const result = await response.json();
        if (cancelled) return;

        if (!response.ok || !result.success) {
          setActivities([]);
          setError(true);
          return;
        }

        setActivities(usefulActivities(result.data?.items ?? []));
        setNextCursor(result.data?.nextCursor ?? null);
        setPage(1);
        setError(false);
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to load student activity:", err);
          setActivities([]);
          setError(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadActivities();
    return () => {
      cancelled = true;
    };
  }, [studentId, retryVersion]);

  async function loadMore() {
    if (!nextCursor || loadingMore) return;
    try {
      setLoadingMore(true);
      setMoreError(false);
      const response = await fetch(
        `/api/v1/students/${studentId}/activity?cursor=${encodeURIComponent(nextCursor)}`,
        { cache: "no-store" },
      );
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error("Unable to load more activity.");
      }
      setActivities((current) => [
        ...current,
        ...usefulActivities(result.data?.items ?? []),
      ]);
      setNextCursor(result.data?.nextCursor ?? null);
    } catch {
      setMoreError(true);
    } finally {
      setLoadingMore(false);
    }
  }

  if (loading) {
    return (
      <div className="overflow-hidden rounded-2xl border bg-card">
        {[1, 2, 3, 4, 5].map((item) => (
          <div key={item} className="flex gap-4 border-b p-4 last:border-0">
            <div className="size-10 shrink-0 animate-pulse rounded-xl bg-muted" />
            <div className="flex-1 space-y-2.5">
              <div className="h-4 w-48 animate-pulse rounded bg-muted" />
              <div className="h-3 w-72 max-w-full animate-pulse rounded bg-muted" />
              <div className="h-3 w-32 animate-pulse rounded bg-muted" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <Card className="rounded-2xl border-dashed">
        <CardContent className="flex min-h-[260px] flex-col items-center justify-center text-center">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300">
            <AlertCircle className="size-6" />
          </div>
          <h3 className="mt-4 font-semibold">Activity unavailable</h3>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Student activity could not be loaded.
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-3"
            onClick={() => setRetryVersion((value) => value + 1)}
          >
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="premium-card overflow-hidden rounded-2xl border border-border/85">
      <CardHeader className="flex-col gap-3 border-b border-border/75 bg-muted/30 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex size-7 items-center justify-center rounded-lg bg-secondary text-primary">
              <Activity className="size-3.5" />
            </span>
            Activity History
          </CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {visibleActivities.length === 0
              ? "No activity recorded yet."
              : `${visibleActivities.length} audit ${
                  visibleActivities.length === 1 ? "record" : "records"
                }`}
          </p>
        </div>

        <select
          aria-label="Filter activity type"
          value={activityFilter}
          onChange={(event) => {
            setActivityFilter(event.target.value);
            setPage(1);
          }}
          className="h-11 w-full rounded-lg border border-input bg-card px-3 text-xs font-semibold sm:h-9 sm:w-56"
        >
          <option value="ALL">All loaded activity</option>
          {types.map((type) => (
            <option key={type} value={type}>
              {type.replaceAll("_", " ")}
            </option>
          ))}
        </select>
      </CardHeader>

      <CardContent className="p-0">
        {activities.length === 0 && !nextCursor ? (
          <div className="flex min-h-[240px] flex-col items-center justify-center px-6 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-muted">
              <Activity className="size-6 text-muted-foreground" />
            </div>
            <h3 className="mt-4 font-semibold">No activity yet</h3>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Important actions performed on this student will appear here
              automatically.
            </p>
          </div>
        ) : (
          <>
            <div className="divide-y">
              {visibleActivities.length === 0 && (
                <p className="p-5 text-center text-sm text-muted-foreground">
                  No loaded activity matches this type. Load more to expand the
                  history.
                </p>
              )}
              {paginatedActivities.map((activity) => {
                const config = getActivityConfig(activity.type);
                const changedFields = changedFieldLabels(activity.metadata);
                const Icon = config.icon;

                return (
                  <div
                    key={activity.id}
                    className="flex gap-3 px-4 py-3 transition-colors odd:bg-card even:bg-muted/15 hover:bg-secondary/25 sm:px-5"
                  >
                    <div
                      className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${config.className}`}
                    >
                      <Icon className="size-4" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold">
                              {activity.title}
                            </h3>
                            <Badge
                              variant="outline"
                              className={config.badgeClassName}
                            >
                              {config.label}
                            </Badge>
                          </div>

                          {activity.description && (
                            <p className="mt-1 text-xs leading-5 text-muted-foreground sm:text-sm">
                              {activity.description}
                            </p>
                          )}
                          {changedFields.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {changedFields.map((field) => (
                                <span
                                  key={field}
                                  className="rounded-full border border-brand-accent/25 bg-brand-accent/5 px-2.5 py-0.5 text-xs font-medium text-brand-accent dark:border-brand-accent/60 dark:bg-brand-accent/[0.075] dark:text-brand-accent"
                                >
                                  {field}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="shrink-0 tabular-nums lg:text-right">
                          <p className="text-xs font-semibold text-foreground">
                            {formatDate(activity.createdAt)}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {formatTime(activity.createdAt)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <UserRound className="size-3.5" />
                        <span>Performed by</span>
                        <span className="font-semibold text-foreground">
                          {[
                            activity.performedBy?.firstName,
                            activity.performedBy?.lastName,
                          ]
                            .filter(Boolean)
                            .join(" ") || "System"}
                        </span>
                        <ArrowRight className="size-3" />
                        <span>{config.label}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {visibleActivities.length > 0 && (
              <div className="border-t px-4 py-3">
                <PaginationBar
                  page={safePage}
                  pageSize={pageSize}
                  totalItems={visibleActivities.length}
                  itemLabel="records"
                  pageSizeOptions={[10, 25, 50]}
                  onPageChange={setPage}
                  onPageSizeChange={(nextSize) => {
                    setPageSize(nextSize);
                    setPage(1);
                  }}
                />
              </div>
            )}

            {moreError && (
              <p
                role="alert"
                className="border-t px-4 py-2.5 text-center text-xs text-destructive"
              >
                Could not load the next page. Retry below.
              </p>
            )}
            {nextCursor && (
              <div className="flex justify-center border-t p-3">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-11 sm:h-8"
                  disabled={loadingMore}
                  onClick={() => void loadMore()}
                >
                  {loadingMore ? "Loading…" : "Load older activity"}
                </Button>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

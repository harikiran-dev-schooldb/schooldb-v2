"use client";

import { CalendarDays, GraduationCap } from "lucide-react";

import { ClearFiltersButton, CrudToolbar } from "@/components/common/crud";
import { PaginationBar } from "@/components/common/PaginationBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AcademicBranchSelect } from "@/components/common/select/AcademicBranchSelect";
import { SyllabusSelect } from "@/components/common/select/SyllabusSelect";

import { useHomeworkTable } from "../hooks/useHomeworkTable";
import type { HomeworkListItem } from "../types";
import { HomeworkActions } from "./HomeworkActions";
import { HomeworkStatusControl } from "./HomeworkStatusControl";

type Props = {
  className?: string;
};

function formatDate(value: string | null | undefined) {
  if (!value) return "No due date";

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function dueLabel(item: HomeworkListItem) {
  if (!item.active) return { label: "Archived", variant: "outline" as const, rail: "border-l-slate-400" };
  if (!item.dueDate) return { label: "Open", variant: "info" as const, rail: "border-l-primary/60" };

  const due = new Date(item.dueDate);
  const today = new Date();
  due.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);

  if (due < today) return { label: "Overdue", variant: "destructive" as const, rail: "border-l-red-600" };
  if (due.getTime() === today.getTime()) {
    return { label: "Due today", variant: "warning" as const, rail: "border-l-amber-500" };
  }
  return { label: "Upcoming", variant: "success" as const, rail: "border-l-primary" };
}

export function HomeworkTable({ className }: Props) {
  const {
    data,
    loading,
    error,
    search,
    setSearch,
    syllabusId,
    setSyllabusId,
    branchId,
    setBranchId,
    total,
    page,
    setPage,
    pageSize,
    setPageSize,
    reload,
  } = useHomeworkTable();

  return (
    <section className={className}>
      <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-bold">
            Recent homework{" "}
            <span className="text-sm font-normal text-muted-foreground">
              ({total} total)
            </span>
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Review, edit, publish, or archive class assignments. Use search or filters to narrow the list.
          </p>
        </div>

        <div className="w-full lg:max-w-3xl">
          <CrudToolbar
            search={search}
            onSearch={setSearch}
            placeholder="Search homework..."
          >
            <SyllabusSelect
              allowAll
              value={syllabusId}
              onChange={setSyllabusId}
              triggerClassName="h-11 w-full bg-background sm:h-10 sm:w-40"
            />
            <AcademicBranchSelect
              allowAll
              syllabusId={syllabusId}
              value={branchId}
              onChange={setBranchId}
              triggerClassName="h-11 w-full bg-background sm:h-10 sm:w-44"
            />
            {search || syllabusId || branchId ? (
              <ClearFiltersButton
                onClick={() => {
                  setSearch("");
                  setSyllabusId("");
                  setBranchId("");
                }}
              />
            ) : null}
          </CrudToolbar>
        </div>
      </div>

      <div className="space-y-3">
        {loading ? (
          Array.from({ length: 3 }, (_, index) => (
            <div
              key={index}
              className="h-32 animate-pulse rounded-2xl border bg-card"
            />
          ))
        ) : error ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-5">
            <p className="text-sm text-muted-foreground">{error}</p>
            <Button type="button" variant="outline" onClick={reload}>Try again</Button>
          </div>
        ) : data.length === 0 ? (
          <div className="rounded-2xl border bg-card p-8 text-center text-muted-foreground">
            {search || syllabusId || branchId
              ? "No homework matches these filters."
              : "No homework yet. Create your first assignment above."}
          </div>
        ) : (
          data.map((item) => {
            const due = dueLabel(item);

            return (
              <article
                key={item.id}
                className={`premium-card space-y-2.5 border-l-[4px] p-3.5 transition-all hover:border-primary/40 ${due.rail}`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">
                        <GraduationCap className="mr-1 size-3" />
                        {item.class.name}
                      </Badge>
                      <Badge variant="outline">
                        {item.section?.name ?? "All sections"}
                      </Badge>
                      <Badge variant={due.variant}>{due.label}</Badge>
                    </div>

                    <div>
                      <h3 className="break-words text-base font-bold">
                        {item.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 whitespace-pre-wrap break-words text-sm leading-5 text-foreground/85" title={item.description || undefined}>
                        {item.description || "No additional instructions."}
                      </p>
                    </div>
                  </div>

                  <HomeworkActions homeworkId={item.id} />
                </div>

                <div className="flex flex-col gap-2 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <CalendarDays className="size-3.5" />
                    <span>Assigned {formatDate(item.assignedDate)}</span>
                    <span aria-hidden="true">·</span>
                    <span>Due {formatDate(item.dueDate)}</span>
                  </p>

                  <HomeworkStatusControl
                    homeworkId={item.id}
                    title={item.title}
                    active={item.active}
                  />
                </div>
              </article>
            );
          })
        )}
      </div>
      {!loading && !error && total > 0 && (
        <PaginationBar
          className="mt-5"
          page={page}
          pageSize={pageSize}
          totalItems={total}
          itemLabel="assignments"
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          pageSizeOptions={[10, 20, 50]}
        />
      )}
    </section>
  );
}

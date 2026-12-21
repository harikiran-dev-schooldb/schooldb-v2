"use client";

import { Search, UserCheck, UsersRound } from "lucide-react";
import { useSchool } from "@/contexts/school-context";
import { Button } from "@/components/ui/button";
import { DataGrid } from "@/components/datagrid/DataGrid";
import { teacherColumns } from "../columns";
import { useTeacherTable } from "../hooks/useTeacherTable";
import { TeacherToolbar } from "./TeacherToolbar";

export function TeacherTable() {
  const { school, membership } = useSchool();
  const viewKey = `schooldb:teachers-display:v1:${encodeURIComponent(school.slug)}:${encodeURIComponent(membership.id)}`;
  const {
    teachers,
    loading,
    error,
    reload,
    page,
    setPage,
    total,
    pageSize,
    search,
    setSearch,
  } = useTeacherTable();

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const activeOnPage = teachers.filter((teacher) => teacher.active).length;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-start justify-between gap-3 rounded-2xl border bg-card p-4 shadow-xs ring-1 ring-indigo-500/15">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Matching Teachers
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums">{total}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Faculty directory total
            </p>
          </div>
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
            <UsersRound className="size-5" />
          </div>
        </div>

        <div className="flex items-start justify-between gap-3 rounded-2xl border bg-card p-4 shadow-xs ring-1 ring-emerald-500/15">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Active on Page
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {activeOnPage}
              <span className="text-sm font-medium text-muted-foreground">
                {" "}
                / {teachers.length}
              </span>
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Current page faculty
            </p>
          </div>
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300">
            <UserCheck className="size-5" />
          </div>
        </div>

        <div className="flex items-start justify-between gap-3 rounded-2xl border bg-card p-4 shadow-xs ring-1 ring-violet-500/15">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Directory Filter
            </p>
            <p className="mt-1.5 truncate text-lg font-bold text-foreground">
              {search.trim() ? `"${search.trim()}"` : "All teachers"}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Page {page} of {totalPages}
            </p>
          </div>
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/12 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300">
            <Search className="size-5" />
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm"
        >
          <span>{error}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void reload()}
            disabled={loading}
          >
            Retry
          </Button>
        </div>
      )}

      <DataGrid
        key={viewKey}
        columnControls
        viewStorageKey={viewKey}
        columns={teacherColumns}
        data={teachers}
        loading={loading}
        page={page}
        totalPages={totalPages}
        pageSize={pageSize}
        totalItems={total}
        onPageChange={setPage}
        toolbar={<TeacherToolbar search={search} onSearch={setSearch} />}
      />
    </div>
  );
}

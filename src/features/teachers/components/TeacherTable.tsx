"use client";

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

  return (
    <div className="space-y-3">{error && <div role="alert" className="flex items-center justify-between gap-2 rounded-lg border border-destructive/30 p-3 text-sm"><span>{error}</span><Button type="button" variant="outline" size="sm" onClick={() => void reload()} disabled={loading}>Retry</Button></div>}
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
      toolbar={
        <TeacherToolbar search={search} onSearch={setSearch} />
      }
    />
    </div>
  );
}

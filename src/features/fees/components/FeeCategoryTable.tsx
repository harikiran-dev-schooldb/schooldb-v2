"use client";

import { useSchool } from "@/contexts/school-context";
import { DataGrid } from "@/components/datagrid/DataGrid";

import { feeCategoryColumns } from "../columns";

import { DataGridSearch } from "@/components/datagrid/DataGridSearch";
import { useFeeCategoryTable } from "./hooks/useFeeCategoryTable";

export function FeeCategoryTable() {
  const { school, membership } = useSchool();
  const viewKey = `schooldb:fee-categories-display:v1:${encodeURIComponent(school.slug)}:${encodeURIComponent(membership.id)}`;
  const { feeCategories, loading, search, setSearch } = useFeeCategoryTable();

  return (
    <DataGrid
      key={viewKey}
      columnControls
      viewStorageKey={viewKey}
      columns={feeCategoryColumns}
      data={feeCategories}
      loading={loading}
      toolbar={
        <div className="flex items-center justify-between border-b p-4">
          <DataGridSearch
            value={search}
            placeholder="Search fee categories..."
            onSearch={setSearch}
          />
        </div>
      }
    />
  );
}

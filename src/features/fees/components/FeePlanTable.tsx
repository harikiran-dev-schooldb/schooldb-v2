"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useSchool } from "@/contexts/school-context";
import { DataGrid } from "@/components/datagrid/DataGrid";

import { feePlanColumns } from "../fee-plan-columns";

import { useFeePlanTable } from "./hooks/useFeePlanTable";
import { FeePlanToolbar } from "./FeePlanToolbar";

export function FeePlanTable() {
  const { school, membership } = useSchool();
  const [notice, setNotice] = useState("");
  const viewKey = `schooldb:fee-plans-display:v1:${encodeURIComponent(school.slug)}:${encodeURIComponent(membership.id)}`;
  const {
    feePlans,
    loading,
    search,
    setSearch,
    academicYearId,
    setAcademicYearId,
    academicYearOptions,
    classId,
    setClassId,
    classOptions,
    frequency,
    setFrequency,
    status,
    setStatus,
    clearFilters,
    hasActiveFilters,
  } = useFeePlanTable();

  const filterKey = viewKey.replace("-display:", "-filters:");
  const allowedFrequencies = ["", "MONTHLY", "QUARTERLY", "HALF_YEARLY", "TERMLY", "ANNUAL", "CUSTOM"];
  function saveFilters() {
    try { window.localStorage.setItem(filterKey, JSON.stringify({ frequency, status })); setNotice("Frequency and status saved on this device."); }
    catch { setNotice("Browser storage unavailable."); }
  }
  function restoreFilters() {
    try {
      const raw = window.localStorage.getItem(filterKey);
      if (!raw) { setNotice("No saved filters."); return; }
      const saved = JSON.parse(raw);
      if (!saved || !allowedFrequencies.includes(saved.frequency) || !["", "ACTIVE", "INACTIVE"].includes(saved.status)) { setNotice("Saved filters are invalid."); return; }
      setFrequency(saved.frequency); setStatus(saved.status);
      setNotice("Saved filters restored. Search, year and class unchanged.");
    } catch { setNotice("Unable to restore filters."); }
  }
  return (
    <div className="space-y-2">
    <div className="flex flex-wrap items-center gap-2"><Button type="button" variant="outline" size="sm" onClick={saveFilters}>Save filters</Button><Button type="button" variant="outline" size="sm" onClick={restoreFilters}>Restore filters</Button><Button type="button" variant="ghost" size="sm" onClick={() => { try { window.localStorage.removeItem(filterKey); setNotice("Saved filters cleared."); } catch { setNotice("Browser storage unavailable."); } }}>Forget saved filters</Button>{notice && <span role="status" className="text-xs text-muted-foreground">{notice}</span>}</div>
    <DataGrid
      key={viewKey}
      columnControls
      viewStorageKey={viewKey}
      columns={feePlanColumns}
      data={feePlans}
      loading={loading}
      toolbar={
        <FeePlanToolbar
          search={search}
          onSearch={setSearch}
          academicYearId={academicYearId}
          onAcademicYearChange={setAcademicYearId}
          academicYearOptions={academicYearOptions}
          classId={classId}
          onClassChange={setClassId}
          classOptions={classOptions}
          frequency={frequency}
          onFrequencyChange={setFrequency}
          status={status}
          onStatusChange={setStatus}
          onClearFilters={clearFilters}
          hasActiveFilters={hasActiveFilters}
        />
      }
    />
    </div>
  );
}

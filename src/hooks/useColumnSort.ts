"use client";
import { useMemo, useState } from "react";
import { nextColumnSort, sortColumnRows, type ColumnSort, type SortColumns } from "@/lib/column-sort";

export function useColumnSort<T>(rows: T[], columns: SortColumns<T>, resetPage: () => void, externalSort?: ColumnSort, onSortChange?: (sort: ColumnSort) => void) {
  const [localSort, setSort] = useState<ColumnSort>(null);
  const sort = onSortChange ? externalSort ?? null : localSort;
  const sortedRows = useMemo(() => onSortChange ? rows : sortColumnRows(rows, sort, columns), [rows, sort, columns, onSortChange]);
  function toggle(column: string) {
    const next = nextColumnSort(sort, column);
    if (onSortChange) onSortChange(next); else { setSort(next); resetPage(); }
  }
  return { sort, sortedRows, toggle };
}

"use client";
import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { ColumnSort } from "@/lib/column-sort";

export function SortableTableHead({ column, sort, onSort, children, className }: { column: string; sort: ColumnSort; onSort: (column: string) => void; children: ReactNode; className?: string }) {
  const active = sort?.column === column;
  return <th scope="col" className={className} aria-sort={active ? sort.direction === "asc" ? "ascending" : "descending" : "none"}>
    <button type="button" onClick={() => onSort(column)} className="inline-flex min-h-9 items-center justify-[inherit] gap-2 rounded-md text-inherit uppercase tracking-[inherit] hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" title={active && sort.direction === "desc" ? "Restore default order" : active ? "Sort descending" : "Sort ascending"}>
      {children}{active ? sort.direction === "asc" ? <ArrowUp className="size-3.5 shrink-0 text-primary" aria-hidden="true" /> : <ArrowDown className="size-3.5 shrink-0 text-primary" aria-hidden="true" /> : <ArrowUpDown className="size-3.5 shrink-0 text-muted-foreground/60" aria-hidden="true" />}
    </button>
  </th>;
}

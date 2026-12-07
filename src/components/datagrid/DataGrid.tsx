"use client";

import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from "@tanstack/react-table";
import { useState } from "react";
import { Button } from "@/components/ui/button";

import { DataGridEmpty } from "./DataGridEmpty";
import { DataGridPagination } from "./DataGridPagination";
import type { DataGridProps } from "./types";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function DataGrid<TData>({
  columns,
  data,
  loading = false,
  page = 1,
  pageSize,
  totalItems,
  totalPages = 1,
  onPageChange,
  toolbar,
  emptyTitle,
  emptyDescription,
  emptyAction,
}: DataGridProps<TData>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [compact, setCompact] = useState(true);

  // TanStack Table exposes functions that React Compiler cannot safely memoize.
  // Keep the standard TanStack API and suppress only this known compatibility warning.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
    },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const rows = table.getRowModel().rows;

  return (
    <div className="premium-card min-w-0 overflow-hidden rounded-2xl">
      {/* Toolbar */}
      {toolbar && (
        <div className="border-b border-border/60 bg-card/50">{toolbar}</div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 px-3 py-1.5 print:hidden">
        <span className="text-xs text-muted-foreground" aria-live="polite">{loading ? "Loading records…" : `${rows.length} records on this page`}</span>
        <div role="group" aria-label="Table density" className="flex gap-1">
          <Button type="button" size="sm" variant={compact ? "secondary" : "ghost"} aria-pressed={compact} onClick={() => setCompact(true)}>Compact</Button>
          <Button type="button" size="sm" variant={!compact ? "secondary" : "ghost"} aria-pressed={!compact} onClick={() => setCompact(false)}>Comfortable</Button>
        </div>
      </div>
      {!loading && rows.length > 0 ? (
        <div className="flex items-center justify-between border-b border-border/50 bg-muted/20 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground sm:hidden">
          <span>{rows.length} records</span>
          <span>Swipe to view more →</span>
        </div>
      ) : null}

      {/* Table */}
      <div className="w-full min-w-0" aria-busy={loading}>
        <Table className="min-w-max" containerClassName="max-h-[65dvh] overflow-auto [scrollbar-width:thin] print:max-h-none print:overflow-visible">
          <TableHeader className="sticky top-0 z-10 bg-card shadow-sm print:static">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow
                key={headerGroup.id}
                className="border-border/60 bg-muted/35 hover:bg-muted/35"
              >
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    className="h-11 whitespace-nowrap px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground sm:h-12 sm:px-4 md:px-6"
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>

          <TableBody>
            {loading ? (
              Array.from({ length: 6 }).map((_, rowIndex) => (
                <TableRow
                  key={`loading-row-${rowIndex}`}
                  className="border-border/40"
                >
                  {columns.map((_, columnIndex) => (
                    <TableCell
                      key={`loading-cell-${rowIndex}-${columnIndex}`}
                      className="px-3 py-3 sm:px-4 sm:py-4 md:px-6"
                    >
                      <div className="h-4 w-full max-w-[180px] motion-safe:animate-pulse rounded-md bg-muted" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : rows.length > 0 ? (
              rows.map((row) => (
                <TableRow
                  key={row.id}
                  className="group border-border/40 transition-colors duration-150 hover:bg-primary/[0.025] data-[state=selected]:bg-primary/[0.05]"
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={`whitespace-nowrap px-3 py-3 text-sm text-foreground sm:px-4 md:px-5 ${compact ? "sm:py-2" : "sm:py-4"}`}
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={columns.length} className="p-0">
                  <DataGridEmpty
                    title={emptyTitle}
                    description={emptyDescription}
                    action={emptyAction}
                  />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {!loading && ((totalItems !== undefined && totalItems > 0) || totalPages > 1) && (
        <div className="border-t border-border/60 bg-muted/[0.18] px-3 py-3.5 sm:px-4 md:px-6">
          <DataGridPagination
            page={page}
            pageSize={pageSize}
            totalItems={totalItems}
            totalPages={totalPages}
            onPageChange={onPageChange ?? (() => undefined)}
          />
        </div>
      )}
    </div>
  );
}

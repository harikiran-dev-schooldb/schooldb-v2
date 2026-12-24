"use client";

import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  type SortingState,
  type VisibilityState,
  useReactTable,
} from "@tanstack/react-table";
import { useState } from "react";
import { Columns3 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { DataGridEmpty } from "./DataGridEmpty";
import { DataGridPagination } from "./DataGridPagination";
import type { DataGridProps } from "./types";

export function DataGrid<TData>({
  columns,
  data,
  loading = false,
  columnControls = false,
  initialHiddenColumns,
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
  const defaultVisibility: VisibilityState = initialHiddenColumns?.length
    ? Object.fromEntries(initialHiddenColumns.map((id) => [id, false]))
    : {};

  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] =
    useState<VisibilityState>(defaultVisibility);

  // TanStack Table exposes functions that React Compiler cannot safely memoize.
  // Keep the standard TanStack API and suppress only this known compatibility warning.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      columnVisibility,
    },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const rows = table.getRowModel().rows;
  const visibleColumns = table.getVisibleLeafColumns();
  const configurableColumns = columnControls
    ? table
        .getAllLeafColumns()
        .filter(
          (column) =>
            column.columnDef.enableHiding === true &&
            column.getCanHide() &&
            typeof column.columnDef.header === "string" &&
            column.columnDef.header.trim(),
        )
    : [];

  return (
    <div className="premium-card min-w-0 overflow-hidden rounded-2xl">
      {/* Toolbar */}
      {toolbar && (
        <div className="border-b border-border/60 bg-card/50">{toolbar}</div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/55 px-3 py-2 sm:px-4 print:hidden">
        <span className="text-xs font-semibold text-foreground/75" aria-live="polite">
          {loading ? "Loading records…" : `${rows.length} records on this page`}
        </span>
        {configurableColumns.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-11 rounded-lg px-3 text-xs font-semibold sm:h-8 sm:px-2.5"
              >
                <Columns3 className="size-3.5 text-primary" />
                Columns
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              {configurableColumns.map((column) => (
                <DropdownMenuCheckboxItem
                  key={column.id}
                  checked={column.getIsVisible()}
                  disabled={column.getIsVisible() && visibleColumns.length <= 1}
                  onCheckedChange={(checked) => column.toggleVisibility(checked === true)}
                >
                  {typeof column.columnDef.header === "string"
                    ? column.columnDef.header
                    : column.id}
                </DropdownMenuCheckboxItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setColumnVisibility(defaultVisibility)}>
                Reset columns
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Table */}
      <div className="w-full min-w-0" aria-busy={loading}>
        <Table
          className="min-w-max"
          containerClassName="max-h-[65dvh] overflow-auto [scrollbar-width:thin] print:max-h-none print:overflow-visible"
        >
          <TableHeader className="sticky top-0 z-10 bg-[var(--workspace-table-heading)] backdrop-blur-sm print:static">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow
                key={headerGroup.id}
                className="border-b-0 hover:bg-transparent"
              >
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    colSpan={header.colSpan}
                    aria-sort={
                      header.column.getIsSorted() === "asc"
                        ? "ascending"
                        : header.column.getIsSorted() === "desc"
                          ? "descending"
                          : undefined
                    }
                    className="h-9 whitespace-nowrap px-3 text-[11px] font-bold uppercase tracking-[0.06em] sm:px-4"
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
                  {visibleColumns.map((_, columnIndex) => (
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
                  className="group border-border/40 transition-colors duration-150 hover:bg-indigo-50/40 data-[state=selected]:bg-primary/[0.05] dark:hover:bg-indigo-500/10"
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className="whitespace-nowrap px-3 py-3 text-sm text-foreground sm:px-4 sm:py-2 md:px-5"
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
                <TableCell colSpan={Math.max(1, visibleColumns.length)} className="p-0">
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
      {onPageChange && (
        <div className="border-t border-border/60 bg-card/80 px-4 py-4 sm:px-5 print:hidden">
          <DataGridPagination
            page={page}
            pageSize={pageSize}
            totalItems={totalItems}
            totalPages={totalPages}
            onPageChange={onPageChange}
          />
        </div>
      )}
    </div>
  );
}

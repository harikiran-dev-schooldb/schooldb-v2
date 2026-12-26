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
import { ArrowDown, ArrowUp, ArrowUpDown, Columns3 } from "lucide-react";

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
  autoHideEmptyColumns,
  page = 1,
  pageSize,
  totalItems,
  totalPages = 1,
  onPageChange,
  sorting: externalSorting,
  onSortingChange,
  toolbar,
  emptyTitle,
  emptyDescription,
  emptyAction,
}: DataGridProps<TData>) {
  const defaultVisibility: VisibilityState = initialHiddenColumns?.length
    ? Object.fromEntries(initialHiddenColumns.map((id) => [id, false]))
    : {};

  const [localSorting, setSorting] = useState<SortingState>([]);
  const sorting = externalSorting ?? localSorting;
  const [columnVisibility, setColumnVisibility] =
    useState<VisibilityState>(defaultVisibility);
  const [userCustomizedColumns, setUserCustomizedColumns] = useState(false);

  const effectiveVisibility: VisibilityState =
    !userCustomizedColumns && autoHideEmptyColumns?.length && data.length > 0
      ? {
          ...columnVisibility,
          ...Object.fromEntries(
            autoHideEmptyColumns
              .filter((columnId) =>
                data.every((row) => {
                  const value = (row as unknown as Record<string, unknown>)[columnId];
                  return value === null || value === undefined || value === "";
                }),
              )
              .map((columnId) => [columnId, false]),
          ),
        }
      : columnVisibility;

  // TanStack Table exposes functions that React Compiler cannot safely memoize.
  // Keep the standard TanStack API and suppress only this known compatibility warning.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      columnVisibility: effectiveVisibility,
    },
    onSortingChange: onSortingChange ?? setSorting,
    manualSorting: Boolean(onSortingChange),
    enableMultiSort: false,
    sortDescFirst: false,
    onColumnVisibilityChange: (updater) => {
      setUserCustomizedColumns(true);
      setColumnVisibility((prev) =>
        typeof updater === "function" ? updater(effectiveVisibility ?? prev) : updater,
      );
    },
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
          {sorting.length > 0 && totalPages > 1 && !onSortingChange && <span className="ml-2 font-normal text-muted-foreground">· Sorted within this page</span>}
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
              <DropdownMenuItem
                onSelect={() => {
                  setUserCustomizedColumns(false);
                  setColumnVisibility(defaultVisibility);
                }}
              >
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
                    {!header.isPlaceholder && header.column.getCanSort() && typeof header.column.columnDef.header === "string" ? (
                      <button
                        type="button"
                        disabled={loading}
                        onClick={header.column.getToggleSortingHandler()}
                        className="group inline-flex min-h-9 w-full items-center gap-2 rounded-md text-left font-inherit uppercase tracking-inherit transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-50"
                        aria-label={`${header.column.columnDef.header}: ${header.column.getNextSortingOrder() === "asc" ? "sort ascending" : header.column.getNextSortingOrder() === "desc" ? "sort descending" : "restore default order"}`}
                        title={onSortingChange || totalPages <= 1 ? "Click to sort; click again to reverse or restore default order" : "Sort rows on this page"}
                      >
                        {header.column.columnDef.header}
                        {header.column.getIsSorted() === "asc" ? <ArrowUp className="size-3.5 shrink-0 text-primary" aria-hidden="true" /> : header.column.getIsSorted() === "desc" ? <ArrowDown className="size-3.5 shrink-0 text-primary" aria-hidden="true" /> : <ArrowUpDown className="size-3.5 shrink-0 text-muted-foreground/50 group-hover:text-primary" aria-hidden="true" />}
                      </button>
                    ) : header.isPlaceholder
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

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
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuCheckboxItem, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Columns3 } from "lucide-react";
import { parseDisplayView } from "@/lib/premium-interactions";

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
  columnControls = false,
  viewStorageKey,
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
  const [pinFirst,setPinFirst]=useState(false);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [viewMessage, setViewMessage] = useState("");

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
  const configurableColumns = columnControls ? table.getAllLeafColumns().filter(column => column.columnDef.enableHiding === true && column.getCanHide() && typeof column.columnDef.header === "string" && column.columnDef.header.trim()) : [];

  const flatHeaders=table.getHeaderGroups().length===1;
  const pinnedId=pinFirst&&flatHeaders?visibleColumns[0]?.id:undefined;
  const pinClass="sticky left-0 bg-card shadow-[1px_0_0_var(--border)] print:static";
  function saveView(slot=1) {
    if (!viewStorageKey) return;
    try {
      window.localStorage.setItem(slot===1?viewStorageKey:viewStorageKey+":slot-"+slot, JSON.stringify({ compact, pinFirst, hidden: configurableColumns.filter(column => !column.getIsVisible()).map(column => column.id) }));
      setViewMessage("Display view "+slot+" saved on this device.");
    } catch { setViewMessage("Browser storage unavailable."); }
  }

  function restoreView(slot=1) {
    if (!viewStorageKey) return;
    try {
      const saved=parseDisplayView(window.localStorage.getItem(slot===1?viewStorageKey:viewStorageKey+":slot-"+slot),configurableColumns.map(c=>c.id),table.getAllLeafColumns().map(c=>c.id));
      if(!saved){setViewMessage("No valid saved display view "+slot+".");return;}
      setCompact(saved.compact);
      setPinFirst(saved.pinFirst);
      setColumnVisibility(Object.fromEntries(saved.hidden.map(id=>[id,false])));
      setViewMessage("Display view "+slot+" restored.");
    } catch { setViewMessage("Unable to restore display view."); }
  }

  return (
    <div className="premium-card min-w-0 overflow-hidden rounded-2xl">
      {/* Toolbar */}
      {toolbar && (
        <div className="border-b border-border/60 bg-card/50">{toolbar}</div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 px-3 py-1.5 print:hidden">
        <span className="text-xs text-muted-foreground" aria-live="polite">{loading ? "Loading records…" : `${rows.length} records on this page`}</span>
        <div role="group" aria-label="Table display" className="flex flex-wrap gap-1">
          <Button type="button" size="sm" variant={compact ? "secondary" : "ghost"} aria-pressed={compact} onClick={() => setCompact(true)}>Compact</Button>
          <Button type="button" size="sm" variant={!compact ? "secondary" : "ghost"} aria-pressed={!compact} onClick={() => setCompact(false)}>Comfortable</Button>
          {viewStorageKey && <DropdownMenu><DropdownMenuTrigger asChild><Button type="button" variant="outline" size="sm">Saved view</Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={()=>saveView(1)}>Save view 1</DropdownMenuItem><DropdownMenuItem onSelect={()=>restoreView(1)}>Restore view 1</DropdownMenuItem>{[2,3].map(slot=><DropdownMenuItem key={"save"+slot} onSelect={()=>saveView(slot)}>Save view {slot}</DropdownMenuItem>)}{[2,3].map(slot=><DropdownMenuItem key={"restore"+slot} onSelect={()=>restoreView(slot)}>Restore view {slot}</DropdownMenuItem>)}<DropdownMenuItem onSelect={() => { setCompact(true); setPinFirst(false); setColumnVisibility({}); try { for(const slot of [1,2,3])window.localStorage.removeItem(slot===1?viewStorageKey:viewStorageKey+":slot-"+slot); setViewMessage("Saved view cleared."); } catch { setViewMessage("Display reset; browser storage unavailable."); } }}>Reset display</DropdownMenuItem></DropdownMenuContent></DropdownMenu>}
          {columnControls&&flatHeaders&&<Button type="button" size="sm" variant={pinFirst?"secondary":"outline"} aria-pressed={pinFirst} onClick={()=>setPinFirst(v=>!v)}>Pin first column</Button>}
          {configurableColumns.length > 0 && <DropdownMenu>
            <DropdownMenuTrigger asChild><Button type="button" variant="outline" size="sm"><Columns3 className="size-4" /> Columns</Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {configurableColumns.map(column => <DropdownMenuCheckboxItem key={column.id} checked={column.getIsVisible()} disabled={column.getIsVisible() && visibleColumns.length <= 1} onCheckedChange={checked => column.toggleVisibility(checked === true)}>{typeof column.columnDef.header === "string" ? column.columnDef.header : column.id}</DropdownMenuCheckboxItem>)}
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => table.resetColumnVisibility()}>Reset columns</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>}
        </div>
      </div>
      {viewMessage && <p role="status" className="border-b px-3 py-1.5 text-xs text-muted-foreground print:hidden">{viewMessage}</p>}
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
                    colSpan={header.colSpan}
                    aria-sort={header.column.getIsSorted() === "asc" ? "ascending" : header.column.getIsSorted() === "desc" ? "descending" : undefined}
                    className={`h-11 whitespace-nowrap px-3 text-xs font-semibold text-muted-foreground sm:h-10 sm:px-4 md:px-5 ${header.column.id===pinnedId?pinClass+" z-20":""}`}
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
                  className="group border-border/40 transition-colors duration-150 hover:bg-primary/[0.025] data-[state=selected]:bg-primary/[0.05]"
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={`whitespace-nowrap px-3 py-3 text-sm text-foreground sm:px-4 md:px-5 ${compact ? "sm:py-2" : "sm:py-3"} ${cell.column.id===pinnedId?pinClass+" z-[1]":""}`}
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

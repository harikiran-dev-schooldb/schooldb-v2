"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";

type Props = {
  page: number;
  pageSize?: number;
  totalItems?: number;
  totalPages: number;
  onPageChange: (page: number) => void;
};

export function DataGridPagination({
  page,
  pageSize,
  totalItems,
  totalPages,
  onPageChange,
}: Props) {
  const first = pageSize ? (totalItems === 0 ? 0 : (page - 1) * pageSize + 1) : null;
  const last = pageSize && totalItems !== undefined
    ? Math.min(page * pageSize, totalItems)
    : null;

  return (
    <nav aria-label="Table pagination" className="flex min-w-0 flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <p className="text-xs leading-5 font-medium text-muted-foreground" aria-live="polite">
        {first !== null && last !== null && totalItems !== undefined ? (
          <>
            Showing <span className="font-semibold text-foreground">{first}–{last}</span> of{" "}
            <span className="font-semibold text-foreground">{totalItems}</span>
          </>
        ) : (
          <>
            Page <span className="font-semibold text-foreground">{page}</span> of{" "}
            <span className="font-semibold text-foreground">{totalPages}</span>
          </>
        )}
      </p>

      {totalPages > 1 && (
        <div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:flex sm:w-auto sm:shrink-0 sm:gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            aria-label="Previous page"
            onClick={() => onPageChange(page - 1)}
            className="h-11 w-full rounded-xl px-3 sm:h-10 sm:w-auto sm:px-4"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            <span className="sm:hidden">Prev</span>
            <span className="hidden sm:inline">Previous</span>
          </Button>

          <span aria-current="page" className="flex h-11 min-w-20 items-center justify-center whitespace-nowrap rounded-xl border border-primary/15 bg-primary/5 px-3 text-xs font-semibold tabular-nums text-primary sm:h-10 sm:min-w-24">{page} <span className="mx-1.5 font-normal text-muted-foreground">of</span> {totalPages}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            aria-label="Next page"
            onClick={() => onPageChange(page + 1)}
            className="h-11 w-full rounded-xl px-3 sm:h-10 sm:w-auto sm:px-4"
          >
            Next
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      )}
    </nav>
  );
}

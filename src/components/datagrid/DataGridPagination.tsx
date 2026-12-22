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
    <nav aria-label="Table pagination" className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs font-medium text-muted-foreground">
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
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:flex sm:items-center">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="h-11 w-full rounded-xl px-3 sm:h-9 sm:w-auto"
          >
            <ChevronLeft className="mr-1 size-4" aria-hidden="true" />
            Previous
          </Button>

          <span aria-current="page" className="rounded-lg bg-primary/10 px-3 py-2 text-xs font-bold tabular-nums text-primary ring-1 ring-inset ring-primary/15">{page} / {totalPages}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="h-11 w-full rounded-xl px-3 sm:h-9 sm:w-auto"
          >
            Next
            <ChevronRight className="ml-1 size-4" aria-hidden="true" />
          </Button>
        </div>
      )}
    </nav>
  );
}

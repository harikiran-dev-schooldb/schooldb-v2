import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function buildPageNumbers(page: number, totalPages: number): Array<number | "ellipsis"> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  const pages: Array<number | "ellipsis"> = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(totalPages - 1, page + 1);
  if (start > 2) pages.push("ellipsis");
  for (let current = start; current <= end; current += 1) {
    pages.push(current);
  }
  if (end < totalPages - 1) pages.push("ellipsis");
  pages.push(totalPages);
  return pages;
}

export interface PaginationBarProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  pageSizeOptions?: number[];
  buildHref?: (page: number) => string;
  itemLabel?: string;
  className?: string;
}

export function PaginationBar({
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50],
  buildHref,
  itemLabel = "records",
  className,
}: PaginationBarProps) {
  const safePageSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);

  if (totalItems <= 0) return null;
  if (totalPages <= 1 && !onPageSizeChange) return null;

  const start = (safePage - 1) * safePageSize + 1;
  const end = Math.min(totalItems, safePage * safePageSize);
  const pageNumbers = buildPageNumbers(safePage, totalPages);

  const prevDisabled = safePage <= 1;
  const nextDisabled = safePage >= totalPages;

  return (
    <nav
      aria-label="Pagination"
      className={cn(
        "flex flex-col gap-2.5 rounded-2xl border border-border bg-card px-3.5 py-2.5 shadow-sm sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span>
          Showing{" "}
          <span className="font-bold tabular-nums text-foreground">
            {start}–{end}
          </span>{" "}
          of{" "}
          <span className="font-bold tabular-nums text-foreground">
            {totalItems}
          </span>{" "}
          {itemLabel}
        </span>

        {onPageSizeChange ? (
          <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-muted/50 p-0.5">
            {pageSizeOptions.map((size) => (
              <button
                key={size}
                type="button"
                aria-pressed={safePageSize === size}
                onClick={() => onPageSizeChange(size)}
                className={cn(
                  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg px-2.5 py-1 text-[11px] font-bold tabular-nums transition-colors sm:min-h-7 sm:min-w-8",
                  safePageSize === size
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {size}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {totalPages > 1 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {buildHref ? (
            prevDisabled ? (
              <Button variant="outline" size="sm" disabled className="h-11 rounded-xl px-3 text-xs sm:h-8 sm:px-2.5">
                <ChevronLeft className="size-3.5" />
                Prev
              </Button>
            ) : (
              <Button asChild variant="outline" size="sm" className="h-11 rounded-xl px-3 text-xs sm:h-8 sm:px-2.5">
                <Link href={buildHref(safePage - 1)}>
                  <ChevronLeft className="size-3.5" />
                  Prev
                </Link>
              </Button>
            )
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={prevDisabled}
              onClick={() => onPageChange?.(safePage - 1)}
              className="h-11 rounded-xl px-3 text-xs sm:h-8 sm:px-2.5"
            >
              <ChevronLeft className="size-3.5" />
              Prev
            </Button>
          )}

          <div className="flex items-center gap-1">
            {pageNumbers.map((item, idx) =>
              item === "ellipsis" ? (
                <span
                  key={`ellipsis-${idx}`}
                  className="px-1.5 text-xs font-semibold text-muted-foreground"
                >
                  …
                </span>
              ) : buildHref ? (
                <Link
                  key={item}
                  href={buildHref(item)}
                  aria-current={item === safePage ? "page" : undefined}
                  className={cn(
                    "inline-flex h-11 min-w-11 items-center justify-center rounded-xl px-2 text-xs font-bold tabular-nums transition-colors sm:h-8 sm:min-w-8",
                    item === safePage
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "border border-border bg-card text-foreground hover:border-primary/30 hover:bg-primary/5 hover:text-primary",
                  )}
                >
                  {item}
                </Link>
              ) : (
                <button
                  key={item}
                  type="button"
                  onClick={() => onPageChange?.(item)}
                  aria-current={item === safePage ? "page" : undefined}
                  className={cn(
                    "inline-flex h-11 min-w-11 items-center justify-center rounded-xl px-2 text-xs font-bold tabular-nums transition-colors sm:h-8 sm:min-w-8",
                    item === safePage
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "border border-border bg-card text-foreground hover:border-primary/30 hover:bg-primary/5 hover:text-primary",
                  )}
                >
                  {item}
                </button>
              ),
            )}
          </div>

          {buildHref ? (
            nextDisabled ? (
              <Button variant="outline" size="sm" disabled className="h-11 rounded-xl px-3 text-xs sm:h-8 sm:px-2.5">
                Next
                <ChevronRight className="size-3.5" />
              </Button>
            ) : (
              <Button asChild variant="outline" size="sm" className="h-11 rounded-xl px-3 text-xs sm:h-8 sm:px-2.5">
                <Link href={buildHref(safePage + 1)}>
                  Next
                  <ChevronRight className="size-3.5" />
                </Link>
              </Button>
            )
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={nextDisabled}
              onClick={() => onPageChange?.(safePage + 1)}
              className="h-11 rounded-xl px-3 text-xs sm:h-8 sm:px-2.5"
            >
              Next
              <ChevronRight className="size-3.5" />
            </Button>
          )}
        </div>
      ) : null}
    </nav>
  );
}

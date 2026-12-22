"use client";

import { Skeleton } from "@/components/ui/skeleton";

type Props = {
  rows?: number;
};

export function TableSkeleton({ rows = 8 }: Props) {
  return (
    <div aria-label="Loading table" role="status" className="premium-card overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between border-b border-border/70 bg-muted/40 px-4 py-3">
        <Skeleton className="h-3.5 w-32" />
        <Skeleton className="h-3.5 w-20" />
      </div>
      <div className="divide-y divide-border/50 p-2">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="flex items-center gap-3 px-2 py-2.5">
            <Skeleton className="size-8 shrink-0 rounded-lg" />
            <Skeleton className="h-4 flex-1 max-w-xs" />
            <Skeleton className="hidden h-4 w-24 sm:block" />
            <Skeleton className="ml-auto h-6 w-16 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

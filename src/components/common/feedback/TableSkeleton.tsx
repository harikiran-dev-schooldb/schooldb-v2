"use client";

import { Skeleton } from "@/components/ui/skeleton";

type Props = {
  rows?: number;
};

export function TableSkeleton({ rows = 8 }: Props) {
  return (
    <div aria-label="Loading table" role="status" className="space-y-2 rounded-2xl border border-border/70 bg-card p-4">
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} className="h-9 w-full rounded-lg" />
      ))}
    </div>
  );
}

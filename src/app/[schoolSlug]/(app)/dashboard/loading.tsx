import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div
      className="min-w-0 space-y-5 motion-safe:animate-in motion-safe:fade-in"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">Loading dashboard</span>

      {/* Header bar */}
      <div className="premium-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-64 max-w-full" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-9 w-24 rounded-xl" />
          <Skeleton className="h-9 w-20 rounded-xl" />
          <Skeleton className="h-9 w-24 rounded-xl" />
        </div>
      </div>

      {/* Top bento row: 4 / 5 / 3 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="premium-card flex flex-col items-center justify-between gap-4 rounded-2xl p-5 lg:col-span-4">
          <div className="w-full space-y-1.5">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-5 w-36" />
          </div>
          <Skeleton className="size-[152px] rounded-full" />
          <div className="grid w-full grid-cols-2 gap-1.5">
            <Skeleton className="h-9 rounded-xl" />
            <Skeleton className="h-9 rounded-xl" />
          </div>
        </div>

        <div className="premium-card flex flex-col justify-between gap-4 rounded-2xl p-5 lg:col-span-5">
          <div className="space-y-1.5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-5 w-40" />
          </div>
          <Skeleton className="h-10 w-full rounded-xl" />
          <div className="flex h-[142px] items-end gap-4 px-2">
            <Skeleton className="h-24 flex-1 rounded-t-xl" />
            <Skeleton className="h-32 flex-1 rounded-t-xl" />
            <Skeleton className="h-16 flex-1 rounded-t-xl" />
            <Skeleton className="h-28 flex-1 rounded-t-xl" />
          </div>
          <Skeleton className="h-8 w-full rounded-xl" />
        </div>

        <div className="premium-card flex flex-col justify-between divide-y divide-border rounded-2xl lg:col-span-3">
          <div className="space-y-2 p-4">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-9 w-24" />
            <Skeleton className="h-3 w-32" />
            <Skeleton className="mt-2 h-12 w-full rounded-xl" />
          </div>
          <div className="flex items-center justify-between gap-3 p-4">
            <div className="space-y-1.5">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-3 w-20" />
            </div>
            <Skeleton className="size-[68px] shrink-0 rounded-full" />
          </div>
        </div>
      </div>

      {/* Middle bento row: 7 / 5 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="premium-card space-y-4 rounded-2xl p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-5 w-48" />
            <div className="flex gap-2">
              <Skeleton className="h-7 w-20 rounded-xl" />
              <Skeleton className="h-7 w-32 rounded-xl" />
            </div>
          </div>
          <Skeleton className="h-8 w-36" />
          <Skeleton className="h-[180px] w-full rounded-xl" />
        </div>

        <div className="premium-card space-y-2.5 rounded-2xl p-5 lg:col-span-5">
          <Skeleton className="h-5 w-32" />
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-12 w-full rounded-xl" />
          ))}
        </div>
      </div>

      {/* Bottom 2-column cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Skeleton className="h-56 rounded-2xl" />
        <Skeleton className="h-56 rounded-2xl" />
      </div>
    </div>
  );
}

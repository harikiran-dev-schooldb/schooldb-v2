import { Skeleton } from "@/components/ui/skeleton";

export default function AttendanceLoading() {
  return (
    <div
      className="min-w-0 space-y-5 motion-safe:animate-in motion-safe:fade-in"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">Loading attendance</span>
      <div className="premium-card space-y-2 rounded-2xl p-5">
        <Skeleton className="h-7 w-44" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>

      <div className="premium-card grid overflow-hidden rounded-2xl lg:grid-cols-[320px_1fr]">
        <div className="space-y-4 border-b border-border/70 p-5 lg:border-b-0 lg:border-r">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-16 w-full rounded-2xl" />
        </div>
        <div className="space-y-4 p-5">
          <Skeleton className="h-4 w-48" />
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-10 w-full rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
      </div>

      <div className="premium-card h-44 rounded-2xl p-5">
        <Skeleton className="h-full w-full rounded-xl" />
      </div>
    </div>
  );
}

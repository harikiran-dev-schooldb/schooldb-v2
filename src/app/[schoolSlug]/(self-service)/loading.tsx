import { Skeleton } from "@/components/ui/skeleton";

export default function SelfServiceLoading() {
  return (
    <div
      className="min-w-0 space-y-5 motion-safe:animate-in motion-safe:fade-in"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">Loading student workspace</span>
      <div className="premium-card space-y-3 rounded-2xl p-4 sm:p-5">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-8 w-2/3 max-w-xs" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="premium-card space-y-3 rounded-2xl p-4">
            <Skeleton className="size-9 rounded-xl" />
            <Skeleton className="h-7 w-20" />
            <Skeleton className="h-3 w-3/4" />
          </div>
        ))}
      </div>
      <div className="premium-card space-y-3 rounded-2xl p-4 sm:p-5">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-14 w-full rounded-xl" />
        <Skeleton className="h-14 w-full rounded-xl" />
        <Skeleton className="h-14 w-full rounded-xl" />
      </div>
    </div>
  );
}

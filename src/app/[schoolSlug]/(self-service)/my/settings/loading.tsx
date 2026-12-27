import { Skeleton } from "@/components/ui/skeleton";

export default function SelfServiceSettingsLoading() {
  return (
    <div
      className="min-w-0 space-y-5 motion-safe:animate-in motion-safe:fade-in"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">Loading Settings</span>
      <div className="space-y-2">
        <Skeleton className="h-3 w-36" />
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="flex flex-col gap-3 rounded-2xl border border-border/70 px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3.5">
          <Skeleton className="size-12 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-5 w-44 max-w-full" />
            <Skeleton className="h-3.5 w-32" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:min-w-[440px]">
          <Skeleton className="h-14 rounded-xl" />
          <Skeleton className="h-14 rounded-xl" />
          <Skeleton className="h-14 rounded-xl" />
          <Skeleton className="h-14 rounded-xl" />
        </div>
      </div>
      <Skeleton className="h-12 w-full rounded-2xl" />
      <div className="grid gap-5 xl:grid-cols-[1.28fr_0.72fr]">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </div>
  );
}

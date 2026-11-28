import { Skeleton } from "@/components/ui/skeleton";

export default function WorkspaceLoading() {
  return <div className="min-w-0 space-y-6 motion-safe:animate-in motion-safe:fade-in" role="status" aria-live="polite" aria-busy="true">
    <span className="sr-only">Loading workspace</span>
    <div className="space-y-3 border-b border-border/60 pb-6"><Skeleton className="h-3 w-28"/><Skeleton className="h-9 w-2/3 max-w-sm"/><Skeleton className="h-4 w-full max-w-lg"/></div>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({length:4}, (_, index) => <div key={index} className="premium-card space-y-3 rounded-2xl p-4"><Skeleton className="size-10 rounded-xl"/><Skeleton className="h-7 w-20"/><Skeleton className="h-3 w-3/4"/></div>)}</div>
    <div className="premium-card space-y-4 rounded-2xl p-4 sm:p-5"><Skeleton className="h-10 w-full"/>{Array.from({length:5},(_, index) => <Skeleton key={index} className="h-12 w-full"/>)}</div>
  </div>;
}

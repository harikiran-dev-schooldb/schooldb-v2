import { cn } from "@/lib/utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse rounded-lg bg-slate-200/90 dark:bg-slate-800/80", className)}
      {...props}
    />
  )
}

export { Skeleton }

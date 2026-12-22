import type { StudentStatus } from "@/generated/prisma/client";

import { cn } from "@/lib/utils";

const statusConfig: Record<
  StudentStatus,
  {
    label: string;
    className: string;
    dotClassName: string;
  }
> = {
  ACTIVE: {
    label: "Active",
    className: "border-emerald-300 bg-emerald-100 text-emerald-900 dark:border-emerald-500/35 dark:bg-emerald-500/20 dark:text-emerald-200",
    dotClassName: "bg-emerald-600 dark:bg-emerald-400",
  },

  NOT_COMING: {
    label: "Not Coming",
    className: "border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/20 dark:text-amber-200",
    dotClassName: "bg-amber-600 dark:bg-amber-400",
  },

  INACTIVE: {
    label: "Inactive",
    className: "border-slate-300 bg-slate-200 text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200",
    dotClassName: "bg-slate-500 dark:bg-slate-400",
  },

  TC_ISSUED: {
    label: "TC Issued",
    className: "border-orange-300 bg-orange-100 text-orange-900 dark:border-orange-500/35 dark:bg-orange-500/20 dark:text-orange-200",
    dotClassName: "bg-orange-600 dark:bg-orange-400",
  },

  DROPPED: {
    label: "Dropped",
    className: "border-red-300 bg-red-100 text-red-900 dark:border-red-500/35 dark:bg-red-500/20 dark:text-red-200",
    dotClassName: "bg-red-600 dark:bg-red-400",
  },

  ALUMNI: {
    label: "Alumni",
    className: "border-blue-300 bg-blue-100 text-blue-900 dark:border-blue-500/35 dark:bg-blue-500/20 dark:text-blue-200",
    dotClassName: "bg-blue-600 dark:bg-blue-400",
  },
};

type Props = {
  status: StudentStatus;
  className?: string;
};

export function StatusBadge({ status, className }: Props) {
  const config = statusConfig[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap",
        config.className,
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", config.dotClassName)} />

      {config.label}
    </span>
  );
}

import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { WorkspaceMetricCard } from "./WorkspaceMetricCard";
import { cn } from "@/lib/utils";

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  description?: string;
  trend?: { value: string; positive: boolean };
  className?: string;
}

export function StatCard({ title, value, icon, description, trend, className }: StatCardProps) {
  const TrendIcon = trend?.positive ? ArrowUpRight : ArrowDownRight;
  return <WorkspaceMetricCard icon={icon} label={title} value={value} className={className}
    helper={description || trend ? <span className="flex flex-wrap items-center gap-2">
      {trend && <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-1 font-semibold", trend.positive ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "bg-destructive/10 text-destructive")}><TrendIcon className="size-3"/>{trend.value}</span>}
      {description && <span>{description}</span>}
    </span> : undefined} />;
}

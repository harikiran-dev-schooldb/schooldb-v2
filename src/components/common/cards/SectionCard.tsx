"use client";

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Props = {
  children: ReactNode;
  title?: string;
  eyebrow?: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  flush?: boolean;
  className?: string;
  contentClassName?: string;
};

export function SectionCard({
  children,
  title,
  eyebrow,
  description,
  icon: Icon,
  action,
  flush = false,
  className,
  contentClassName,
}: Props) {
  const hasHeader = Boolean(title || eyebrow || description || Icon || action);

  if (!hasHeader) {
    return (
      <Card
        className={cn(
          "rounded-2xl border-border/80 bg-card shadow-[0_1px_3px_rgb(15_23_42/0.04)] dark:shadow-none",
          flush ? "overflow-hidden p-0" : "p-5 sm:p-6",
          className,
        )}
      >
        {children}
      </Card>
    );
  }

  return (
    <Card
      className={cn(
        "overflow-hidden rounded-2xl border-border/80 bg-card shadow-[0_1px_3px_rgb(15_23_42/0.04)] dark:shadow-none",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/70 bg-muted/25 px-5 py-4 sm:px-6">
        <div className="flex min-w-0 items-start gap-3">
          {Icon ? (
            <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/15 bg-primary/10 text-primary">
              <Icon className="size-4" aria-hidden="true" />
            </span>
          ) : null}
          <div className="min-w-0">
            {eyebrow ? (
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                {eyebrow}
              </p>
            ) : null}
            {title ? (
              <h2 className="text-base font-bold tracking-tight text-foreground">
                {title}
              </h2>
            ) : null}
            {description ? (
              <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                {description}
              </p>
            ) : null}
          </div>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <CardContent className={cn(flush ? "p-0" : "p-5 sm:p-6", contentClassName)}>
        {children}
      </CardContent>
    </Card>
  );
}

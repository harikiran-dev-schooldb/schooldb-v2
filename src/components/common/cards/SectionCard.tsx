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
          "border-border bg-card",
          flush ? "overflow-hidden p-0" : "p-4 sm:p-5",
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
        "overflow-hidden border-border bg-card",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border bg-gradient-to-r from-secondary/50 via-muted/40 to-card px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-start gap-3">
          {Icon ? (
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <Icon className="size-4" aria-hidden="true" />
            </span>
          ) : null}
          <div className="min-w-0">
            {eyebrow ? (
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                {eyebrow}
              </p>
            ) : null}
            {title ? (
              <h2 className="text-[15px] font-extrabold tracking-tight text-foreground">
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
      <CardContent className={cn(flush ? "p-0" : "p-4 sm:p-5", contentClassName)}>
        {children}
      </CardContent>
    </Card>
  );
}

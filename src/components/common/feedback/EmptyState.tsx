"use client";

import { ReactNode } from "react";

import { Inbox } from "lucide-react";

type Props = {
  title?: string;
  description?: string;
  icon?: ReactNode;
};

export function EmptyState({
  title = "No data found",
  description = "There is nothing to display.",
  icon,
}: Props) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/90 bg-card/80 px-6 py-14 text-center shadow-[inset_0_1px_0_rgb(255_255_255/0.6)] dark:shadow-none">
      <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary shadow-sm ring-1 ring-inset ring-primary/15">{icon ?? <Inbox className="size-5" aria-hidden="true" />}</div>

      <h3 className="text-base font-bold tracking-tight text-foreground">{title}</h3>

      <p className="mt-1.5 max-w-md text-sm leading-6 text-muted-foreground">
        {description}
      </p>
    </div>
  );
}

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
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-primary/25 bg-card px-5 py-10 text-center">
      <div className="mb-3.5 grid size-12 place-items-center rounded-2xl bg-secondary text-primary">{icon ?? <Inbox className="size-5" aria-hidden="true" />}</div>

      <h3 className="text-base font-extrabold tracking-tight text-foreground">{title}</h3>

      <p className="mt-1 max-w-md text-sm leading-6 text-muted-foreground">
        {description}
      </p>
    </div>
  );
}

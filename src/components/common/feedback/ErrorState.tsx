"use client";

import { TriangleAlert } from "lucide-react";

type Props = {
  message?: string;
};

export function ErrorState({ message = "Something went wrong." }: Props) {
  return (
    <div role="alert" className="premium-card flex flex-col items-center justify-center rounded-2xl border-destructive/25 bg-destructive/[0.03] px-6 py-12 text-center">
      <div className="mb-3 grid size-12 place-items-center rounded-2xl bg-destructive/10 text-destructive shadow-sm ring-1 ring-inset ring-destructive/20">
        <TriangleAlert className="size-5" aria-hidden="true" />
      </div>

      <h3 className="text-base font-bold tracking-tight text-foreground">Something went wrong</h3>

      <p className="mt-1.5 max-w-md text-sm leading-6 text-muted-foreground">{message}</p>
    </div>
  );
}

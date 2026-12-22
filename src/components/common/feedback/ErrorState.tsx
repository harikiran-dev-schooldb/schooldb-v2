"use client";

import { TriangleAlert } from "lucide-react";

type Props = {
  message?: string;
};

export function ErrorState({ message = "Something went wrong." }: Props) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center rounded-2xl border border-destructive/20 bg-destructive/[0.04] px-5 py-10 text-center">
      <div className="mb-3 grid size-11 place-items-center rounded-xl bg-destructive/10 text-destructive">
        <TriangleAlert className="size-5" aria-hidden="true" />
      </div>

      <h3 className="text-base font-semibold">Error</h3>

      <p className="mt-2 text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

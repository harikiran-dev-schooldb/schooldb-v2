"use client";

import { Loader2 } from "lucide-react";

type Props = {
  text?: string;
};

export function LoadingSpinner({ text = "Loading..." }: Props) {
  return (
    <div role="status" className="flex min-h-28 items-center justify-center gap-2 rounded-2xl border border-border/70 bg-card/75 px-5 py-8 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
      <span>{text}</span>
    </div>
  );
}

"use client";

import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  loading: boolean;

  mode: "create" | "edit";

  createLabel: string;

  updateLabel: string;

  className?: string;
};

export function SubmitButton({
  loading,
  mode,
  createLabel,
  updateLabel,
  className,
}: Props) {
  return (
    <Button
      type="submit"
      disabled={loading}
      aria-busy={loading}
      className={cn(
        "min-w-28 shadow-[0_1px_2px_rgb(15_23_42/0.08),0_6px_16px_-6px_color-mix(in_oklab,var(--primary)_45%,transparent)]",
        className,
      )}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
      {loading ? "Saving..." : mode === "create" ? createLabel : updateLabel}
    </Button>
  );
}

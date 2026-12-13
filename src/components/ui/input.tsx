"use client";

import * as React from "react";
import { useFieldAccessibility } from "@/components/common/forms/form-field-context";

import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  const fieldA11y=useFieldAccessibility();
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "flex h-11 w-full min-w-0 rounded-xl border border-input bg-card px-3.5 py-2 sm:h-10",
        "text-base text-foreground shadow-sm transition-colors duration-150 sm:text-sm",
        "placeholder:text-muted-foreground/70",
        "hover:border-primary/25",
        "focus-visible:border-primary/50 focus-visible:ring-4 focus-visible:ring-primary/10 aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive/15",
        "outline-none",
        "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        "file:border-0 file:bg-transparent file:text-sm file:font-medium",
        className,
      )}
      {...fieldA11y}
      {...props}
    />
  );
}

export { Input };

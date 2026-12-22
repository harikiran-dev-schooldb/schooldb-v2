import * as React from "react";

import { cn } from "@/lib/utils";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex min-h-24 w-full resize-y rounded-xl border border-input bg-card px-3.5 py-2.5",
        "text-base leading-6 text-foreground shadow-[0_1px_2px_rgb(11_18_32/0.05)] transition-[border-color,box-shadow,background-color] duration-150 sm:text-sm",
        "placeholder:text-muted-foreground/80",
        "hover:border-primary/45",
        "focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15 aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive/15",
        "outline-none",
        "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };

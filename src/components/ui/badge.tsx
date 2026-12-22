import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  [
    "inline-flex w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1",
    "text-[11px] font-semibold leading-none tracking-[0.015em]",
    "shadow-[inset_0_1px_0_rgb(255_255_255/0.5)] dark:shadow-none",
    "transition-[color,background-color,border-color,box-shadow] duration-150",
  ].join(" "),
  {
    variants: {
      variant: {
        default: "border border-primary/25 bg-secondary text-secondary-foreground font-bold",

        secondary:
          "border border-border bg-muted text-foreground",

        outline: "border border-border bg-card text-foreground",

        destructive:
          "border border-red-300 bg-red-100 text-red-800 dark:border-red-500/35 dark:bg-red-500/20 dark:text-red-200",

        success:
          "border border-emerald-300 bg-emerald-100 text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-500/20 dark:text-emerald-200",

        warning: "border border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-400/35 dark:bg-amber-500/20 dark:text-amber-200",

        info: "border border-blue-300 bg-blue-100 text-blue-800 dark:border-blue-400/35 dark:bg-blue-500/20 dark:text-blue-200",
      },
    },

    defaultVariants: {
      variant: "default",
    },
  },
);

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };

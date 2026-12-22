import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  [
    "inline-flex w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1",
    "text-[11px] font-semibold leading-none tracking-[0.015em]",
    "transition-[color,background-color,border-color,box-shadow] duration-150",
  ].join(" "),
  {
    variants: {
      variant: {
        default: "border border-primary/15 bg-primary/10 text-primary",

        secondary:
          "border border-secondary/60 bg-secondary text-secondary-foreground",

        outline: "border border-border bg-transparent text-muted-foreground",

        destructive:
          "border border-destructive/15 bg-destructive/10 text-destructive",

        success:
          "border border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-400/15 dark:text-emerald-300",

        warning: "border border-amber-500/20 bg-amber-500/10 text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/15 dark:text-amber-300",

        info: "border border-blue-500/20 bg-blue-500/10 text-blue-700 dark:border-blue-400/25 dark:bg-blue-400/15 dark:text-blue-300",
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

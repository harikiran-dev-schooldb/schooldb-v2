import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  [
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap",
    "rounded-xl text-sm font-semibold transition-colors duration-150",
    "outline-none",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
    "focus-visible:ring-4 focus-visible:ring-primary/15",
    "motion-safe:active:scale-[0.98]",
  ].join(" "),
  {
    variants: {
      variant: {
        default:
          "bg-gradient-to-b from-primary to-primary text-primary-foreground shadow-[0_1px_2px_rgb(11_18_32/0.18),0_8px_18px_-6px_color-mix(in_srgb,var(--primary)_52%,transparent),inset_0_1px_0_rgb(255_255_255/0.28)] hover:from-primary/90 hover:to-primary/90 hover:shadow-[0_2px_4px_rgb(11_18_32/0.2),0_10px_22px_-6px_color-mix(in_srgb,var(--primary)_60%,transparent),inset_0_1px_0_rgb(255_255_255/0.32)] dark:from-primary dark:to-primary dark:text-primary-foreground dark:hover:from-primary/90 dark:hover:to-primary/90",

        destructive:
          "bg-gradient-to-b from-[#C92626] to-[#A61919] text-white dark:text-background shadow-[0_1px_2px_rgb(15_23_42/0.16),0_6px_14px_-6px_color-mix(in_oklab,var(--destructive)_48%,transparent),inset_0_1px_0_rgb(255_255_255/0.22)] hover:brightness-105",

        outline:
          "border border-border/95 bg-card text-foreground shadow-[0_1px_2px_rgb(11_18_32/0.05),inset_0_1px_0_rgb(255_255_255/0.9)] hover:border-primary/35 hover:bg-secondary/45 hover:text-primary dark:shadow-[0_1px_2px_rgb(0_0_0/0.25),inset_0_1px_0_rgb(255_255_255/0.05)]",

        secondary:
          "bg-secondary text-secondary-foreground shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-inset ring-primary/10 hover:bg-secondary/80",

        ghost:
          "text-muted-foreground hover:bg-primary/[0.07] hover:text-foreground",

        link: "h-auto rounded-none px-0 text-primary underline-offset-4 hover:underline",
      },

      size: {
        default: "h-11 px-4 py-2 sm:h-10",
        sm: "h-11 rounded-lg px-3 text-xs sm:h-9",
        lg: "h-12 px-6 text-sm sm:h-11",
        xl: "h-12 px-7 text-base",
        icon: "size-11 p-0 sm:size-10",
        "icon-sm": "size-11 rounded-lg p-0 sm:size-9",
        "icon-lg": "size-11 p-0",
      },
    },

    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };

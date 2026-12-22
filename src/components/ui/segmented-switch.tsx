"use client";

import type { ComponentType } from "react";

import { cn } from "@/lib/utils";

export type SegmentedOption<T extends string> = {
  value: T;
  label: string;
  icon?: ComponentType<{ className?: string }>;
};

export function SegmentedSwitch<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  options: Array<SegmentedOption<T>>;
  label: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex w-full shrink-0 rounded-2xl border border-border/80 bg-muted/70 p-1 shadow-[inset_0_1px_2px_rgb(15_23_42/0.05)]",
        className,
      )}
      role="tablist"
      aria-label={label}
    >
      {options.map((option) => {
        const Icon = option.icon;
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              "flex h-10 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition-[color,background-color,box-shadow] duration-150",
              selected
                ? "bg-card text-foreground shadow-[0_1px_3px_rgb(15_23_42/0.08),0_1px_1px_rgb(15_23_42/0.04)] ring-1 ring-border/80"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {Icon ? <Icon className="size-4 shrink-0" /> : null}
            <span className="truncate">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

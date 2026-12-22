"use client";

import * as React from "react";

import { Input } from "@/components/ui/input";

type Props = React.InputHTMLAttributes<HTMLInputElement>;

export const DateInput = React.forwardRef<HTMLInputElement, Props>(
  function DateInput({ value, placeholder = "Select date", ...props }, ref) {
    // Controlled fields can reliably show an empty-state hint after a reset.
    // Uncontrolled callers keep their native date input and form semantics.
    const empty = value === "";
    return (
      <div className="schooldb-date-field relative w-full min-w-0 max-w-full">
        <Input ref={ref} type="date" value={value} data-empty={empty ? "true" : undefined} {...props} className={["peer tabular-nums", props.className].filter(Boolean).join(" ")} />
        {empty && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 start-3.5 end-10 flex items-center truncate text-base text-muted-foreground/80 peer-focus:hidden sm:text-sm">
            {placeholder}
          </span>
        )}
      </div>
    );
  },
);

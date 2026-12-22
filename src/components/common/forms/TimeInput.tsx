"use client";

import * as React from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Props = React.InputHTMLAttributes<HTMLInputElement>;

export const TimeInput = React.forwardRef<HTMLInputElement, Props>(
  function TimeInput({ className, ...props }, ref) {
    return <Input ref={ref} type="time" step="60" className={cn("tabular-nums", className)} {...props} />;
  },
);

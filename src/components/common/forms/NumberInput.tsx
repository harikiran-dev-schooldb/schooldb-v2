"use client";

import * as React from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Props = React.InputHTMLAttributes<HTMLInputElement>;

export const NumberInput = React.forwardRef<HTMLInputElement, Props>(
  function NumberInput({ className, ...props }, ref) {
    return <Input ref={ref} type="number" className={cn("tabular-nums", className)} {...props} />;
  },
);

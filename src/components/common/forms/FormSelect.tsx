"use client";

import { useState } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const EMPTY_VALUE = "__SCHOOLDB_EMPTY__";

export type FormSelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

type Props = {
  id?: string;
  name?: string;
  ariaLabel?: string;
  options: FormSelectOption[];
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  triggerClassName?: string;
};

export function FormSelect({
  id,
  name,
  ariaLabel,
  options,
  defaultValue = "",
  value,
  onValueChange,
  placeholder,
  disabled,
  required,
  className,
  triggerClassName,
}: Props) {
  const [internal, setInternal] = useState(defaultValue);
  const current = value !== undefined ? value : internal;
  const radixValue = current === "" ? EMPTY_VALUE : current;

  function handleChange(next: string) {
    const normalized = next === EMPTY_VALUE ? "" : next;
    if (value === undefined) setInternal(normalized);
    onValueChange?.(normalized);
  }

  return (
    <div className={cn("min-w-0", className)}>
      {name ? <input type="hidden" name={name} value={current} /> : null}
      <Select
        value={radixValue}
        onValueChange={handleChange}
        disabled={disabled}
        required={required}
      >
        <SelectTrigger
          id={id}
          aria-label={ariaLabel}
          className={cn("h-10 w-full rounded-xl bg-card text-sm sm:h-9", triggerClassName)}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem
              key={option.value === "" ? EMPTY_VALUE : option.value}
              value={option.value === "" ? EMPTY_VALUE : option.value}
              disabled={option.disabled}
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

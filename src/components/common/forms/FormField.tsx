"use client";

import { cloneElement, isValidElement, useId, type ReactNode } from "react";
import { AlertCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DateInput } from "./DateInput";
import { NumberInput } from "./NumberInput";
import { TimeInput } from "./TimeInput";

import { Label } from "@/components/ui/label";
import { FormFieldContext } from "./form-field-context";
import { Select } from "@/components/ui/select";
import { RemoteCombobox } from "@/components/common/combobox/RemoteCombobox";
import { cn } from "@/lib/utils";

type Props = {
  label: ReactNode;
  children: ReactNode;
  required?: boolean;
  error?: string;
  description?: string;
  className?: string;
};

export function FormField({
  label,
  children,
  required,
  error,
  description,
  className,
}: Props) {
  const id = useId();
  const labelId = id + "-label";
  const descriptionId = id + "-description";
  const fieldId = id + "-field";
  const element = isValidElement<{ id?: string; "aria-describedby"?: string; "aria-invalid"?: boolean; "aria-required"?: boolean }>(children) ? children : null;
  const supported = element && (element.type === "input" || element.type === "textarea" || element.type === "select" ||
      element.type === Input || element.type === Textarea || element.type === DateInput || element.type === NumberInput || element.type === TimeInput) ? element : null;
  const inputId = supported ? supported.props.id ?? fieldId : undefined;
  const content = supported ? cloneElement(supported, {
    id: inputId,
    "aria-invalid": error ? true : supported.props["aria-invalid"],
    "aria-required": required || supported.props["aria-required"],
    "aria-describedby": [supported.props["aria-describedby"], error || description ? descriptionId : undefined].filter(Boolean).join(" ") || undefined,
  }) : children;
  return (
    <div role={supported ? undefined : "group"} aria-labelledby={supported ? undefined : labelId} aria-describedby={!supported && (error || description) ? descriptionId : undefined} className={cn("group/field min-w-0 space-y-1.5", className)}>
      <div className="flex items-center justify-between gap-3">
        <Label id={labelId} htmlFor={inputId}
          className={cn(
            "text-[13px] font-semibold tracking-[-0.01em] text-foreground transition-colors group-focus-within/field:text-primary",
            error && "text-destructive group-focus-within/field:text-destructive",
          )}
        >
          {label}

          {required && (
            <span className="ml-1 font-bold text-destructive" aria-hidden="true">
              *
            </span>
          )}
        </Label>
      </div>

      <div
        className={cn(
          "min-w-0 transition-[border-color,box-shadow] duration-150",
          error &&
            "[&_input]:border-destructive/70 [&_input]:ring-4 [&_input]:ring-destructive/10 [&_textarea]:border-destructive/70 [&_textarea]:ring-4 [&_textarea]:ring-destructive/10 [&_select]:border-destructive/70 [&_select]:ring-4 [&_select]:ring-destructive/10 [&_[data-slot=select-trigger]]:border-destructive/70 [&_[data-slot=select-trigger]]:ring-4 [&_[data-slot=select-trigger]]:ring-destructive/10",
        )}
      >
        {element && (element.type === Select || element.type === RemoteCombobox) ? <FormFieldContext.Provider value={{ labelId, descriptionId: error || description ? descriptionId : undefined, required, invalid: Boolean(error) }}>{content}</FormFieldContext.Provider> : content}
      </div>

      {description && !error && (
        <p id={descriptionId} className="text-xs leading-5 text-muted-foreground">{description}</p>
      )}

      {error && (
        <p id={descriptionId} role="alert" className="flex items-center gap-1.5 text-xs font-medium leading-5 text-destructive motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-0.5">
          <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

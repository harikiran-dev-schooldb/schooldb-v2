"use client";

import { cloneElement, isValidElement, useId, type ReactNode } from "react";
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
    <div role={supported ? undefined : "group"} aria-labelledby={supported ? undefined : labelId} aria-describedby={!supported && (error || description) ? descriptionId : undefined} className={cn("min-w-0 space-y-2", className)}>
      <div className="flex items-center justify-between gap-3">
        <Label id={labelId} htmlFor={inputId}
          className={cn(
            "text-sm font-semibold tracking-tight text-foreground",
            error && "text-destructive",
          )}
        >
          {label}

          {required && (
            <span className="ml-1 text-destructive" aria-hidden="true">
              *
            </span>
          )}
        </Label>

        {error && (
          <span className="text-xs font-medium text-destructive">
            Required attention
          </span>
        )}
      </div>

      <div
        className={cn(
          "min-w-0 transition-all duration-200",
          error &&
            "[&>input]:border-destructive/60 [&>input]:ring-4 [&>input]:ring-destructive/10",
        )}
      >
        {element && (element.type === Select || element.type === RemoteCombobox) ? <FormFieldContext.Provider value={{ labelId, descriptionId: error || description ? descriptionId : undefined, required, invalid: Boolean(error) }}>{content}</FormFieldContext.Provider> : content}
      </div>

      {description && !error && (
        <p id={descriptionId} className="text-xs leading-5 text-muted-foreground">{description}</p>
      )}

      {error && (
        <p id={descriptionId} role="alert" className="flex items-center gap-1.5 text-xs font-medium leading-5 text-destructive">
          <span className="size-1 rounded-full bg-destructive" />
          {error}
        </p>
      )}
    </div>
  );
}

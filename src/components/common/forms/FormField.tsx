"use client";

import { useId, type ReactNode } from "react";
import { FormFieldContext } from "./form-field-context";

import { Label } from "@/components/ui/label";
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
  const id=useId();
  const messageId=description||error?id+"-message":undefined;
  return (
    <div className={cn("space-y-2.5", className)}>
      <div className="flex items-center justify-between gap-3">
        <Label id={id+"-label"} htmlFor={id}
          className={cn(
            "text-sm font-semibold tracking-tight text-foreground",
            error && "text-destructive",
          )}
        >
          {label}

          {required && (
            <span className="ml-1 text-red-600 dark:text-red-400" aria-hidden="true">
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
          "transition-all duration-200",
          error &&
            "[&>input]:border-destructive/60 [&>input]:ring-4 [&>input]:ring-destructive/10",
        )}
      >
        <FormFieldContext.Provider value={{id,labelId:id+"-label",descriptionId:messageId,required,invalid:Boolean(error)}}>{children}</FormFieldContext.Provider>
      </div>

      {description && !error && (
        <p id={messageId} className="text-xs leading-5 text-muted-foreground">{description}</p>
      )}

      {error && (
        <p id={messageId} role="alert" className="flex items-center gap-1.5 text-xs font-medium leading-5 text-destructive">
          <span className="size-1 rounded-full bg-destructive" />
          {error}
        </p>
      )}
    </div>
  );
}

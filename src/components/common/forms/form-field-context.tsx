"use client";
import { createContext, useContext } from "react";
type FieldContext = { labelId: string; descriptionId?: string; required?: boolean; invalid?: boolean };
export const FormFieldContext = createContext<FieldContext | null>(null);
export function useFieldAccessibility() {
  const field = useContext(FormFieldContext);
  return field ? { "aria-labelledby": field.labelId, "aria-describedby": field.descriptionId, "aria-required": field.required || undefined, "aria-invalid": field.invalid || undefined } : {};
}

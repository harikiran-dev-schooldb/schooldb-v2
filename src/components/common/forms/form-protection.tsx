"use client";
import { createContext, useContext, useEffect, useId } from "react";
import { useFormNavigationGuard } from "./useFormNavigationGuard";
export type FormProtectionState = { dirty: boolean; busy: boolean };
export const FormProtectionContext = createContext<((id: string, state: FormProtectionState | null) => void) | null>(null);
// Bridge older forms into the 16.2 navigation guard without storing form values.
export function useLegacyFormProtection(dirty: boolean, busy: boolean) {
  const register = useContext(FormProtectionContext);
  const id = useId();
  useFormNavigationGuard(dirty, busy);
  useEffect(() => {
    register?.(id, { dirty, busy });
    return () => register?.(id, null);
  }, [register, id, dirty, busy]);
}

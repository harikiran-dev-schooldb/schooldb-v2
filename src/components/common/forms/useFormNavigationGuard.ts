"use client";
import { useCallback, useEffect, useState } from "react";

export function useFormNavigationGuard(dirty: boolean, saving: boolean, onPendingChange?: (dirty: boolean, saving: boolean) => void) {
  useEffect(() => {
    onPendingChange?.(dirty, saving);
    if (!dirty && !saving) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    const guard = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || link.target && link.target !== "_self" || link.hasAttribute("download")) return;
      const target = new URL(link.href, window.location.href);
      if (target.origin !== window.location.origin || target.pathname === window.location.pathname && target.search === window.location.search) return;
      if (saving || !window.confirm("Discard unsaved changes?")) { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", guard, true);
    return () => { window.removeEventListener("beforeunload", warn); document.removeEventListener("click", guard, true); };
  }, [dirty, saving, onPendingChange]);
}
export function useGuardedDialog(onOpenChange: (open: boolean) => void) {
  const [pending, setPending] = useState(false);
  const [saving, setSaving] = useState(false);
  const onPendingChange = useCallback((dirty: boolean, busy: boolean) => { setPending(dirty); setSaving(busy); }, []);
  const closeSaved = () => { setPending(false); setSaving(false); onOpenChange(false); };
  const changeOpen = (open: boolean) => {
    if (!open && (saving || pending && !window.confirm("Discard unsaved changes?"))) return;
    if (!open) { setPending(false); setSaving(false); }
    onOpenChange(open);
  };
  return { onPendingChange, closeSaved, changeOpen };
}

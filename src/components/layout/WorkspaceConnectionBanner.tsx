"use client";
import { useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";

function subscribe(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => { window.removeEventListener("online", listener); window.removeEventListener("offline", listener); };
}
const getSnapshot = () => navigator.onLine;
const getServerSnapshot = () => true;

export function WorkspaceConnectionBanner() {
  const online = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  if (online) return null;
  return <div role="status" className="flex items-center gap-2 border-b border-border bg-muted px-4 py-2 text-sm text-foreground print:hidden">
    <WifiOff className="size-4 shrink-0" aria-hidden="true" />
    <span>Offline. Displayed data may be out of date; reconnect before submitting changes. Unsubmitted web changes are not automatically synchronized.</span>
  </div>;
}

"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useSchool } from "@/contexts/school-context";
import { canOwnSchoolVault } from "@/features/privacy/privacy-policy-core";

/** Only values already authorized by the server can be revealed here. */
export function StudentPhoneValue({ value, label, vaultProtected = false }: {
  value: string | null | undefined;
  label: string;
  vaultProtected?: boolean;
}) {
  const { school, membership } = useSchool();
  return <ScopedPhoneValue key={`${school.id}:${membership.id}:${value ?? ""}:${vaultProtected}`} value={value} label={label} vaultProtected={vaultProtected} principal={canOwnSchoolVault(membership)} />;
}

function ScopedPhoneValue({ value, label, vaultProtected, principal }: {
  value: string | null | undefined;
  label: string;
  vaultProtected: boolean;
  principal: boolean;
}) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!visible) return;
    const hide = () => setVisible(false);
    const timer = setTimeout(hide, 30_000);
    window.addEventListener("blur", hide);
    window.addEventListener("pagehide", hide);
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("blur", hide);
      window.removeEventListener("pagehide", hide);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [visible]);

  if (!value && !vaultProtected) return <span className="text-muted-foreground/60">—</span>;
  const protectedCopy = principal
    ? "Open All Details and unlock Contact Vault on your authorized browser to view encrypted mobile numbers."
    : "Principal-only access. Encrypted mobile numbers can only be viewed by the Principal on an authorized browser.";
  return (
    <span className="inline-flex max-w-full items-center gap-2">
      <span className="break-all font-mono text-sm tabular-nums" aria-live="polite">{visible && value ? value : "**********"}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8 shrink-0 text-muted-foreground hover:text-primary"
        aria-label={value ? `${visible ? "Hide" : "Show"} ${label}` : `Why ${label} is protected`}
        aria-pressed={value ? visible : undefined}
        title={value ? `${visible ? "Hide" : "Show"} ${label}` : protectedCopy}
        onClick={() => value ? setVisible(current => !current) : toast.info(protectedCopy)}
      >
        {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
      </Button>
    </span>
  );
}

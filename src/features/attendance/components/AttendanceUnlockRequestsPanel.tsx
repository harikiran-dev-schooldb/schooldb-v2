"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, LockKeyhole, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { refreshTable } from "@/lib/table-event";

type UnlockRequestItem = {
  id: string;
  sessionId: string;
  label: string;
  makerName: string;
  requestNote: string;
  status: string;
  createdAt: string;
};

type Props = {
  onOpenSession: (sessionId: string) => void;
};

export function AttendanceUnlockRequestsPanel({ onOpenSession }: Props) {
  const [items, setItems] = useState<UnlockRequestItem[]>([]);
  const [visible, setVisible] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/attendance/unlock-requests?status=PENDING")
      .then(async (response) => {
        if (!active) return;
        if (response.status === 403 || response.status === 401) {
          setVisible(false);
          return;
        }
        if (!response.ok) return;
        const result = await response.json();
        if (!active) return;
        setItems(Array.isArray(result?.data?.data) ? result.data.data : []);
        setVisible(true);
      })
      .catch(() => {
        // Ignore quietly; history list remains usable.
      });
    return () => {
      active = false;
    };
  }, []);

  async function decide(id: string, decision: "APPROVED" | "REJECTED") {
    try {
      setBusyId(id);
      const response = await fetch(`/api/v1/attendance/unlock-requests/${id}/decide`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        toast.error(result?.message || "Unable to update request.");
        return;
      }
      toast.success(
        decision === "APPROVED"
          ? "Request approved and attendance unlocked."
          : "Unlock request rejected.",
      );
      setItems((prev) => prev.filter((item) => item.id !== id));
      refreshTable("attendance");
    } catch {
      toast.error("Unable to update request.");
    } finally {
      setBusyId(null);
    }
  }

  if (!visible || items.length === 0) return null;

  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <LockKeyhole className="size-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold">Pending unlock approvals</h2>
            <p className="text-xs text-muted-foreground">
              {items.length} teacher request{items.length === 1 ? "" : "s"} awaiting Principal decision
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-2.5">
        {items.map((item) => {
          const busy = busyId === item.id;
          return (
            <div
              key={item.id}
              className="flex flex-col gap-3 rounded-xl border border-border bg-muted/20 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-0.5">
                <button
                  type="button"
                  onClick={() => onOpenSession(item.sessionId)}
                  className="text-left text-sm font-semibold text-foreground hover:text-primary"
                >
                  {item.label}
                </button>
                <p className="text-xs text-muted-foreground">
                  Requested by {item.makerName} ·{" "}
                  {new Date(item.createdAt).toLocaleString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
                {item.requestNote && (
                  <p className="text-xs text-foreground/85">{item.requestNote}</p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => void decide(item.id, "REJECTED")}
                  className="gap-1.5 rounded-lg"
                >
                  <X className="size-3.5" />
                  Reject
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={busy}
                  onClick={() => void decide(item.id, "APPROVED")}
                  className="gap-1.5 rounded-lg"
                >
                  {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
                  Approve &amp; unlock
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

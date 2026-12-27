"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AlertCircle, Loader2, Lock, Send } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type Status =
  | "OPEN"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "WAITING"
  | "RESOLVED"
  | "CLOSED"
  | "REOPENED";
type Result = { success: boolean; message: string };

const statuses: { value: Status; label: string }[] = [
  { value: "OPEN", label: "Open" },
  { value: "ASSIGNED", label: "Assigned" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "WAITING", label: "Waiting" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "CLOSED", label: "Closed" },
  { value: "REOPENED", label: "Reopened" },
];

export function QueryActions({
  ticketId,
  schoolSlug,
  status,
  isParentQuery = false,
}: {
  ticketId: string;
  schoolSlug: string;
  status: Status;
  isParentQuery?: boolean;
}) {
  const router = useRouter();
  const [reply, setReply] = useState("");
  const [visibility, setVisibility] = useState<"PARENT" | "INTERNAL">("INTERNAL");
  const [selectedStatus, setSelectedStatus] = useState(status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function request(path: string, body: object, method: "POST" | "PATCH") {
    const response = await fetch(path, {
      method,
      headers: {
        "Content-Type": "application/json",
        "x-school-slug": schoolSlug,
      },
      body: JSON.stringify(body),
    });
    const result: Result = await response.json();
    if (!response.ok || !result.success)
      throw new Error(result.message || "Could not save the change.");
    router.refresh();
  }

  async function updateStatus(value: Status) {
    setError("");
    setBusy(true);
    try {
      await request(
        `/api/v1/support/tickets/${ticketId}`,
        { status: value },
        "PATCH",
      );
      setSelectedStatus(value);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not update status.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function sendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reply.trim()) return;
    setError("");
    setBusy(true);
    try {
      await request(
        `/api/v1/support/tickets/${ticketId}/messages`,
        {
          body: reply.trim(),
          isInternal: isParentQuery ? visibility === "INTERNAL" : false,
        },
        "POST",
      );
      setReply("");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not send reply.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="queryStatus">Status</Label>
        <Select
          value={selectedStatus}
          disabled={busy}
          onValueChange={(value) => void updateStatus(value as Status)}
        >
          <SelectTrigger id="queryStatus" className="bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {statuses.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {status !== "CLOSED" ? (
        <form onSubmit={sendReply} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="queryReply">Reply</Label>
            <Textarea
              id="queryReply"
              value={reply}
              onChange={(event) => setReply(event.target.value)}
              maxLength={5000}
              rows={4}
              placeholder="Write a clear, helpful reply…"
              className="bg-card"
            />
          </div>
          {isParentQuery && (
            <div className="space-y-2">
              <Label htmlFor="queryReplyVisibility">Message visibility</Label>
              <Select
                value={visibility}
                disabled={busy}
                onValueChange={(value) =>
                  setVisibility(value as "PARENT" | "INTERNAL")
                }
              >
                <SelectTrigger id="queryReplyVisibility" className="bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PARENT">Show to parent</SelectItem>
                  <SelectItem value="INTERNAL">
                    Internal only — school staff
                  </SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs leading-5 text-muted-foreground">
                Parent-visible messages are sent through the parent support
                channel. Internal messages stay inside School Support.
              </p>
            </div>
          )}
          <Button
            type="submit"
            disabled={busy || !reply.trim()}
            className="w-full"
          >
            {busy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : isParentQuery && visibility === "INTERNAL" ? (
              <Lock className="size-4" />
            ) : (
              <Send className="size-4" />
            )}
            {busy
              ? "Sending…"
              : isParentQuery && visibility === "INTERNAL"
                ? "Save internal note"
                : isParentQuery
                  ? "Send to parent"
                  : "Send reply"}
          </Button>
        </form>
      ) : (
        <div className="rounded-xl border border-dashed border-border bg-muted/25 px-4 py-3 text-sm text-muted-foreground">
          Closed queries cannot receive replies.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}

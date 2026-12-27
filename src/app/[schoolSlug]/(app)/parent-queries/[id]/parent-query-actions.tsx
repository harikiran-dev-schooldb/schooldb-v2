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

export function ParentQueryActions({
  ticketId,
  schoolSlug,
  status,
  showNotes = false,
}: {
  ticketId: string;
  schoolSlug: string;
  status: Status;
  showNotes?: boolean;
}) {
  const router = useRouter();
  const [note, setNote] = useState("");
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

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!note.trim()) return;
    setError("");
    setBusy(true);
    try {
      await request(
        `/api/v1/support/tickets/${ticketId}/messages`,
        { body: note.trim(), isInternal: visibility === "INTERNAL" },
        "POST",
      );
      setNote("");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save the message.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (showNotes && status === "CLOSED")
    return (
      <div className="mt-5 rounded-xl border border-dashed border-border bg-muted/25 px-4 py-3 text-sm text-muted-foreground">
        Closed queries cannot receive new messages.
      </div>
    );

  return showNotes ? (
    <form onSubmit={sendMessage} className="mt-5 space-y-4">
      <div className="space-y-2">
        <Label htmlFor="parentQueryNote">Add message</Label>
        <Textarea
          id="parentQueryNote"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={5000}
          rows={3}
          placeholder="Write an internal note or parent update…"
          className="bg-card"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="parentMessageVisibility">Message visibility</Label>
        <Select
          value={visibility}
          disabled={busy}
          onValueChange={(value) =>
            setVisibility(value as "PARENT" | "INTERNAL")
          }
        >
          <SelectTrigger id="parentMessageVisibility" className="bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="INTERNAL">
              Internal only — school staff
            </SelectItem>
            <SelectItem value="PARENT">Show to parent</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs leading-5 text-muted-foreground">
          Choose “Show to parent” only when this message should be sent to the
          parent. Internal notes remain inside School Support.
        </p>
      </div>
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      <Button type="submit" disabled={busy || !note.trim()}>
        {busy ? (
          <Loader2 className="size-4 animate-spin" />
        ) : visibility === "INTERNAL" ? (
          <Lock className="size-4" />
        ) : (
          <Send className="size-4" />
        )}
        {busy
          ? "Saving…"
          : visibility === "PARENT"
            ? "Send to parent"
            : "Save internal note"}
      </Button>
    </form>
  ) : (
    <div className="mt-4 space-y-2">
      <Label htmlFor="parentQueryStatus">Update query status</Label>
      <Select
        value={selectedStatus}
        disabled={busy}
        onValueChange={(value) => void updateStatus(value as Status)}
      >
        <SelectTrigger id="parentQueryStatus" className="bg-card">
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

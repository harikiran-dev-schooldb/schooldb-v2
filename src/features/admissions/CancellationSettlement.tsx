"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export function CancellationSettlement({ cancellationId, schoolSlug, outstandingPaise }: { cancellationId: string; schoolSlug: string; outstandingPaise: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const amount = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(outstandingPaise / 100);
  if (!open) return <Button size="sm" variant="outline" onClick={() => setOpen(true)}>Review waiver</Button>;
  return <form className="min-w-56 space-y-2 rounded-lg border p-3" onSubmit={async event => {
    event.preventDefault();
    if (busy || !confirmed || reason.trim().length < 5) return;
    setBusy(true);
    try {
      const response = await fetch("/api/v1/admissions/cancellations/" + encodeURIComponent(cancellationId) + "/settlement", { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json", "x-school-slug": schoolSlug }, body: JSON.stringify({ reason: reason.trim(), expectedOutstandingPaise: outstandingPaise, confirm: true }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to settle outstanding balance.");
      toast.success("Remaining balance waived. Payments retained.");
      setOpen(false); setReason(""); setConfirmed(false); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Unable to complete waiver."); }
    finally { setBusy(false); }
  }}>
    <p className="text-sm">Waive {amount}. Existing payments and receipts will remain unchanged. This is not a refund.</p>
    <Textarea aria-label="Waiver reason" value={reason} onChange={event => setReason(event.target.value)} required minLength={5} maxLength={500} disabled={busy} placeholder="Required reason for waiver" />
    <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} disabled={busy} required />I approve the remaining balance waiver.</label>
    <div className="flex flex-wrap gap-2"><Button type="submit" size="sm" disabled={busy || !confirmed || reason.trim().length < 5}>Approve waiver</Button><Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => {setOpen(false);setConfirmed(false);setReason("");}}>Cancel</Button></div>
  </form>;
}

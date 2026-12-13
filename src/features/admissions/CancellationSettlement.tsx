"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, LoaderCircle, ReceiptText, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export function CancellationSettlement({ cancellationId, schoolSlug, outstandingPaise }: { cancellationId: string; schoolSlug: string; outstandingPaise: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const amount = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(outstandingPaise / 100);
  function reset() {
    setReason("");
    setConfirmed(false);
  }
  return <Dialog open={open} onOpenChange={value => { if (!value && busy) return; setOpen(value); if (!value) reset(); }}>
    <DialogTrigger asChild><Button size="sm" variant="outline" className="gap-2"><ReceiptText className="size-4" />Review waiver</Button></DialogTrigger>
    <DialogContent className="overflow-hidden p-0 sm:max-w-lg">
      <div className="border-b border-amber-200/70 bg-gradient-to-br from-amber-50 via-white to-orange-50 p-5 pr-12 dark:border-amber-500/20 dark:from-amber-500/10 dark:via-background dark:to-orange-500/5">
        <DialogHeader>
          <div className="mb-2 grid size-11 place-items-center rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300"><AlertTriangle className="size-5" /></div>
          <DialogTitle>Approve balance waiver</DialogTitle>
          <DialogDescription>This records an authorized financial decision. Existing payments and receipts remain unchanged.</DialogDescription>
        </DialogHeader>
      </div>
      <form className="space-y-5 px-5 pb-5" onSubmit={async event => {
    event.preventDefault();
    if (busy || !confirmed || reason.trim().length < 5) return;
    setBusy(true);
    try {
      const response = await fetch("/api/v1/admissions/cancellations/" + encodeURIComponent(cancellationId) + "/settlement", { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json", "x-school-slug": schoolSlug }, body: JSON.stringify({ reason: reason.trim(), expectedOutstandingPaise: outstandingPaise, confirm: true }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to settle outstanding balance.");
      toast.success("Remaining balance waived. Payments retained.");
      setOpen(false); reset(); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Unable to complete waiver."); }
    finally { setBusy(false); }
      }}>
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-border/70 bg-muted/30 p-4">
          <div><p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Balance to waive</p><p className="mt-1 text-2xl font-black tracking-tight">{amount}</p></div>
          <div className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary"><ShieldCheck className="size-5" /></div>
        </div>
        <label className="grid gap-2 text-sm font-semibold">Decision reason
          <Textarea aria-label="Waiver reason" value={reason} onChange={event => setReason(event.target.value)} required minLength={5} maxLength={500} disabled={busy} placeholder="Explain why this balance should be waived" className="min-h-28 bg-background" />
          <span className="text-xs font-normal text-muted-foreground">Required for the audit record · {reason.trim().length}/500</span>
        </label>
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-amber-200/70 bg-amber-50/70 p-4 text-sm dark:border-amber-500/20 dark:bg-amber-500/5">
          <Checkbox checked={confirmed} onCheckedChange={value => setConfirmed(value === true)} disabled={busy} className="mt-0.5" />
          <span><span className="block font-semibold">I approve the remaining balance waiver</span><span className="mt-1 block text-xs leading-5 text-muted-foreground">This is not a refund and cannot alter existing payment receipts.</span></span>
        </label>
        <DialogFooter>
          <Button type="button" variant="ghost" disabled={busy} onClick={() => setOpen(false)}>Cancel</Button>
          <Button type="submit" disabled={busy || !confirmed || reason.trim().length < 5}>{busy ? <LoaderCircle className="animate-spin" /> : <ShieldCheck />}Approve waiver</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}

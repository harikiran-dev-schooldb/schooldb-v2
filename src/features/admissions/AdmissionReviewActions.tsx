"use client";

import { useState } from "react";
import { CheckCircle2, LoaderCircle, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { AdmissionSelect } from "./AdmissionWorkspaceUI";
import { refreshTable } from "@/lib/table-event";

type Status = "SUBMITTED" | "UNDER_REVIEW" | "APPROVED" | "WAITLISTED" | "REJECTED" | "CONVERTED" | "DRAFT";

export function AdmissionReviewActions({ id, status, sections, automaticNumbering, nextAdmissionNo, feePlans=[], admin=false, docsReady=true, ageException=false, approvalBlocked=false }: { id: string; status: Status; sections: { id: string; name: string }[]; automaticNumbering: boolean; nextAdmissionNo: string; feePlans?:{id:string;name:string}[]; admin?:boolean; docsReady?:boolean; ageException?:boolean; approvalBlocked?:boolean }) {
  const router = useRouter();
  const [nextStatus, setNextStatus] = useState<"UNDER_REVIEW" | "APPROVED" | "WAITLISTED" | "REJECTED">(status === "SUBMITTED" ? "UNDER_REVIEW" : "APPROVED");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [admissionNo, setAdmissionNo] = useState(automaticNumbering ? nextAdmissionNo : "");
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? "");
  const [rollNo, setRollNo] = useState("");
  const [feePlanId,setFeePlanId]=useState("");
  const [isRte,setIsRte]=useState(false);
  const [reuseEnabled, setReuseEnabled] = useState(false);
  const [reuseReview, setReuseReview] = useState<{ cancellationId: string; admissionNo: string; studentName: string | null; cancelledAt: string } | null>(null);
  const [reuseReason, setReuseReason] = useState("");
  const [reviewing, setReviewing] = useState(false);

  async function reviewNumber() {
    setReviewing(true); setReuseReview(null);
    try {
      const response = await fetch("/api/v1/admissions/cancellations/reuse-check?" + new URLSearchParams({ admissionNo: admissionNo.trim() }), { cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Number is not eligible.");
      setReuseReview(result.data);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Unable to review number."); }
    finally { setReviewing(false); }
  }

  async function request(url: string, method: string, body: object) {
    setBusy(true);
    try {
      const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!result.success) throw new Error(result.message || "Unable to update the application.");
      toast.success(result.message);
      refreshTable("admissions", "students", "enrollments");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update the application.");
    } finally {
      setBusy(false);
    }
  }

  if (status === "CONVERTED") return <div className="flex items-center gap-2 rounded-xl bg-emerald-500/10 p-3 text-sm font-bold text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="size-4" />Student profile created</div>;

  if (status === "APPROVED" && !admin) return <p className="text-sm text-muted-foreground">An administrator must create the enrollment.</p>;
  if (status === "APPROVED") return <div className="space-y-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-4">
    <div><p className="font-bold text-foreground">Create student & enrollment</p><p className="text-xs text-emerald-700 dark:text-emerald-300">The application is approved. Assign the final admission number and section.</p></div>
    <div className="grid gap-3 sm:grid-cols-3"><div className="space-y-1"><Label>Admission no.</Label><Input value={admissionNo} disabled={automaticNumbering} onChange={(event) => { setAdmissionNo(event.target.value.toUpperCase()); setReuseReview(null); }} placeholder="e.g. 14571" />{automaticNumbering && <p className="text-[11px] text-emerald-700 dark:text-emerald-300">Generated automatically when saved.</p>}</div><div className="space-y-1"><Label>Section</Label><Select value={sectionId} onValueChange={setSectionId}><SelectTrigger><SelectValue placeholder="Select section" /></SelectTrigger><SelectContent>{sections.map((section) => <SelectItem key={section.id} value={section.id}>{section.name}</SelectItem>)}</SelectContent></Select></div><div className="space-y-1"><Label>Roll no. (optional)</Label><Input value={rollNo} onChange={(event) => setRollNo(event.target.value.replace(/\D/g, ""))} inputMode="numeric" /></div></div>
    {!automaticNumbering && <div className="space-y-2 rounded-xl border bg-card p-3"><label className="flex cursor-pointer items-center gap-2 text-sm"><Checkbox checked={reuseEnabled} disabled={busy || reviewing} onCheckedChange={(checked) => { setReuseEnabled(checked === true); setReuseReview(null); setReuseReason(""); }} />Reuse a cancelled admission number (Principal approval)</label>{reuseEnabled && <><p className="text-xs text-muted-foreground">The previous student and all their records remain separate. The number is reassigned only when this application is successfully converted.</p><Button type="button" size="sm" variant="outline" disabled={!admissionNo.trim() || reviewing || busy} onClick={() => void reviewNumber()}>Review previous admission</Button>{reuseReview && <div className="space-y-2 text-sm"><p>Previous admission: {reuseReview.admissionNo} · {reuseReview.studentName ?? "Unnamed student"} · Cancelled {new Date(reuseReview.cancelledAt).toLocaleDateString("en-IN")}</p><Textarea aria-label="Admission number reuse reason" value={reuseReason} onChange={event => setReuseReason(event.target.value)} maxLength={500} placeholder="Reason for approving reuse" /></div>}</>}</div>}
    <label className="block space-y-1 text-sm font-medium">ERP fee plan (optional)<AdmissionSelect label="ERP fee plan" options={[{id:"",name:"Do not assign fees yet"},...feePlans]} value={feePlanId} onChange={setFeePlanId}/></label><label className="flex cursor-pointer items-center gap-2 text-sm"><Checkbox checked={isRte} onCheckedChange={(checked) => setIsRte(checked === true)}/>Confirmed RTE student (fee waiver)</label><p className="text-xs text-muted-foreground">Selecting a fee plan creates unpaid installments in the ERP when enrolling. No payment is recorded.</p>
    <Button disabled={busy || reviewing || !admissionNo || !sectionId || !docsReady || (reuseEnabled && (!reuseReview || reuseReview.admissionNo.toUpperCase() !== admissionNo.trim().toUpperCase() || reuseReason.trim().length < 5))} onClick={() => request(`/api/v1/admissions/${id}/convert`, "POST", { admissionNo, sectionId, rollNo, ...(feePlanId?{feePlanId}:{}), isRte, ...(reuseEnabled && reuseReview ? { reuse: { cancellationId: reuseReview.cancellationId, reason: reuseReason.trim() } } : {}) })} className="w-full bg-emerald-600 hover:bg-emerald-700">{busy ? <LoaderCircle className="animate-spin" /> : <UserPlus />}Create student account</Button>
    <Button variant="ghost" size="sm" disabled={busy} onClick={() => request(`/api/v1/admissions/${id}`, "PATCH", { status: "UNDER_REVIEW", note: "Returned for further review." })}>Return to review</Button>
  </div>;

  return <div className="space-y-3 rounded-2xl border bg-muted/30 p-4">
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_2fr]"><Select value={nextStatus} onValueChange={(value) => setNextStatus(value as typeof nextStatus)}><SelectTrigger className="bg-card"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="UNDER_REVIEW">Under review</SelectItem><SelectItem value="APPROVED" disabled={approvalBlocked||(ageException&&!admin)}>Approve</SelectItem><SelectItem value="WAITLISTED">Waitlist</SelectItem><SelectItem value="REJECTED">Reject</SelectItem></SelectContent></Select><Textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Review note (optional)" className="min-h-10 bg-card" /></div>
    {approvalBlocked&&<p className="text-xs text-muted-foreground">Final approval is restricted by the school approval policy. Move to review or contact an administrator.</p>}
    <Button disabled={busy || (nextStatus==="APPROVED"&&(approvalBlocked||!docsReady||(ageException&&!admin)))} onClick={() => request(`/api/v1/admissions/${id}`, "PATCH", { status: nextStatus, note })}>{busy && <LoaderCircle className="animate-spin" />}Update application</Button>
  </div>;
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FilePenLine } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useSchool } from "@/contexts/school-context";
import { encryptContactChange, normalizeProposedContact, type ContactChangeBinding } from "./change-crypto";

type Field = "phone" | "alternatePhone" | "fatherPhone" | "motherPhone" | "guardianPhone";
type Operation = ContactChangeBinding["operation"];

export function ContactChangeRequestForm({ studentId, field }: { studentId: string; field: Field }) {
  const { school } = useSchool();
  const [open, setOpen] = useState(false);
  const [operation, setOperation] = useState<Operation>("REPLACE");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  const invalidate = useCallback(() => { generation.current++; }, []);
  const close = useCallback(() => { invalidate(); setOpen(false); setValue(""); setReason(""); setBusy(false); }, [invalidate]);
  useEffect(() => {
    const hide = () => { if (document.hidden) close(); };
    window.addEventListener("pagehide", close); document.addEventListener("visibilitychange", hide);
    return () => { invalidate(); window.removeEventListener("pagehide", close); document.removeEventListener("visibilitychange", hide); };
  }, [close, invalidate]);
  async function submit() {
    if (busy || document.hidden) return;
    const current = ++generation.current;
    setBusy(true);
    try {
      const proposed = normalizeProposedContact(operation, value);
      const bootstrapResponse = await fetch(`/api/v1/contact-changes?studentId=${encodeURIComponent(studentId)}`, { cache: "no-store", headers: { "x-school-slug": school.slug } });
      const bootstrapBody = await bootstrapResponse.json();
      if (!bootstrapResponse.ok) throw new Error(bootstrapBody.message || "Protected change setup failed.");
      const setup = bootstrapBody.data as { schoolId: string; studentId: string; expectedRecordUpdatedAt: string; devices: Array<{ id: string; publicKeyJwk: JsonWebKey }> };
      if (setup.schoolId !== school.id || setup.studentId !== studentId) throw new Error("Contact change scope changed. Reopen the form.");
      const requestId = crypto.randomUUID();
      const envelopes = await Promise.all(setup.devices.map(async device => {
        const binding: ContactChangeBinding = { requestId, schoolId: setup.schoolId, studentId, field, operation, expectedRecordUpdatedAt: setup.expectedRecordUpdatedAt, deviceId: device.id };
        const encrypted = await encryptContactChange({ publicKeyJwk: device.publicKeyJwk, binding, value: proposed });
        return { deviceId: device.id, ...encrypted };
      }));
      if (current !== generation.current || document.hidden) return;
      const response = await fetch("/api/v1/contact-changes", { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json", "x-school-slug": school.slug }, body: JSON.stringify({ action: "request", input: [{ id: requestId, studentId, field, operation, reason: reason.trim(), expectedRecordUpdatedAt: setup.expectedRecordUpdatedAt, envelopes }] }) });
      const body = await response.json();
      if (current !== generation.current || document.hidden) return;
      if (!response.ok) throw new Error(body.message || "Protected change request failed.");
      close(); toast.success("Encrypted contact change sent for Principal approval.");
    } catch (error) { if (current === generation.current && !document.hidden) toast.error(error instanceof Error ? error.message : "Protected change request failed."); }
    finally { if (current === generation.current) setBusy(false); }
  }
  if (!open) return <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(true)}><FilePenLine className="size-3.5"/>Request change</Button>;
  return <div className="space-y-2 rounded-lg border bg-muted/20 p-2"><select className="min-h-9 w-full rounded-md border bg-card px-2 text-xs" value={operation} onChange={event => setOperation(event.target.value as Operation)}><option value="ADD">Add missing contact</option><option value="CORRECT">Correct contact</option><option value="REPLACE">Replace contact</option><option value="REMOVE">Remove contact</option></select>{operation !== "REMOVE" ? <input className="min-h-9 w-full rounded-md border bg-card px-2 text-xs" inputMode="tel" autoComplete="off" placeholder="Complete new contact number" value={value} onChange={event => setValue(event.target.value.slice(0, 30))}/> : null}<textarea className="min-h-16 w-full rounded-md border bg-card p-2 text-xs" placeholder="Mandatory reason (at least 10 characters)" maxLength={1000} value={reason} onChange={event => setReason(event.target.value)}/><div className="flex gap-2"><Button type="button" size="sm" disabled={busy || reason.trim().length < 10 || (operation !== "REMOVE" && !value.trim())} onClick={() => void submit()}>Send for approval</Button><Button type="button" size="sm" variant="ghost" disabled={busy} onClick={close}>Cancel</Button></div></div>;
}

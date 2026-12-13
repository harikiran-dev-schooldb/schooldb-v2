"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CONCERN_CATEGORIES, CONCERN_STATUSES } from "../../confidential-care-policy";
import { toast } from "sonner";

type Concern = { id: string; category: string; observation: string; status: string; followUpDate: string | null; actionNote: string | null; createdAt: string };
const label = (value: string) => value.replaceAll("_", " ").toLowerCase().replace(/^./, letter => letter.toUpperCase());

export function ConfidentialStudentCare({ studentId, schoolSlug, canReview, active }: { studentId: string; schoolSlug: string; canReview: boolean; active: boolean }) {
  const [category, setCategory] = useState<string>("ATTENDANCE");
  const [observation, setObservation] = useState("");
  const [rows, setRows] = useState<Concern[]>([]);
  const [audit, setAudit] = useState<{ id: string; actorName: string; actorRole: string; action: string; createdAt: string }[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(canReview);
  const [error, setError] = useState("");
  const url = "/api/v1/students/" + encodeURIComponent(studentId) + "/care";
  const load = useCallback(async (signal?: AbortSignal) => {
    if (!canReview) return;
    try {
      setLoading(true); setError("");
      const response = await fetch(url, { cache: "no-store", signal, headers: { "x-school-slug": schoolSlug } });
      const result = await response.json();
      if (signal?.aborted) return;
      if (!response.ok || !result.success) throw new Error("Unable to load confidential records.");
      setRows(result.data.concerns); setAudit(result.data.audit ?? []); setHasMore(Boolean(result.data.hasMore));
    } catch {
      if (!signal?.aborted) { setRows([]); setAudit([]); setError("Unable to load confidential records. Try again."); }
    } finally { if (!signal?.aborted) setLoading(false); }
  }, [canReview, schoolSlug, url]);
  useEffect(() => {
    if (!canReview) return;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => { void load(controller.signal); }, 0);
    return () => { window.clearTimeout(timeoutId); controller.abort(); };
  }, [canReview, load]);
  async function save(method: "POST" | "PATCH", data: Record<string, unknown>) {
    if (busy) return false;
    setBusy(true);
    try {
      const response = await fetch(url, { method, headers: { "Content-Type": "application/json", "x-school-slug": schoolSlug }, body: JSON.stringify(data), cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error("Unable to save confidential record.");
      toast.success(method === "POST" ? "Concern submitted privately." : "Follow-up saved.");
      if (canReview) await load();
      return true;
    } catch { toast.error("Unable to save. Check permissions and try again."); return false; }
    finally { setBusy(false); }
  }
  return <div className="space-y-4 print:hidden">
    {active && <form className="premium-card space-y-3 rounded-xl p-4" onSubmit={async event => {
      event.preventDefault();
      if (await save("POST", { category, observation: observation.trim() })) setObservation("");
    }}>
      <h3 className="font-semibold">Report a concern</h3>
      <p className="text-sm text-muted-foreground">Describe observed facts and support needed. Avoid diagnoses, private contact numbers, identity documents and unnecessary family details. Only the designated Principal and authorized Super Admin may review submissions.</p>
      <Select value={category} onValueChange={setCategory} disabled={busy}><SelectTrigger aria-label="Concern category"><SelectValue /></SelectTrigger><SelectContent>{CONCERN_CATEGORIES.map(item => <SelectItem key={item} value={item}>{label(item)}</SelectItem>)}</SelectContent></Select>
      <Textarea aria-label="Observation" value={observation} onChange={event => setObservation(event.target.value)} minLength={3} maxLength={1000} required disabled={busy} placeholder="Observed facts and support requested" />
      <Button type="submit" disabled={busy || observation.trim().length < 3}>Submit privately</Button>
    </form>}
    {canReview && <section className="space-y-3">
      <div className="flex items-center justify-between"><h3 className="font-semibold">Confidential care history</h3><Button variant="outline" size="sm" disabled={loading || busy} onClick={() => void load()}>Refresh</Button></div>
      {loading ? <p role="status">Loading confidential records…</p> : error ? <p role="alert">{error}</p> : !rows.length ? <p className="text-sm text-muted-foreground">No concerns recorded.</p> : rows.map(row => <ConcernEditor key={row.id + row.status + row.actionNote + row.followUpDate} row={row} busy={busy} save={data => save("PATCH", data)} />)}
      {hasMore && <p className="text-sm text-muted-foreground">Showing latest 100 concerns; older records are retained.</p>}
      {!error && !loading && <details className="premium-card rounded-xl p-4"><summary className="cursor-pointer font-semibold">Recent private access history</summary><div className="mt-2 space-y-2">{audit.map(entry => <p key={entry.id} className="text-sm">{entry.actorName} · {label(entry.action)} · {new Date(entry.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</p>)}</div></details>}
    </section>}
  </div>;
}

function ConcernEditor({ row, busy, save }: { row: Concern; busy: boolean; save: (data: Record<string, unknown>) => Promise<boolean> }) {
  const [status, setStatus] = useState(row.status);
  const [date, setDate] = useState(row.followUpDate?.slice(0, 10) ?? "");
  const [note, setNote] = useState(row.actionNote ?? "");
  return <form className="premium-card space-y-3 rounded-xl p-4" onSubmit={event => {
    event.preventDefault(); void save({ concernId: row.id, status, followUpDate: date || null, actionNote: note.trim() });
  }}>
    <div className="flex flex-wrap justify-between gap-2"><strong>{label(row.category)} · {label(row.status)}</strong><span className="text-xs text-muted-foreground">{new Date(row.createdAt).toLocaleDateString("en-IN")}</span></div>
    <p className="whitespace-pre-wrap break-words text-sm">{row.observation}</p>
    <Select value={status} onValueChange={setStatus} disabled={busy}><SelectTrigger aria-label="Care status"><SelectValue /></SelectTrigger><SelectContent>{CONCERN_STATUSES.map(item => <SelectItem key={item} value={item}>{label(item)}</SelectItem>)}</SelectContent></Select>
    <label className="block text-sm">Follow-up date<Input aria-label="Follow-up date" type="date" value={date} onChange={event => setDate(event.target.value)} required={status === "FOLLOW_UP"} disabled={busy} /></label>
    <Textarea aria-label="Action taken" value={note} onChange={event => setNote(event.target.value)} maxLength={1000} required minLength={3} disabled={busy} placeholder="Action taken and support plan" />
    <Button type="submit" disabled={busy || note.trim().length < 3 || (status === "FOLLOW_UP" && !date)}>Save follow-up</Button>
  </form>;
}

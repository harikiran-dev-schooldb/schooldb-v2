"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSchool } from "@/contexts/school-context";
import { contactDeliveryBindingDigest, decryptContactDelivery, exportContactRecipientPublicKey, generateContactRecipientKeyPair, type ContactDeliveryBinding } from "./delivery-crypto";
import { ContactChangeRequestForm } from "./ContactChangeRequestForm";

type Scope = "ASSIGNED_CLASSES" | "SELECTED" | "SCHOOL_WIDE";
type Selection = { scope: Scope; classIds: string[]; sectionIds: string[] };
type ClassRow = { id: string; name: string; sections: { id: string; name: string }[] };
type RequestRow = Selection & { id: string; name: string; role: string; designation: string | null; purpose: string; status: string; createdAt: string };
type Grant = Selection & { id: string; name: string; role: string; state: string; expiresAt: string | null };
type Event = { id: string; actorName: string; actorRole: string; studentId: string | null; classId: string | null; sectionId: string | null; field: string | null; reason: string | null; action: string; decisionCode: string; createdAt: string; sessionFingerprint: string | null; deviceFingerprint: string | null };
type StaffAccess = { id: string; name: string; role: string; enabled: boolean; canRequest: boolean };
type Workspace = { staffPage?: { page: number; search: string; hasMore: boolean }; requestsEnabled: boolean; staff: StaffAccess[]; enabled: true; isPrincipal: boolean; role: string; schoolId: string; requests: RequestRow[]; grants: Grant[]; classes: ClassRow[]; events: Event[]; alerts: { actor: string; type: string; count: number }[]; refreshedAt: string };
const control = "min-h-10 w-full appearance-none rounded-lg border border-input bg-card px-3 pr-9 py-2 text-sm text-foreground";
const formatTime = (value: string) => new Date(value).toLocaleString();
const expiryLabel = (value: string | null) => value === null ? "Never expires" : "Expires " + formatTime(value);
const scopeText = (scope: Scope) => scope === "ASSIGNED_CLASSES" ? "Current assigned classes" : scope === "SCHOOL_WIDE" ? "School-wide" : "Selected classes / sections";

async function contactRequest<T>(schoolSlug: string, body?: unknown, signal?: AbortSignal, staffQuery?: { page: number; search: string }): Promise<T | null> {
  const query = !body && staffQuery ? "?" + new URLSearchParams({ staffPage: String(staffQuery.page), staffSearch: staffQuery.search }) : "";
  const response = await fetch("/api/v1/contact-access" + query, {
    method: body ? "POST" : "GET",
    headers: { "x-school-slug": schoolSlug, ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: "no-store", signal,
  });
  if (!body && response.status === 404) return null;
  const payload = await response.json();
  if (!response.ok || !payload.success) throw new Error(typeof payload.message === "string" ? payload.message : "Contact access unavailable.");
  return payload.data as T;
}

function ScopePicker({ teacher, selection, classes, onChange }: { teacher: boolean; selection: Selection; classes: ClassRow[]; onChange: (selection: Selection) => void }) {
  if (teacher) return <p className="rounded-lg bg-muted p-2 text-sm">Current assigned classes and sections only. Reassignment updates effective scope.</p>;
  return <div className="space-y-2">
    <label className="block text-sm font-medium">Access scope
      <select className={control} value={selection.scope} onChange={e => onChange({ scope: e.target.value as Scope, classIds: [], sectionIds: [] })}>
        <option value="SELECTED">Selected classes / sections</option><option value="SCHOOL_WIDE">Entire school (explicit approval)</option>
      </select>
    </label>
    {selection.scope === "SCHOOL_WIDE" && <p className="rounded-lg border border-amber-500/40 p-2 text-sm">School-wide access includes unrelated classes. Approve only when justified.</p>}
    {selection.scope === "SELECTED" && <div className="max-h-52 space-y-2 overflow-y-auto rounded-lg border p-3">
      {classes.length === 0 && <p className="text-sm text-muted-foreground">No active classes found.</p>}
      {classes.map(c => <fieldset key={c.id} className="space-y-1">
        <legend className="text-xs text-muted-foreground">{c.name}</legend>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selection.classIds.includes(c.id)} onChange={e => onChange({ ...selection, classIds: e.target.checked ? [...selection.classIds,c.id] : selection.classIds.filter(id => id !== c.id) })}/> All sections of {c.name}</label>
        <div className="flex flex-wrap gap-3 pl-3">{c.sections.map(s => <label key={s.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selection.sectionIds.includes(s.id)} onChange={e => onChange({ ...selection, sectionIds: e.target.checked ? [...selection.sectionIds,s.id] : selection.sectionIds.filter(id => id !== s.id) })}/>{s.name}</label>)}</div>
      </fieldset>)}
    </div>}
  </div>;
}

function ApprovalRow({ request, classes, busy, onAction }: { request: RequestRow; classes: ClassRow[]; busy: boolean; onAction: (body: unknown) => Promise<void> }) {
  const [selection, setSelection] = useState<Selection>({ scope: request.scope, classIds: request.classIds, sectionIds: request.sectionIds });
  const [duration, setDuration] = useState("never");
  const [custom, setCustom] = useState("");
  const [expiryError, setExpiryError] = useState("");
  const approve = () => {
    setExpiryError("");
    if (duration === "never") {
      void onAction({ action: "approve", id: request.id, input: { ...selection, expiresAt: null } });
      return;
    }
    const now = Date.now();
    const date = duration === "custom" ? new Date(custom) : new Date(now + Number(duration) * 3600000);
    const timestamp = date.getTime();
    if (!Number.isFinite(timestamp) || timestamp <= now || timestamp - now > 365 * 24 * 3600000) {
      setExpiryError("Choose an expiry within the next 365 days.");
      return;
    }
    void onAction({ action: "approve", id: request.id, input: { ...selection, expiresAt: date.toISOString() } });
  };
  return <article className="space-y-3 rounded-xl border p-3">
    <div className="flex flex-wrap justify-between gap-2"><div><p className="font-semibold">{request.name}</p><p className="text-xs text-muted-foreground">{request.designation || request.role} · {formatTime(request.createdAt)}</p></div><span className="text-xs font-medium text-muted-foreground">{request.status}</span></div>
    <p className="whitespace-pre-wrap break-words text-sm">{request.purpose}</p>
    <p className="text-xs text-muted-foreground">Requested: {scopeText(request.scope)}</p>
    <ScopePicker teacher={request.role === "TEACHER"} classes={classes} selection={selection} onChange={setSelection}/>
    <label className="block text-sm font-medium">Permission expiry<select className={control} value={duration} onChange={e => { setDuration(e.target.value); setExpiryError(""); }}><option value="never">Never expires (until revoked)</option><option value="1">1 hour</option><option value="24">1 day</option><option value="168">7 days</option><option value="custom">Custom date/time</option></select></label>
    {duration === "never" && <p className="text-xs text-muted-foreground">Permission remains active until revoked. Account, class scope and viewing-reason checks still apply.</p>}
    {duration === "custom" && <input aria-label="Custom expiry" type="datetime-local" className={control} value={custom} onChange={e => { setCustom(e.target.value); setExpiryError(""); }}/>}
    {expiryError && <p role="alert" className="text-xs text-destructive">{expiryError}</p>}
    <div className="flex flex-wrap gap-2"><Button size="sm" disabled={busy || (selection.scope === "SELECTED" && !selection.classIds.length && !selection.sectionIds.length) || (duration === "custom" && (!custom || !Number.isFinite(Date.parse(custom))))} onClick={approve}>Approve</Button><Button variant="outline" size="sm" disabled={busy} onClick={() => void onAction({ action: "reject", id: request.id })}>Reject</Button></div>
  </article>;
}

export function ContactAccessWorkspace({
  initialTab = "inbox",
  embedded = false,
}: {
  initialTab?: "inbox" | "grants" | "activity";
  embedded?: boolean;
} = {}) {
  const { school, membership } = useSchool();
  return (
    <ContactAccessWorkspaceContent
      key={school.id + ":" + membership.id + ":" + initialTab}
      initialTab={initialTab}
      embedded={embedded}
    />
  );
}

function ContactAccessWorkspaceContent({
  initialTab,
  embedded,
}: {
  initialTab: "inbox" | "grants" | "activity";
  embedded: boolean;
}) {
  const { school, membership, role } = useSchool();
  const [data, setData] = useState<Workspace | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDisableStaff, setConfirmDisableStaff] = useState<{ id: string; name: string } | null>(null);
  const [tab, setTab] = useState<"inbox"|"grants"|"activity">(initialTab);
  const [purpose, setPurpose] = useState("");
  const [staffSearch, setStaffSearch] = useState("");
  const [staffFilter, setStaffFilter] = useState("");
  const [staffPage, setStaffPage] = useState(0);
  const [selection, setSelection] = useState<Selection>({ scope: role === "TEACHER" ? "ASSIGNED_CLASSES" : "SELECTED", classIds: [], sectionIds: [] });
  const scopeKey = JSON.stringify([school.slug, membership.id, staffPage, staffFilter]);
  const currentScope = useRef(scopeKey);
  useEffect(() => { currentScope.current = scopeKey; }, [scopeKey]);
  const refresh = useCallback(async (signal?: AbortSignal) => {
    try { const next = await contactRequest<Workspace>(school.slug, undefined, signal, { page: staffPage, search: staffFilter }); if (!signal?.aborted && currentScope.current === scopeKey) { setData(next?.schoolId === school.id ? next : null); setError(""); } }
    catch (e) { if (!signal?.aborted && currentScope.current === scopeKey) setError(e instanceof Error ? e.message : "Unable to load contact access."); }
  }, [school.slug, school.id, scopeKey, staffPage, staffFilter]);
  useEffect(() => {
    const controller = new AbortController();
    void contactRequest<Workspace>(school.slug, undefined, controller.signal, { page: staffPage, search: staffFilter }).then(next => {
      if (!controller.signal.aborted && currentScope.current === scopeKey) {
        setData(next?.schoolId === school.id ? next : null);
        setError("");
      }
    }).catch((e: unknown) => {
      if (!controller.signal.aborted && currentScope.current === scopeKey) setError(e instanceof Error ? e.message : "Unable to load contact access.");
    });
    return () => controller.abort();
  }, [school.slug, school.id, scopeKey, staffPage, staffFilter]);
  async function action(body: unknown) {
    setBusy(true); setError("");
    try { await contactRequest(school.slug, body); if (currentScope.current === scopeKey) await refresh(); }
    catch (e) { if (currentScope.current === scopeKey) setError(e instanceof Error ? e.message : "Action failed."); }
    finally { if (currentScope.current === scopeKey) setBusy(false); }
  }
  if (!data || data.schoolId !== school.id) return error ? <Card><CardContent className="space-y-3 p-4"><p role="alert" className="text-sm text-destructive">{error}</p><Button variant="outline" onClick={() => void refresh()}>Retry contact access</Button></CardContent></Card> : null;
  const staffReady = data.staffPage ? data.staffPage.page === staffPage && data.staffPage.search === staffFilter : staffPage === 0 && !staffFilter;
  const pending = data.requests.filter(r => r.status === "PENDING");
  const active = data.grants.filter(g => g.state === "ACTIVE");
  return <Card className={embedded ? "rounded-2xl border-border/70 bg-card shadow-sm" : "rounded-2xl border bg-card"}>
    <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2"><div><CardTitle className="flex items-center gap-2 text-lg"><ShieldCheck className="size-5 text-primary"/> {embedded ? "Staff access requests & permissions" : "Contact privacy centre"}</CardTitle><p className="text-xs text-muted-foreground">{embedded ? "Approve scoped requests, toggle teacher/staff access, or revoke anytime." : "School-scoped access control"} · {formatTime(data.refreshedAt)}</p></div><Button variant="outline" size="sm" onClick={() => void refresh()}>Refresh</Button></CardHeader>
    <CardContent className="space-y-4">
      <div className="grid grid-cols-3 gap-2">{[["Pending",pending.length],["Active grants",active.length],["Privacy alerts",data.alerts.length]].map(([label,count]) => <div key={label} className="rounded-xl border bg-muted/30 p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="text-xl font-semibold tabular-nums">{count}</p></div>)}</div>
      {error && <p role="alert" className="rounded-lg border border-destructive/40 p-2 text-sm text-destructive">{error}</p>}
      {data.isPrincipal ? <>
        <div className="flex flex-wrap gap-2">{(["inbox","grants","activity"] as const).map(t => <Button key={t} variant={tab===t?"default":"outline"} size="sm" onClick={() => setTab(t)}>{t==="inbox"?"Approval inbox":t==="grants"?"Staff permissions":"Contact activity"}</Button>)}</div>
        {tab === "inbox" && <div className="grid gap-3 lg:grid-cols-2">{pending.length ? pending.map(r => <ApprovalRow key={r.id} request={r} classes={data.classes} busy={busy} onAction={action}/>) : <p className="text-sm text-muted-foreground">No pending contact access requests.</p>}</div>}
        {tab === "grants" && <div className="space-y-2"><div className="space-y-2 rounded-xl border p-3"><p className="font-medium">Staff contact access</p><p className="text-xs text-muted-foreground">Turning off access revokes current grants and rejects pending requests. Turning it on only permits a new request.</p><form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();setStaffPage(0);setStaffFilter(staffSearch.trim());}}><input className={control} aria-label="Find staff" placeholder="Search all staff by name or role" value={staffSearch} onChange={e=>setStaffSearch(e.target.value.slice(0,100))}/><Button size="sm" type="submit" disabled={busy}>Search</Button></form>{!staffReady && <p role="status" className="text-xs text-muted-foreground">Loading staff page…</p>}{staffReady && data.staff.length === 0 && <p className="text-xs text-muted-foreground">No eligible staff on this page.</p>}{(staffReady ? data.staff : []).map(s=><div key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 last:border-b-0"><span className="text-sm">{s.name} · {s.role}</span><Button size="sm" variant="outline" disabled={busy||(!s.enabled&&!s.canRequest)} onClick={()=>{if(!s.enabled){void action({action:"staff-access",input:{membershipId:s.id,enabled:true}});}else{setConfirmDisableStaff({id:s.id,name:s.name});}}}>{s.enabled?"Turn off":"Allow new requests"}</Button></div>)}<div className="flex flex-wrap items-center gap-2"><Button size="sm" variant="outline" disabled={busy || !staffReady || staffPage===0} onClick={()=>setStaffPage(p=>p-1)}>Previous</Button><span className="text-xs text-muted-foreground">Page {staffPage+1}</span><Button size="sm" variant="outline" disabled={busy || !staffReady || !data.staffPage?.hasMore || staffPage>=10000} onClick={()=>setStaffPage(p=>p+1)}>Next</Button></div></div>{data.grants.length ? data.grants.map(g => <article className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3" key={g.id}><div><p className="font-medium">{g.name} · {g.role}</p><p className="text-xs text-muted-foreground">{scopeText(g.scope)} · {g.state} · {expiryLabel(g.expiresAt)}</p></div>{g.state === "ACTIVE" && <Button size="sm" variant="outline" disabled={busy} onClick={() => void action({ action: "revoke", id: g.id })}>Revoke / turn off</Button>}</article>) : <p className="text-sm text-muted-foreground">No grants.</p>}</div>}
        {tab === "activity" && <div className="space-y-3">
          {data.alerts.map((a,i) => <p key={i} className="rounded-lg border border-amber-500/40 p-2 text-sm">{a.type.replaceAll("_"," ")} · {a.actor} · {a.count} in the past hour</p>)}
          {data.events.length ? data.events.map(e => <article key={e.id} className="space-y-1 rounded-lg border p-3 text-xs"><p className="font-semibold text-sm">{e.actorName} · {e.action}</p><p>{e.actorRole} · {formatTime(e.createdAt)} · {e.decisionCode}</p><p className="break-all text-muted-foreground">{e.studentId ? "Student: "+e.studentId : ""} {e.classId ? "Class: "+e.classId : ""} {e.sectionId ? "Section: "+e.sectionId : ""} {e.field || ""} {e.reason || ""}</p><p className="break-all text-muted-foreground">Session: {e.sessionFingerprint || "Unavailable"} · Device hint: {e.deviceFingerprint || "Unavailable"}</p></article>) : <p className="text-sm text-muted-foreground">No activity recorded.</p>}
        </div>}
      </> : <div className="space-y-4">
        {data.requests.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Your requests</p>
            {data.requests.map(r => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/20 p-3 text-sm">
                <div>
                  <p className="font-semibold">{scopeText(r.scope)}</p>
                  <p className="text-xs text-muted-foreground">{formatTime(r.createdAt)}</p>
                </div>
                <span className={
                  r.status === "APPROVED"
                    ? "rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                    : r.status === "REJECTED"
                      ? "rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:text-rose-300"
                      : "rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300"
                }>
                  {r.status === "PENDING" ? "Waiting for Principal" : r.status === "APPROVED" ? "Approved" : "Rejected"}
                </span>
              </div>
            ))}
          </div>
        )}
        {data.grants.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Your active access</p>
            {data.grants.map(g => (
              <div key={g.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.04] p-3 text-sm">
                <div>
                  <p className="font-semibold">{scopeText(g.scope)}</p>
                  <p className="text-xs text-muted-foreground">{expiryLabel(g.expiresAt)}</p>
                </div>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  {g.state === "ACTIVE" ? "Active" : g.state}
                </span>
              </div>
            ))}
          </div>
        )}
        {!data.requestsEnabled && (
          <div className="rounded-xl border border-dashed bg-muted/20 p-4 text-sm text-muted-foreground">
            The Principal has turned off contact access requests for this account. Ask your Principal if you need access.
          </div>
        )}
        {data.requestsEnabled && !pending.length && !active.length && (
          <div className="space-y-3 rounded-xl border bg-muted/15 p-4">
            <div>
              <p className="text-sm font-semibold">Need student contact numbers?</p>
              <p className="text-xs text-muted-foreground">Send a quick request to the Principal. Most requests take under 10 seconds.</p>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Quick reason</p>
              <div className="flex flex-wrap gap-1.5">
                {["Attendance follow-up", "Parent meeting call", "Emergency contact check", "Office records update"].map(preset => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPurpose(preset)}
                    className={purpose === preset
                      ? "rounded-full border border-primary bg-primary/10 px-3 py-1 text-xs font-semibold text-primary"
                      : "rounded-full border bg-background px-3 py-1 text-xs font-medium text-muted-foreground hover:border-primary/40 hover:text-foreground"}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
            <label className="block text-sm font-medium">Reason for requesting access
              <textarea className={control} maxLength={500} value={purpose} onChange={e => setPurpose(e.target.value)} placeholder="Explain briefly why you need contact access."/>
            </label>
            <ScopePicker teacher={data.role==="TEACHER"} classes={data.classes} selection={selection} onChange={setSelection}/>
            <Button disabled={busy || purpose.trim().length<3 || (selection.scope==="SELECTED"&&!selection.classIds.length&&!selection.sectionIds.length)} onClick={() => void action({ action:"request", input:{...selection,purpose:purpose.trim()} })}>
              Send Request to Principal
            </Button>
          </div>
        )}
      </div>}
    </CardContent>
    <ConfirmDialog
      open={Boolean(confirmDisableStaff)}
      onOpenChange={(open) => { if (!open) setConfirmDisableStaff(null); }}
      title="Turn off contact access?"
      description={`Turn off contact access and revoke any active grants for ${confirmDisableStaff?.name ?? "this staff member"}.`}
      confirmLabel="Turn off access"
      tone="destructive"
      pending={busy}
      onConfirm={() => {
        const target = confirmDisableStaff;
        setConfirmDisableStaff(null);
        if (target) void action({ action: "staff-access", input: { membershipId: target.id, enabled: false } });
      }}
    />
  </Card>;
}

const fields = [["phone","Primary contact"],["alternatePhone","Alternate contact"],["fatherPhone","Father"],["motherPhone","Mother"],["guardianPhone","Guardian"]] as const;
function RevealField({ studentId, field, label, claimReveal }: { studentId: string; field: typeof fields[number][0]; label: string; claimReveal: (clear: () => void) => void }) {
  const { school } = useSchool();
  const [reason,setReason]=useState("");
  const [phone,setPhone]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const controller=useRef<AbortController|null>(null);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const clear=useCallback(() => {controller.current?.abort();controller.current=null;if(timer.current)clearTimeout(timer.current);timer.current=null;setPhone("");setBusy(false);},[]);
  useEffect(() => { const visibility=()=>{if(document.hidden)clear();};window.addEventListener("blur",clear);window.addEventListener("pagehide",clear);document.addEventListener("visibilitychange",visibility);return()=>{controller.current?.abort();if(timer.current)clearTimeout(timer.current);window.removeEventListener("blur",clear);window.removeEventListener("pagehide",clear);document.removeEventListener("visibilitychange",visibility);};},[clear]);
  async function reveal() {
    claimReveal(clear); const abort=new AbortController(); controller.current=abort; setBusy(true); setError(""); const startedAt=performance.now();
    try {
      const pair=await generateContactRecipientKeyPair();
      const identity=await exportContactRecipientPublicKey(pair.publicKey);
      const requestResponse=await fetch("/api/v1/contact-delivery",{method:"POST",cache:"no-store",signal:abort.signal,headers:{"Content-Type":"application/json","x-school-slug":school.slug},body:JSON.stringify({action:"request",input:{studentId,field,reason,publicKeyJwk:identity.jwk,publicKeyFingerprint:identity.fingerprint}})});
      if(requestResponse.status===404){
        const data=await contactRequest<{phone:string;hideAfterSeconds:number}>(school.slug,{action:"reveal",input:{studentId,field,reason}},abort.signal);
        if(!abort.signal.aborted&&data){const remainingMs=Number.isInteger(data.hideAfterSeconds)&&data.hideAfterSeconds>0?Math.min(30,data.hideAfterSeconds)*1000-(performance.now()-startedAt):0;if(remainingMs<=0||document.hidden||!document.hasFocus()){clear();return;}setPhone(data.phone);timer.current=setTimeout(clear,remainingMs);}
        return;
      }
      const requested=await requestResponse.json();
      if(!requestResponse.ok)throw new Error(requested.message||"Encrypted contact request failed.");
      const requestId=requested.data.requestId as string;
      const requestExpiresAt=new Date(requested.data.expiresAt).getTime();
      let delivery:{binding:ContactDeliveryBinding;wrappedKey:string;ciphertext:string;nonce:string;bindingDigest:string}|null=null;
      while(!abort.signal.aborted&&Date.now()<requestExpiresAt){
        await new Promise<void>((resolve,reject)=>{const handle=setTimeout(resolve,1000);abort.signal.addEventListener("abort",()=>{clearTimeout(handle);reject(new DOMException("Aborted","AbortError"));},{once:true});});
        const response=await fetch(`/api/v1/contact-delivery?id=${encodeURIComponent(requestId)}`,{cache:"no-store",signal:abort.signal,headers:{"x-school-slug":school.slug}});
        if(response.status===404)continue;
        const body=await response.json();
        if(!response.ok)throw new Error(body.message||"Encrypted contact delivery failed.");
        delivery=body.data;break;
      }
      if(!delivery)throw new Error("The Principal did not deliver this field before the request expired.");
      if(delivery.binding.schoolId!==school.id||delivery.binding.studentId!==studentId||delivery.binding.field!==field||delivery.binding.requestId!==requestId)throw new Error("Encrypted contact delivery binding mismatch.");
      if(await contactDeliveryBindingDigest(delivery.binding)!==delivery.bindingDigest)throw new Error("Encrypted contact delivery binding mismatch.");
      const value=await decryptContactDelivery({privateKey:pair.privateKey,binding:delivery.binding,wrappedKey:delivery.wrappedKey,ciphertext:delivery.ciphertext,nonce:delivery.nonce});
      const remainingMs=Math.min(30_000,new Date(delivery.binding.expiresAt).getTime()-Date.now());
      if(abort.signal.aborted||remainingMs<=0||document.hidden||!document.hasFocus()){if(controller.current===abort)clear();return;}
      setPhone(value);timer.current=setTimeout(clear,remainingMs);
    }catch(e){if(!abort.signal.aborted)setError(e instanceof Error?e.message:"Contact unavailable.");}finally{if(!abort.signal.aborted)setBusy(false);}
  }
  return <div className={phone ? "space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.04] p-3" : "space-y-2 rounded-xl border bg-card p-3"}>
    <div className="flex items-center justify-between gap-2">
      <p className="text-sm font-semibold">{label}</p>
      <span className={phone ? "rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300" : "rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground"}>
        {phone ? "Revealed · 30s" : "Locked"}
      </span>
    </div>
    <div className="flex items-center justify-between gap-2"><span className="font-mono text-sm font-semibold tracking-wide" aria-live="polite">{phone||"•••• ••••••"}</span><Button size="sm" variant={phone?"secondary":"outline"} aria-label={phone?"Hide "+label:"Reveal "+label} disabled={busy||(!phone&&!reason)} onClick={()=>phone?clear():void reveal()}>{phone?<EyeOff className="size-4"/>:<Eye className="size-4"/>}{phone?"Hide":busy?"Requesting…":"Reveal"}</Button></div>
    <select aria-label={"Viewing reason for "+label} className={control} value={reason} onChange={e=>{clear();setReason(e.target.value);}}><option value="">1. Choose viewing reason</option><option value="ATTENDANCE">Attendance</option><option value="EMERGENCY">Emergency</option><option value="PARENT_MEETING">Parent meeting</option><option value="OTHER">Other</option></select>
    <ContactChangeRequestForm studentId={studentId} field={field}/>
    {error&&<p role="alert" className="text-xs text-destructive">{error}</p>}
  </div>;
}
export function ProtectedStudentContacts({ studentId }: { studentId: string }) {
  const {school,membership}=useSchool();
  const previousReveal = useRef<(() => void) | null>(null);
  const claimReveal = useCallback((clear: () => void) => { previousReveal.current?.(); previousReveal.current = clear; }, []);
  return <Card className="rounded-2xl"><CardHeader><CardTitle className="text-base">Protected parent contacts</CardTitle><p className="text-xs text-muted-foreground">Principal authorization required. Reveals expire after 30 seconds and are audited.</p></CardHeader><CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{fields.map(([field,label])=><RevealField key={school.slug+":"+membership.id+":"+studentId+":"+field} field={field} label={label} studentId={studentId} claimReveal={claimReveal}/>)}</CardContent></Card>;
}

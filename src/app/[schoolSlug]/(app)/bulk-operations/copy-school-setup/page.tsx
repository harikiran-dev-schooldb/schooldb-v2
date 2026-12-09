"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Copy, Loader2, ShieldCheck, School } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSchool } from "@/contexts/school-context";
import { setupCountKeys, type SetupCounts } from "@/features/schools/setup-copy-plan";

type SchoolOption = { id: string; name: string; slug: string };
type Options = { years: boolean; structure: boolean; subjects: boolean; periods: boolean };
type Result = { sourceSchool: SchoolOption; targetSchool: SchoolOption; created: SetupCounts; reused: SetupCounts };
const labels = { years: "Academic years", syllabi: "Syllabi", branches: "Branches", classes: "Classes", sections: "Sections", subjects: "Subjects", classSubjects: "Class-subject mappings", periods: "School periods" };
const defaults: Options = { years: true, structure: true, subjects: false, periods: false };
const choices: { key: keyof Options; title: string; description: string }[] = [
  { key: "years", title: "Academic years", description: "Names and dates; preserve any existing active year. Admissions stay disabled." },
  { key: "structure", title: "Academic structure", description: "Syllabi, branches, classes and sections, with new destination IDs." },
  { key: "subjects", title: "Subjects & class-subject mappings", description: "Includes mappings for the copied academic years. Requires both options above." },
  { key: "periods", title: "School periods", description: "Period names, timings and display order. No timetable or teacher allocations." },
];
const endpoint = "/api/v1/system/copy-school-setup";

export default function CopySchoolSetupPage() {
  const { school } = useSchool();
  const [schools, setSchools] = useState<SchoolOption[]>([]);
  const [source, setSource] = useState("");
  const [options, setOptions] = useState<Options>(defaults);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<Result | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(endpoint, { signal: controller.signal, cache: "no-store" });
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.message || "Unable to load source schools.");
        if (!controller.signal.aborted) setSchools(data.data.schools);
      } catch (e) {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Unable to load source schools.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [school.slug]);

  function resetReview() { setPreview(null); setResult(null); setConfirmed(false); setError(""); }
  function changeOption(key: keyof Options, checked: boolean) {
    resetReview();
    setOptions(old => {
      const next = { ...old, [key]: checked };
      if (!next.years || !next.structure) next.subjects = false;
      return next;
    });
  }
  async function run(mode: "preview" | "apply") {
    if (!source || busy || (mode === "apply" && (!preview || !confirmed))) return;
    setBusy(true); setError(""); setResult(null);
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sourceSchoolId: source, options, mode }) });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Unable to copy school setup.");
      if (mode === "preview") { setPreview(data.data); setConfirmed(false); }
      else { setResult(data.data); setPreview(null); setConfirmed(false); }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to copy school setup.");
      setPreview(null); setConfirmed(false);
    } finally { setBusy(false); }
  }
  const selected = schools.find(s => s.id === source);
  const report = result ?? preview;
  const selectedKeys = setupCountKeys.filter(k => k === "years" ? options.years : k === "periods" ? options.periods : k === "subjects" || k === "classSubjects" ? options.subjects : options.structure);

  return <div className="space-y-6 p-4 pb-12 sm:p-6">
    <PageHeader eyebrow="Bulk Operations / Academic Setup" title="Copy School Setup" description="Reuse academic configuration from another school without sharing operational or personal data." action={<Button variant="outline" asChild><Link href={`/${school.slug}/bulk-operations`}><ArrowLeft className="size-4"/> Bulk Operations</Link></Button>}/>
    <Card className="rounded-2xl"><CardHeader><CardTitle>1. Choose source school</CardTitle></CardHeader><CardContent className="space-y-4">
      <div className="grid items-center gap-3 md:grid-cols-[1fr_auto_1fr]">
        <div className="rounded-xl border bg-muted/30 p-4">
          <label htmlFor="copy-source" className="mb-2 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Copy from</label>
          <select id="copy-source" className="h-10 w-full rounded-lg border bg-background px-3 text-sm" value={source} disabled={loading || busy} onChange={e => { setSource(e.target.value); resetReview(); }}>
            <option value="">{loading ? "Loading schools…" : "Select source school"}</option>
            {schools.map(s => <option key={s.id} value={s.id}>{s.name} (/{s.slug})</option>)}
          </select>
        </div>
        <ArrowRight className="mx-auto size-5 text-muted-foreground"/>
        <div className="rounded-xl border bg-muted/30 p-4"><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Destination · current school</p><div className="flex items-center gap-2 font-semibold"><School className="size-5"/> {school.name}</div><p className="text-xs text-muted-foreground">/{school.slug}</p></div>
      </div>
      {!loading && schools.length === 0 && <p className="text-sm text-muted-foreground">No other schools with active Super Admin access are available.</p>}
    </CardContent></Card>
    <Card className="rounded-2xl"><CardHeader><CardTitle>2. Select reusable setup</CardTitle></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2">
      {choices.map(c => <label key={c.key} className="flex cursor-pointer items-start gap-3 rounded-xl border p-4 has-[:checked]:border-primary/50 has-[:checked]:bg-primary/5">
        <input type="checkbox" className="mt-1 size-4 accent-primary" checked={options[c.key]} disabled={busy || (c.key === "subjects" && (!options.years || !options.structure))} onChange={e => changeOption(c.key, e.target.checked)}/>
        <span><span className="block font-semibold">{c.title}</span><span className="mt-1 block text-sm text-muted-foreground">{c.description}</span></span>
      </label>)}
      <div className="flex items-start gap-3 rounded-xl border bg-muted/30 p-4 sm:col-span-2"><ShieldCheck className="mt-1 size-5 shrink-0"/><div><p className="font-semibold">Protected data stays separate</p><p className="text-sm text-muted-foreground">No students, staff, users, fees, attendance, passwords, vault keys, admissions settings or school permissions are copied. Matching destination records are reused, never overwritten.</p></div></div>
      <Button className="sm:col-span-2" disabled={loading || busy || !source || !Object.values(options).some(Boolean)} onClick={() => void run("preview")}>{busy ? <Loader2 className="size-4 animate-spin"/> : <Copy className="size-4"/>} Preview copy</Button>
    </CardContent></Card>
    {error && <p role="alert" className="rounded-xl border border-destructive/30 p-4 text-sm text-destructive">{error}</p>}
    {report && <Card className="rounded-2xl"><CardHeader><CardTitle className="flex items-center gap-2">{result && <CheckCircle2 className="size-5"/>}{result ? "Copy completed" : "3. Review changes"}</CardTitle><p className="text-sm text-muted-foreground">{report.sourceSchool.name} → {report.targetSchool.name} · {result ? "Actual results" : "Read-only preview; counts are recalculated when copying."}</p></CardHeader><CardContent className="space-y-4">
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b text-muted-foreground"><th className="py-2">Setup</th><th className="py-2 text-right">{result ? "Created" : "Will create"}</th><th className="py-2 text-right">Reused</th></tr></thead><tbody>{selectedKeys.map(k => <tr key={k} className="border-b last:border-0"><td className="py-3 font-medium">{labels[k]}</td><td className="py-3 text-right tabular-nums">{report.created[k]}</td><td className="py-3 text-right tabular-nums">{report.reused[k]}</td></tr>)}</tbody></table></div>
      {!result && <><label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 size-4 accent-primary" checked={confirmed} disabled={busy} onChange={e => setConfirmed(e.target.checked)}/><span>I confirm copying the selected setup from {selected?.name} into {school.name}. Existing records will not be overwritten.</span></label><Button disabled={!confirmed || busy} onClick={() => void run("apply")}>{busy ? <Loader2 className="size-4 animate-spin"/> : <Copy className="size-4"/>} Confirm and copy</Button></>}
      {result && <Button asChild variant="outline"><Link href={`/${school.slug}/setup`}>Continue school setup <ArrowRight className="size-4"/></Link></Button>}
    </CardContent></Card>}
  </div>;
}

"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, ChevronRight, Copy, Loader2, ShieldCheck, School } from "lucide-react";
import { FormSelect } from "@/components/common/forms/FormSelect";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { useSchool } from "@/contexts/school-context";
import { setupCountKeys, type SetupCounts } from "@/features/schools/setup-copy-plan";

type SchoolOption = { id: string; name: string; slug: string };
type Options = { years: boolean; structure: boolean; subjects: boolean; periods: boolean };
type Result = { sourceSchool: SchoolOption; targetSchool: SchoolOption; created: SetupCounts; reused: SetupCounts };

type SourceSection = { id: string; name: string };
type SourceClass = { id: string; name: string; code: string | null; sections: SourceSection[] };
type SourceBranch = { id: string; name: string; code: string | null; classes: SourceClass[] };
type SourceSyllabus = { id: string; name: string; code: string | null; branches: SourceBranch[] };

const labels = { years: "Academic years", syllabi: "Syllabi", branches: "Branches", classes: "Classes", sections: "Sections", subjects: "Subjects", classSubjects: "Class-subject mappings", periods: "School periods" };
const defaults: Options = { years: true, structure: true, subjects: false, periods: false };
const choices: { key: keyof Options; title: string; description: string }[] = [
  { key: "years", title: "Academic years", description: "Names and dates; preserve any existing active year. Admissions stay disabled." },
  { key: "structure", title: "Academic structure", description: "Syllabi, branches, classes and sections, with new destination IDs." },
  { key: "subjects", title: "Subjects & class-subject mappings", description: "Includes mappings for the copied academic years. Requires both options above." },
  { key: "periods", title: "School periods", description: "Period names, timings and display order. No timetable or teacher allocations." },
];
const endpoint = "/api/v1/system/copy-school-setup";

function collectAllIds(syllabi: SourceSyllabus[]) {
  const branchIds = new Set<string>();
  const classIds = new Set<string>();
  const sectionIds = new Set<string>();
  for (const s of syllabi) {
    for (const b of s.branches) {
      branchIds.add(b.id);
      for (const c of b.classes) {
        classIds.add(c.id);
        for (const sec of c.sections) {
          sectionIds.add(sec.id);
        }
      }
    }
  }
  return { branchIds, classIds, sectionIds };
}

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

  const [structure, setStructure] = useState<SourceSyllabus[]>([]);
  const [loadedSourceId, setLoadedSourceId] = useState("");
  const [selectedBranches, setSelectedBranches] = useState<Set<string>>(new Set());
  const [selectedClasses, setSelectedClasses] = useState<Set<string>>(new Set());
  const [selectedSections, setSelectedSections] = useState<Set<string>>(new Set());
  const [expandedBranches, setExpandedBranches] = useState<Set<string>>(new Set());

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

  useEffect(() => {
    if (!source || !options.structure) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`${endpoint}?sourceSchoolId=${encodeURIComponent(source)}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.message || "Unable to load academic structure.");
        if (!controller.signal.aborted) {
          const syllabi: SourceSyllabus[] = data.data.structure ?? [];
          setStructure(syllabi);
          setLoadedSourceId(source);
          const all = collectAllIds(syllabi);
          setSelectedBranches(all.branchIds);
          setSelectedClasses(all.classIds);
          setSelectedSections(all.sectionIds);
          setExpandedBranches(new Set(all.branchIds));
        }
      } catch (e) {
        if (!controller.signal.aborted) {
          setLoadedSourceId(source);
          setStructure([]);
          setError(e instanceof Error ? e.message : "Unable to load academic structure.");
        }
      }
    })();
    return () => controller.abort();
  }, [source, options.structure]);

  const activeStructure = useMemo(
    () => (source && options.structure && loadedSourceId === source ? structure : []),
    [source, options.structure, loadedSourceId, structure],
  );
  const structureLoading = Boolean(source && options.structure && loadedSourceId !== source);

  const totals = useMemo(() => {
    const all = collectAllIds(activeStructure);
    return {
      branches: all.branchIds.size,
      classes: all.classIds.size,
      sections: all.sectionIds.size,
    };
  }, [activeStructure]);

  function resetReview() { setPreview(null); setResult(null); setConfirmed(false); setError(""); }

  function changeOption(key: keyof Options, checked: boolean) {
    resetReview();
    setOptions(old => {
      const next = { ...old, [key]: checked };
      if (!next.years || !next.structure) next.subjects = false;
      return next;
    });
  }

  function selectAllStructure() {
    resetReview();
    const all = collectAllIds(activeStructure);
    setSelectedBranches(all.branchIds);
    setSelectedClasses(all.classIds);
    setSelectedSections(all.sectionIds);
  }

  function clearAllStructure() {
    resetReview();
    setSelectedBranches(new Set());
    setSelectedClasses(new Set());
    setSelectedSections(new Set());
  }

  function toggleBranch(branch: SourceBranch, checked: boolean) {
    resetReview();
    setSelectedBranches(prev => {
      const next = new Set(prev);
      if (checked) next.add(branch.id);
      else next.delete(branch.id);
      return next;
    });
    setSelectedClasses(prev => {
      const next = new Set(prev);
      for (const c of branch.classes) {
        if (checked) next.add(c.id);
        else next.delete(c.id);
      }
      return next;
    });
    setSelectedSections(prev => {
      const next = new Set(prev);
      for (const c of branch.classes) {
        for (const sec of c.sections) {
          if (checked) next.add(sec.id);
          else next.delete(sec.id);
        }
      }
      return next;
    });
  }

  function toggleClass(branch: SourceBranch, cls: SourceClass, checked: boolean) {
    resetReview();
    if (checked) {
      setSelectedBranches(prev => new Set(prev).add(branch.id));
    }
    setSelectedClasses(prev => {
      const next = new Set(prev);
      if (checked) next.add(cls.id);
      else next.delete(cls.id);
      return next;
    });
    setSelectedSections(prev => {
      const next = new Set(prev);
      for (const sec of cls.sections) {
        if (checked) next.add(sec.id);
        else next.delete(sec.id);
      }
      return next;
    });
  }

  function toggleSection(branch: SourceBranch, cls: SourceClass, section: SourceSection, checked: boolean) {
    resetReview();
    if (checked) {
      setSelectedBranches(prev => new Set(prev).add(branch.id));
      setSelectedClasses(prev => new Set(prev).add(cls.id));
    }
    setSelectedSections(prev => {
      const next = new Set(prev);
      if (checked) next.add(section.id);
      else next.delete(section.id);
      return next;
    });
  }

  function toggleExpandBranch(branchId: string) {
    setExpandedBranches(prev => {
      const next = new Set(prev);
      if (next.has(branchId)) next.delete(branchId);
      else next.add(branchId);
      return next;
    });
  }

  async function run(mode: "preview" | "apply") {
    if (!source || busy || (mode === "apply" && (!preview || !confirmed))) return;
    setBusy(true); setError(""); setResult(null);
    try {
      const selection = options.structure && totals.branches > 0
        ? {
            branchIds: Array.from(selectedBranches),
            classIds: Array.from(selectedClasses),
            sectionIds: Array.from(selectedSections),
          }
        : undefined;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceSchoolId: source, options, selection, mode }),
      });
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
  const missingStructureSelection = options.structure && totals.branches > 0 && selectedBranches.size === 0;

  return <div className="space-y-6 p-4 pb-12 sm:p-6">
    <PageHeader eyebrow="Bulk Operations / Academic Setup" title="Copy School Setup" description="Reuse academic configuration from another school without sharing operational or personal data." action={<Button variant="outline" asChild><Link href={`/${school.slug}/bulk-operations`}><ArrowLeft className="size-4"/> Bulk Operations</Link></Button>}/>
    <Card className="rounded-2xl"><CardHeader><CardTitle>1. Choose source school</CardTitle></CardHeader><CardContent className="space-y-4">
      <div className="grid items-center gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <div className="rounded-xl border border-border/80 bg-muted/15 p-3.5">
          <label htmlFor="copy-source" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Copy from</label>
          <FormSelect
            id="copy-source"
            value={source}
            disabled={loading || busy}
            onValueChange={(value) => { setSource(value); resetReview(); }}
            triggerClassName="h-9 bg-card text-xs sm:h-9"
            options={[
              { value: "", label: loading ? "Loading schools…" : "Select source school" },
              ...schools.map((s) => ({ value: s.id, label: `${s.name} (/${s.slug})` })),
            ]}
          />
        </div>
        <ArrowRight className="mx-auto size-4 text-muted-foreground"/>
        <div className="rounded-xl border border-border/80 bg-muted/15 p-3.5"><p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Destination · current school</p><div className="flex items-center gap-2 text-sm font-semibold"><School className="size-4 text-primary"/> {school.name}</div><p className="text-xs text-muted-foreground">/{school.slug}</p></div>
      </div>
      {!loading && schools.length === 0 && <p className="text-sm text-muted-foreground">No other schools with active Super Admin access are available.</p>}
    </CardContent></Card>
    <Card className="rounded-2xl"><CardHeader><CardTitle>2. Select reusable setup</CardTitle></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2">
      {choices.map(c => <label key={c.key} className="flex cursor-pointer items-start gap-3 rounded-xl border p-4 has-[[data-state=checked]]:border-primary/50 has-[[data-state=checked]]:bg-primary/5">
        <Checkbox className="mt-0.5" checked={options[c.key]} disabled={busy || (c.key === "subjects" && (!options.years || !options.structure))} onCheckedChange={(checked) => changeOption(c.key, checked === true)}/>
        <span><span className="block font-semibold">{c.title}</span><span className="mt-1 block text-sm text-muted-foreground">{c.description}</span></span>
      </label>)}

      {source && options.structure && (
        <div className="rounded-xl border bg-card p-4 sm:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <div>
              <p className="font-semibold">Choose branches, classes &amp; sections to copy</p>
              <p className="text-xs text-muted-foreground">
                {structureLoading
                  ? "Loading academic structure…"
                  : totals.branches === 0
                    ? "No branches, classes, or sections found in the source school."
                    : `${selectedBranches.size}/${totals.branches} branches · ${selectedClasses.size}/${totals.classes} classes · ${selectedSections.size}/${totals.sections} sections selected`}
              </p>
            </div>
            {totals.branches > 0 && !structureLoading && (
              <div className="flex items-center gap-2">
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={selectAllStructure}>Select all</Button>
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={clearAllStructure}>Clear all</Button>
              </div>
            )}
          </div>

          {structureLoading ? (
            <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Loading branches, classes, and sections…
            </div>
          ) : (
            <div className="mt-3 max-h-96 space-y-3 overflow-y-auto pr-1">
              {activeStructure.map(syllabus => (
                <div key={syllabus.id} className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Syllabus: {syllabus.name}
                  </p>
                  {syllabus.branches.map(branch => {
                    const branchChecked = selectedBranches.has(branch.id);
                    const expanded = expandedBranches.has(branch.id);
                    const branchSelectedClasses = branch.classes.filter(c => selectedClasses.has(c.id)).length;
                    return (
                      <div key={branch.id} className="rounded-lg border bg-muted/20">
                        <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              className="rounded p-0.5 text-muted-foreground hover:bg-muted"
                              onClick={() => toggleExpandBranch(branch.id)}
                              aria-label={expanded ? `Collapse ${branch.name}` : `Expand ${branch.name}`}
                            >
                              {expanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                            </button>
                            <label className="flex cursor-pointer items-center gap-2 font-medium text-sm">
                              <Checkbox
                                checked={branchChecked}
                                disabled={busy}
                                onCheckedChange={(checked) => toggleBranch(branch, checked === true)}
                              />
                              <span>{branch.name}</span>
                            </label>
                          </div>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {branchSelectedClasses}/{branch.classes.length} classes
                          </span>
                        </div>

                        {expanded && branch.classes.length > 0 && (
                          <div className="space-y-2 border-t bg-card px-4 py-3">
                            {branch.classes.map(cls => {
                              const clsChecked = selectedClasses.has(cls.id);
                              return (
                                <div key={cls.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border px-3 py-2">
                                  <label className="flex min-w-32 cursor-pointer items-center gap-2 text-sm font-medium">
                                    <Checkbox
                                      checked={clsChecked}
                                      disabled={busy}
                                      onCheckedChange={(checked) => toggleClass(branch, cls, checked === true)}
                                    />
                                    <span>{cls.name}</span>
                                  </label>
                                  {cls.sections.length > 0 ? (
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {cls.sections.map(sec => {
                                        const secChecked = selectedSections.has(sec.id);
                                        return (
                                          <label
                                            key={sec.id}
                                            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors ${
                                              secChecked
                                                ? "border-primary/50 bg-primary/10 text-primary"
                                                : "border-border bg-muted/30 text-muted-foreground"
                                            }`}
                                          >
                                            <Checkbox
                                              className="size-3.5"
                                              checked={secChecked}
                                              disabled={busy}
                                              onCheckedChange={(checked) => toggleSection(branch, cls, sec, checked === true)}
                                            />
                                            <span>Sec {sec.name}</span>
                                          </label>
                                        );
                                      })}
                                    </div>
                                  ) : (
                                    <span className="text-xs text-muted-foreground">No sections</span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex items-start gap-3 rounded-xl border border-border/80 bg-muted/15 p-3.5 sm:col-span-2"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary"/><div><p className="text-sm font-semibold">Protected data stays separate</p><p className="text-xs text-muted-foreground">No students, staff, users, fees, attendance, passwords, vault keys, admissions settings or school permissions are copied. Matching destination records are reused, never overwritten.</p></div></div>
      <Button className="sm:col-span-2" disabled={loading || structureLoading || busy || !source || !Object.values(options).some(Boolean) || missingStructureSelection} onClick={() => void run("preview")}>{busy ? <Loader2 className="size-4 animate-spin"/> : <Copy className="size-4"/>} Preview copy</Button>
    </CardContent></Card>
    {error && <p role="alert" className="rounded-xl border border-destructive/30 p-4 text-sm text-destructive">{error}</p>}
    {report && <Card className="rounded-2xl"><CardHeader><CardTitle className="flex items-center gap-2">{result && <CheckCircle2 className="size-5"/>}{result ? "Copy completed" : "3. Review changes"}</CardTitle><p className="text-sm text-muted-foreground">{report.sourceSchool.name} → {report.targetSchool.name} · {result ? "Actual results" : "Read-only preview; counts are recalculated when copying."}</p></CardHeader><CardContent className="space-y-4">
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b text-muted-foreground"><th className="py-2">Setup</th><th className="py-2 text-right">{result ? "Created" : "Will create"}</th><th className="py-2 text-right">Reused</th></tr></thead><tbody>{selectedKeys.map(k => <tr key={k} className="border-b last:border-0"><td className="py-3 font-medium">{labels[k]}</td><td className="py-3 text-right tabular-nums">{report.created[k]}</td><td className="py-3 text-right tabular-nums">{report.reused[k]}</td></tr>)}</tbody></table></div>
      {!result && <><label className="flex cursor-pointer items-start gap-2 text-sm"><Checkbox className="mt-0.5" checked={confirmed} disabled={busy} onCheckedChange={(checked) => setConfirmed(checked === true)}/><span>I confirm copying the selected setup from {selected?.name} into {school.name}. Existing records will not be overwritten.</span></label><Button disabled={!confirmed || busy} onClick={() => void run("apply")}>{busy ? <Loader2 className="size-4 animate-spin"/> : <Copy className="size-4"/>} Confirm and copy</Button></>}
      {result && <Button asChild variant="outline"><Link href={`/${school.slug}/setup`}>Continue school setup <ArrowRight className="size-4"/></Link></Button>}
    </CardContent></Card>}
  </div>;
}

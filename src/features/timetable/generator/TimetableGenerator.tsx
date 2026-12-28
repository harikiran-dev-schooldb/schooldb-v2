"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FormSelect } from "@/components/common/forms/FormSelect";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { DAYS, type Day } from "./engine";
import { timetableGeneratorOptions, previewTimetable, publishTimetable } from "./actions";

type Options = Awaited<ReturnType<typeof timetableGeneratorOptions>>;
type Preview = Awaited<ReturnType<typeof previewTimetable>>;
type Input = Parameters<typeof previewTimetable>[1];

export function TimetableGenerator({ schoolSlug }: { schoolSlug: string }) {
  const router = useRouter();
  const [options, setOptions] = useState<Options | null>(null);
  const [section, setSection] = useState("");
  const [days, setDays] = useState<Day[]>([...DAYS.slice(0, 5)]);
  const [periodIds, setPeriodIds] = useState<string[]>([]);
  const [weekly, setWeekly] = useState<Record<string, number>>({});
  const [dailyMax, setDailyMax] = useState(6);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewInput, setPreviewInput] = useState<Input>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const groups = [...new Map((options?.allocations ?? []).map(a => [a.sectionId, { id: a.sectionId, label: a.class.name + " · " + a.section.name }])).values()];
  const allocations = options?.allocations.filter(a => a.sectionId === section) ?? [];
  const unmet = preview?.targets.reduce((sum, t) => sum + t.remaining, 0) ?? 0;

  function resetPreview() {
    setPreview(null); setPreviewInput(null); setConfirmed(false); setMessage(""); setError("");
  }

  async function load() {
    setBusy(true); resetPreview();
    try {
      const data = await timetableGeneratorOptions(schoolSlug);
      setOptions(data); setSection(""); setPeriodIds([]); setWeekly({});
    } catch { setError("Unable to load active academic setup. Check your timetable permission and academic year."); }
    finally { setBusy(false); }
  }

  async function generate() {
    if (!options || !allocations.length) return;
    resetPreview(); setBusy(true);
    try {
      const input = {
        academicYearId: options.academicYear.id, classId: allocations[0].classId, sectionId: section,
        days, periodIds, teacherDailyMax: dailyMax,
        targets: allocations.filter(a => (weekly[a.id] ?? 0) > 0).map(a => ({ allocationId: a.id, weekly: weekly[a.id] })),
      };
      if (!input.targets.length || !days.length || !periodIds.length) {
        setError("Choose at least one working day, teaching period and positive weekly lesson target."); return;
      }
      const result = await previewTimetable(schoolSlug, input);
      setPreviewInput(input); setPreview(result);
    } catch { setError("Unable to generate a preview. Check the selected days, periods, targets and active allocations."); }
    finally { setBusy(false); }
  }

  async function publish() {
    if (!preview || !previewInput || !confirmed || busy) return;
    setBusy(true); setError("");
    try {
      const result = await publishTimetable(schoolSlug, previewInput, preview.fingerprint);
      resetPreview();
      setMessage(`Published ${result.created} new lessons. Existing entries were kept. Open Weekly View to inspect the schedule.`);
      router.refresh();
    } catch { resetPreview(); setError("Publishing could not be confirmed. Existing schedule or setup may have changed. Generate a fresh preview before trying again."); }
    finally { setBusy(false); }
  }

  return <section className="space-y-5 rounded-2xl border bg-card p-5 sm:p-6">
    <header>
      <p className="text-xs font-semibold uppercase tracking-widest text-primary">SchoolDB · Smart scheduling</p>
      <h2 className="mt-1 text-xl font-bold">Automatic timetable generator</h2>
      <p className="mt-2 max-w-3xl text-sm text-muted-foreground">Fill available weekly slots for one class section using active teacher allocations. Existing lessons are never removed or moved. Review every proposed entry before publishing.</p>
    </header>
    {error && <p role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive">{error}</p>}
    {message && <p role="status" className="rounded-lg border p-3 text-sm">{message}</p>}
    {!options ? <Button type="button" disabled={busy} onClick={load}>{busy ? "Loading…" : "Load academic setup"}</Button> :
      <>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><p className="text-xs font-medium text-muted-foreground">Active academic year</p><p className="mt-1 font-semibold">{options.academicYear.name}</p></div>
          <label className="grid gap-1 text-sm font-medium">Class / section
            <FormSelect
              ariaLabel="Class and section"
              disabled={busy}
              value={section}
              onValueChange={(value) => { setSection(value); setWeekly({}); resetPreview(); }}
              triggerClassName="h-10 bg-background text-sm sm:h-10"
              options={[{ value: "", label: "Choose a section" }, ...groups.map((g) => ({ value: g.id, label: g.label }))]}
            />
          </label>
        </div>
        <fieldset disabled={busy} className="space-y-2 rounded-xl border p-4">
          <legend className="px-1 text-sm font-semibold">Working days</legend>
          <div className="flex flex-wrap gap-3">{DAYS.map(d => <label key={d} className="flex cursor-pointer items-center gap-2 text-sm"><Checkbox checked={days.includes(d)} onCheckedChange={(checked) => { setDays(old => checked === true ? [...old, d] : old.filter(x => x !== d)); resetPreview(); }} />{d.slice(0, 3)}</label>)}</div>
        </fieldset>
        <fieldset disabled={busy} className="space-y-2 rounded-xl border p-4">
          <legend className="px-1 text-sm font-semibold">Teaching periods</legend>
          <p className="text-xs text-muted-foreground">Select instructional periods only. Leave breaks and lunch unchecked.</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{options.periods.map(p => <label key={p.id} className="flex cursor-pointer items-center gap-2 text-sm"><Checkbox checked={periodIds.includes(p.id)} onCheckedChange={(checked) => { setPeriodIds(old => checked === true ? [...old, p.id] : old.filter(x => x !== p.id)); resetPreview(); }} />{p.name} · {p.startTime}–{p.endTime}</label>)}</div>
        </fieldset>
        <label className="block max-w-xs space-y-1 text-sm font-medium">Maximum lessons per teacher per day
          <Input type="number" min={1} max={24} disabled={busy} value={dailyMax} onChange={e => { setDailyMax(Number(e.target.value)); resetPreview(); }} />
        </label>
        {allocations.length > 0 && <div className="space-y-2">
          <h3 className="font-semibold">Weekly lesson targets</h3>
          <p className="text-xs text-muted-foreground">Enter the total desired weekly lessons per allocation, including existing active lessons. Zero leaves an allocation unchanged.</p>
          <div className="divide-y rounded-xl border">{allocations.map(a => <label key={a.id} className="flex items-center justify-between gap-4 p-3 text-sm"><span><span className="font-medium">{a.subject.name}</span><span className="block text-muted-foreground">{a.teacher.fullName}</span></span><Input aria-label={a.subject.name + " weekly lessons for " + a.teacher.fullName} className="w-20" type="number" min={0} max={36} disabled={busy} value={weekly[a.id] ?? 0} onChange={e => { setWeekly(old => ({ ...old, [a.id]: Number(e.target.value) })); resetPreview(); }} /></label>)}</div>
        </div>}
        <Button type="button" disabled={busy || !allocations.length} onClick={generate}>{busy ? "Working…" : "Generate preview"}</Button>
      </>}
    {preview && <section className="space-y-4 rounded-xl border p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">New lessons proposed</p><p className="text-2xl font-bold">{preview.entries.length}</p></div>
        <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Unmet lesson targets</p><p className="text-2xl font-bold">{unmet}</p></div>
      </div>
      <p className="text-sm text-muted-foreground">This is a best-effort schedule. Unmet targets may need different teaching periods, daily limits or manual changes.</p>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b text-muted-foreground">{["Subject / teacher", "Target", "Existing", "New", "Unmet"].map(h => <th key={h} className="p-2 font-medium">{h}</th>)}</tr></thead><tbody>{preview.targets.map(t => { const a = allocations.find(a => a.id === t.allocationId); return <tr key={t.allocationId} className="border-b"><td className="p-2">{a?.subject.name} · {a?.teacher.fullName}</td><td className="p-2">{t.weekly}</td><td className="p-2">{t.existing}</td><td className="p-2">{t.added}</td><td className="p-2">{t.remaining}</td></tr>; })}</tbody></table></div>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b text-muted-foreground">{["Day", "Period", "Subject", "Teacher"].map(h => <th key={h} className="p-2 font-medium">{h}</th>)}</tr></thead><tbody>{preview.entries.map(e => <tr key={e.day + e.periodId + e.allocationId} className="border-b"><td className="p-2">{e.day}</td><td className="p-2">{e.period}</td><td className="p-2">{e.subject}</td><td className="p-2">{e.teacher}</td></tr>)}</tbody></table></div>
      {preview.entries.length > 0 && <><label className="flex cursor-pointer items-start gap-2 text-sm"><Checkbox className="mt-0.5" checked={confirmed} disabled={busy} onCheckedChange={(checked) => setConfirmed(checked === true)} />I reviewed the proposed lessons and understand that publishing adds them to the live timetable, even if some targets remain unmet.</label><Button type="button" disabled={busy || !confirmed} onClick={publish}>{busy ? "Publishing…" : "Publish reviewed entries"}</Button></>}
    </section>}
  </section>;
}

import { buildAcademicProgress, type ProgressSubject, type ExamDate } from "../academic-progress";

const labels = {
  IMPROVING: "Improving",
  DECLINING: "Declining",
  STABLE: "Stable",
  INSUFFICIENT: "More evidence needed",
} as const;

export function AcademicIntelligencePanel({ subjects, exams }: { subjects: ProgressSubject[]; exams: ExamDate[] }) {
  const rows = buildAcademicProgress(subjects, exams).sort((a, b) =>
    Number(b.needsReview) - Number(a.needsReview) || a.name.localeCompare(b.name));
  const review = rows.filter(r => r.needsReview).length;
  const improving = rows.filter(r => r.trend === "IMPROVING").length;
  const insufficient = rows.filter(r => r.trend === "INSUFFICIENT").length;
  const dateLabel = (date: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(date + "T00:00:00Z"));

  return (
    <section className="space-y-5 px-6 pb-7 sm:px-10 print:break-before-page">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 print:text-black">SchoolDB · Academic intelligence</p>
        <h2 className="mt-1 text-xl font-bold">Learning progress & support</h2>
        <p className="mt-2 text-sm text-slate-600">Observed changes from completed examinations. These signals support a conversation with the student, not a prediction or an automatic decision.</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-3">
        {[["Subjects for review", review], ["Improving subjects", improving], ["Insufficient trend data", insufficient]].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-slate-200 p-4 print:border-black">
            <p className="text-xs font-semibold text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
          </div>
        ))}
      </div>
      {rows.length === 0 && <p className="text-sm text-slate-600">No subject results are available for this academic year.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        {rows.map(row => (
          <article key={row.id} className="space-y-3 rounded-2xl border border-slate-200 p-4 print:break-inside-avoid print:border-black">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="font-bold">{row.name}</h3>
              <span className="rounded-full border border-slate-200 px-2 py-1 text-xs font-medium">{labels[row.trend as keyof typeof labels]}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-sm">
              <div><p className="text-xs text-slate-500">Previous marked date</p><p className="font-bold">{row.previous ? row.previous.percentage + "%" : "—"}</p>{row.previous && <p className="text-xs text-slate-500">{dateLabel(row.previous.date)}</p>}</div>
              <div><p className="text-xs text-slate-500">Latest marked date</p><p className="font-bold">{row.latest ? row.latest.percentage + "%" : "—"}</p>{row.latest && <p className="text-xs text-slate-500">{dateLabel(row.latest.date)}</p>}</div>
              <div><p className="text-xs text-slate-500">Change</p><p className="font-bold tabular-nums">{row.delta === null ? "—" : (row.delta > 0 ? "+" : "") + row.delta + " pp"}</p></div>
            </div>
            {row.points.length > 0 && <div className="space-y-2" aria-label="Last six scored assessment dates">
              {row.points.slice(-6).map(p => <div key={p.date} className="flex items-center gap-2 text-xs">
                <span className="w-24 shrink-0 text-slate-600">{dateLabel(p.date)}</span>
                <div aria-hidden="true" className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-500 print:bg-slate-700" style={{ width: p.percentage + "%" }} /></div>
                <span className="w-12 text-right font-semibold tabular-nums">{p.percentage}%</span>
              </div>)}
            </div>}
            <p className="text-xs text-slate-500">{row.points.length} distinct scored dates{row.pending ? " · " + row.pending + " pending results" : ""}{row.failedLatest ? " · Failed result on latest completed assessment date" : ""}{row.absentLatest ? " · Missed assessment on latest completed assessment date" : ""}</p>
            <div className="rounded-lg bg-slate-50 p-3 print:border print:bg-white"><p className="text-xs font-bold">{row.needsReview ? "Suggested support review" : "Suggested next step"}</p><p className="mt-1 text-sm leading-relaxed text-slate-700">{row.recommendation}</p></div>
          </article>
        ))}
      </div>
      <p className="text-xs leading-relaxed text-slate-500">Method: normalize valid marked scores to percentages; average equally when multiple assessments share a completion date. Compare the latest two distinct scored dates (10 percentage points or more indicates change). Missing, absent, exempted and grade-only results are not treated as zero marks. Exams can differ in difficulty; this is not a forecast, official grade or ranking. Existing annual grades and weights are unchanged.</p>
    </section>
  );
}

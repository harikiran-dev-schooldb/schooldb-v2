import Link from "next/link";
import { getDecisionEvidence, type DecisionScope } from "./decision-evidence";

const percent = (passed: number, completed: number) => completed > 0 ? (passed * 100 / completed).toFixed(1) + "%" : "Not available";

export async function DecisionIntelligencePanel(props: DecisionScope & { schoolSlug: string; canReviewFollowUps: boolean }) {
  const evidence = await getDecisionEvidence(props).catch(() => null);
  return (
    <section className="mt-4 space-y-4 rounded-2xl border bg-card p-4 sm:p-5 print:hidden" aria-label="Academic decision intelligence">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">SchoolDB 8.0 · Evidence to action</p>
          <h2 className="mt-1 text-xl font-bold">Academic decision intelligence</h2>
          <p className="mt-1 text-sm text-muted-foreground">Latest 12 completed examinations in the selected report scope. Active enrollment cohort only.</p>
        </div>
        {props.canReviewFollowUps && <Link href={`/${props.schoolSlug}/student-follow-ups`} className="rounded-lg border px-3 py-2 text-sm font-medium hover:bg-muted">Review student follow-ups</Link>}
      </header>
      {!evidence ? <p role="status" className="text-sm text-muted-foreground">Decision evidence is temporarily unavailable. Refresh the page to retry.</p> : evidence.trend.length === 0 ? <p className="text-sm text-muted-foreground">No completed examinations in this reporting period.</p> : <>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            ["Improving", evidence.improving, "Score increased by at least 5 points"],
            ["Declining", evidence.declining, "Score decreased by at least 5 points"],
            ["Comparable students", evidence.compared, "Complete numeric results in both endpoint exams"],
          ].map(([label, value, detail]) => <div key={label} className="rounded-xl border p-3">
            <p className="text-sm font-medium">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums">{value}</p><p className="text-xs text-muted-foreground">{detail}</p>
          </div>)}
        </div>
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="bg-muted/50"><tr>{["Examination", "Completed", "Passed", "Failed", "Pending", "Pass rate"].map(label => <th key={label} scope="col" className="px-3 py-2 font-medium">{label}</th>)}</tr></thead>
            <tbody>{evidence.trend.map(exam => <tr key={exam.id} className="border-t">
              <th scope="row" className="px-3 py-3 font-medium">{exam.name}<span className="block text-xs text-muted-foreground">{exam.date}</span></th>
              <td className="px-3 py-3 tabular-nums">{exam.completed}</td><td className="px-3 py-3 tabular-nums">{exam.passed}</td>
              <td className="px-3 py-3 tabular-nums">{exam.completed - exam.passed}</td><td className="px-3 py-3 tabular-nums">{exam.pending}</td>
              <td className="min-w-28 px-3 py-3"><div className="tabular-nums">{percent(exam.passed, exam.completed)}</div>{exam.completed > 0 && <progress aria-label={exam.name + " pass rate"} className="h-2 w-full accent-primary" value={exam.passed} max={exam.completed}/>}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">Passing requires all assessed subjects to pass; absence counts as failure and missing entries remain pending. Score comparisons use numeric assessments from the first and last available completed exams, not causal evidence of teaching quality. Different subjects and assessment difficulty can affect comparisons. Fees are not used to classify academic performance.</p>
      </>}
    </section>
  );
}

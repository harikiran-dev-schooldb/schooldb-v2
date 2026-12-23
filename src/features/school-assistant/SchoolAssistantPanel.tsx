"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { askSchoolAssistant } from "./actions";
import { TOPIC_LABELS, type Topic } from "./core";

type Result = Awaited<ReturnType<typeof askSchoolAssistant>>;
const examples: { topic: Topic; question: string }[] = [
  { topic: "overview", question: "Show school overview" },
  { topic: "attendance", question: "How many students have low attendance?" },
  { topic: "fees", question: "How much fee collection is pending?" },
  { topic: "academics", question: "Show academic performance" },
  { topic: "admissions", question: "Which admissions are under review?" },
  { topic: "workflows", question: "What requires my attention today?" },
  { topic: "students", question: "Show student strength" },
];

export function SchoolAssistantPanel({ schoolSlug, availableTopics, aiAvailable }: {
  schoolSlug: string; availableTopics: Topic[]; aiAvailable: boolean;
}) {
  const [question, setQuestion] = useState("");
  const [includeGuidance, setIncludeGuidance] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function ask(value: string) {
    if (busy || !value.trim()) return;
    setQuestion(value); setResult(null); setError(""); setBusy(true);
    try { setResult(await askSchoolAssistant(schoolSlug, value, aiAvailable && includeGuidance)); }
    catch { setError("Unable to retrieve an answer. Check your access and try again."); }
    finally { setBusy(false); }
  }

  return <section className="mt-5 space-y-5 rounded-2xl border bg-card p-5 sm:p-6 print:hidden">
    <header>
      <p className="text-xs font-bold uppercase tracking-widest text-primary">SchoolDB · Intelligent workspace</p>
      <h2 className="mt-1 text-xl font-bold">School Assistant</h2>
      <Link href={`/${schoolSlug}/reports#report-studio`} className="mt-2 inline-block text-sm font-medium text-primary underline underline-offset-4">Open Report Studio for class filters, custom dates, exports and assigned reviews</Link>
      <p className="mt-2 max-w-3xl text-sm text-muted-foreground">Ask about your school using the supported topics below. Answers use authorized aggregate reports for the active academic year and default report period, not the filters elsewhere on this page. The assistant cannot access individual records or make changes.</p>
    </header>
    <div className="flex flex-wrap gap-2">
      {examples.filter(e => availableTopics.includes(e.topic)).map(e => <Button key={e.topic} variant="outline" size="sm" type="button" disabled={busy} onClick={() => void ask(e.question)}>{TOPIC_LABELS[e.topic]}</Button>)}
    </div>
    <form className="space-y-3" onSubmit={e => { e.preventDefault(); void ask(question); }}>
      <label className="block space-y-1 text-sm font-medium">
        Ask a school question
        <textarea className="block w-full resize-y rounded-xl border bg-background p-3 text-sm" rows={3} maxLength={300} value={question} disabled={busy} onChange={e => { setQuestion(e.target.value); setResult(null); setError(""); }} placeholder="How much fee collection is pending?" />
      </label>
      <p className="text-xs text-muted-foreground">Do not enter names, contact details, student identifiers or passwords. One topic per question; custom dates, individual lookups and instructions to change records are not supported.</p>
      {aiAvailable && <label className="flex items-start gap-2 rounded-xl border p-3 text-sm">
        <input className="mt-1" type="checkbox" checked={includeGuidance} disabled={busy} onChange={e => { setIncludeGuidance(e.target.checked); setResult(null); }} />
        <span>Include optional AI-generated general guidance<span className="mt-1 block text-xs text-muted-foreground">Only the fixed topic label goes to the AI provider, not your question, school identity or report values. Guidance is not a school-specific finding.</span></span>
      </label>}
      <Button type="submit" disabled={busy || !question.trim()}>{busy ? "Checking authorized reports…" : "Ask School Assistant"}</Button>
    </form>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {result && <div role="status" aria-live="polite" className="space-y-4 rounded-xl border p-4">
      {result.kind === "unsupported" ? <p className="text-sm">Choose one supported reporting topic. The assistant cannot change records, identify individual students or retrieve contact information.</p> :
      result.kind === "restricted" ? <p className="text-sm">This topic is not enabled for your school or account.</p> :
      result.kind === "limited" ? <p className="text-sm">Too many requests. Please try again in a minute.</p> :
      <>
        <h3 className="text-lg font-bold">{TOPIC_LABELS[result.topic]}</h3>
        <p className="text-xs text-muted-foreground">{result.scope ? result.scope.academicYear + " · " + result.scope.from + " to " + result.scope.to + " · Report snapshot " + new Date(result.scope.generatedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) + " IST" : "Live school workflow scope, where available."}</p>
        {result.sections.map(section => <article key={section.topic} className="space-y-3 rounded-xl border p-4">
          <h4 className="font-semibold">{TOPIC_LABELS[section.topic]}</h4>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {section.facts.map((fact, i) => <div key={i} className="rounded-lg bg-muted/30 p-3"><p className="text-xs text-muted-foreground">{fact.label}</p><p className="mt-1 text-xl font-bold tabular-nums">{fact.value}</p>{fact.detail && <p className="mt-1 text-xs text-muted-foreground">{fact.detail}</p>}</div>)}
          </div>
          <p className="text-sm text-muted-foreground">{section.note}</p>
          <Link className="text-sm font-medium text-primary underline-offset-4 hover:underline" href={`/${schoolSlug}/${section.route}`}>Open source workspace</Link>
        </article>)}
        {result.guidance && <div className="rounded-xl bg-muted/30 p-4"><h4 className="font-semibold">AI-generated general checklist</h4><p className="mt-1 text-xs text-muted-foreground">Not based on your school data. Verify before acting.</p><p className="mt-3 whitespace-pre-wrap text-sm">{result.guidance}</p></div>}
        {result.guidanceStatus === "unavailable" && <p className="text-xs text-muted-foreground">Optional AI guidance is unavailable or its usage limit was reached. The factual answer above is unaffected.</p>}
      </>}
    </div>}
  </section>;
}

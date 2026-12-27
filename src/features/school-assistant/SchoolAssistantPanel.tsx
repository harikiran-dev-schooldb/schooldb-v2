"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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

export function SchoolAssistantPanel({
  schoolSlug,
  availableTopics,
  aiAvailable,
}: {
  schoolSlug: string;
  availableTopics: Topic[];
  aiAvailable: boolean;
}) {
  const [question, setQuestion] = useState("");
  const [includeGuidance, setIncludeGuidance] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function ask(value: string) {
    if (busy || !value.trim()) return;
    setQuestion(value);
    setResult(null);
    setError("");
    setBusy(true);
    try {
      setResult(
        await askSchoolAssistant(
          schoolSlug,
          value,
          aiAvailable && includeGuidance,
        ),
      );
    } catch {
      setError("Unable to retrieve an answer. Check your access and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="overflow-hidden border-border/80 bg-card shadow-xs print:hidden">
      <CardHeader className="flex flex-wrap items-start justify-between gap-3 border-b border-border/70 bg-card px-5 py-4 sm:flex-row sm:items-center">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
            <Sparkles className="size-3.5" />
            Intelligent workspace
          </p>
          <CardTitle className="mt-0.5 text-lg font-extrabold tracking-tight">
            School Assistant
          </CardTitle>
          <CardDescription className="mt-1 max-w-3xl">
            Ask about your school using supported topics. Answers use authorized aggregate reports for the active academic year and default report period. The assistant cannot access individual records or make changes.
          </CardDescription>
        </div>
        <Button asChild variant="outline" size="sm" className="shrink-0">
          <Link href={`/${schoolSlug}/reports#report-studio`}>
            Open Report Studio
            <ArrowRight className="size-3.5" />
          </Link>
        </Button>
      </CardHeader>

      <CardContent className="space-y-5 p-4 sm:p-5">
        <div className="flex flex-wrap gap-2">
          {examples
            .filter((e) => availableTopics.includes(e.topic))
            .map((e) => (
              <Button
                key={e.topic}
                variant="outline"
                size="sm"
                type="button"
                disabled={busy}
                onClick={() => void ask(e.question)}
              >
                {TOPIC_LABELS[e.topic]}
              </Button>
            ))}
        </div>

        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void ask(question);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="school-assistant-question">
              Ask a school question
            </Label>
            <Textarea
              id="school-assistant-question"
              className="resize-y bg-card"
              rows={3}
              maxLength={300}
              value={question}
              disabled={busy}
              onChange={(e) => {
                setQuestion(e.target.value);
                setResult(null);
                setError("");
              }}
              placeholder="How much fee collection is pending?"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Do not enter names, contact details, student identifiers, or passwords. One topic per question.
          </p>
          {aiAvailable && (
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border/75 bg-muted/20 p-3.5 text-sm">
              <Checkbox
                className="mt-0.5"
                checked={includeGuidance}
                disabled={busy}
                onCheckedChange={(checked) => {
                  setIncludeGuidance(checked === true);
                  setResult(null);
                }}
              />
              <span>
                <span className="font-semibold text-foreground">
                  Include optional AI-generated general guidance
                </span>
                <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                  Only the fixed topic label goes to the AI provider, not your question, school identity, or report values. Guidance is not a school-specific finding.
                </span>
              </span>
            </label>
          )}
          <Button type="submit" disabled={busy || !question.trim()}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
            {busy ? "Checking authorized reports…" : "Ask School Assistant"}
          </Button>
        </form>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        {result && (
          <div
            role="status"
            aria-live="polite"
            className="space-y-4 rounded-2xl border border-border/80 bg-muted/15 p-4"
          >
            {result.kind === "unsupported" ? (
              <p className="text-sm text-muted-foreground">
                Choose one supported reporting topic. The assistant cannot change records, identify individual students, or retrieve contact information.
              </p>
            ) : result.kind === "restricted" ? (
              <p className="text-sm text-muted-foreground">
                This topic is not enabled for your school or account.
              </p>
            ) : result.kind === "limited" ? (
              <p className="text-sm text-muted-foreground">
                Too many requests. Please try again in a minute.
              </p>
            ) : (
              <>
                <div>
                  <h3 className="text-base font-extrabold text-foreground">
                    {TOPIC_LABELS[result.topic]}
                  </h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {result.scope
                      ? `${result.scope.academicYear} · ${result.scope.from} to ${result.scope.to} · Snapshot ${new Date(result.scope.generatedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`
                      : "Live school workflow scope, where available."}
                  </p>
                </div>
                {result.sections.map((section) => (
                  <article
                    key={section.topic}
                    className="space-y-3 rounded-xl border border-border/75 bg-card p-4"
                  >
                    <h4 className="font-bold text-foreground">
                      {TOPIC_LABELS[section.topic]}
                    </h4>
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {section.facts.map((fact, i) => (
                        <div
                          key={i}
                          className="rounded-xl border border-border/65 bg-muted/25 p-3"
                        >
                          <p className="text-[11px] font-medium text-muted-foreground">
                            {fact.label}
                          </p>
                          <p className="mt-1 text-xl font-extrabold tabular-nums text-foreground">
                            {fact.value}
                          </p>
                          {fact.detail && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {fact.detail}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                    <p className="text-xs leading-5 text-muted-foreground">
                      {section.note}
                    </p>
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/${schoolSlug}/${section.route}`}>
                        Open source workspace
                        <ArrowRight className="size-3.5" />
                      </Link>
                    </Button>
                  </article>
                ))}
                {result.guidance && (
                  <div className="rounded-xl border border-border/75 bg-card p-4">
                    <h4 className="font-bold text-foreground">
                      AI-generated general checklist
                    </h4>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Not based on your school data. Verify before acting.
                    </p>
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-foreground/90">
                      {result.guidance}
                    </p>
                  </div>
                )}
                {result.guidanceStatus === "unavailable" && (
                  <p className="text-xs text-muted-foreground">
                    Optional AI guidance is unavailable or its usage limit was reached. The factual answer above is unaffected.
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

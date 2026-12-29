"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Search, X } from "lucide-react";

import { SmoothFaqList } from "./BrandMotion";

export interface FaqGroupItem {
  readonly id: string;
  readonly shortLabel: string;
  readonly title: string;
  readonly intro: string;
  readonly questions: readonly (readonly [string, string])[];
}

export function InteractiveFaqExplorer({
  groups,
  email,
}: {
  groups: readonly FaqGroupItem[];
  email: string;
}) {
  const [query, setQuery] = useState("");
  const [activeGroup, setActiveGroup] = useState<string>("all");

  const normalizedQuery = query.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    return groups
      .filter((group) => activeGroup === "all" || group.id === activeGroup)
      .map((group) => {
        if (!normalizedQuery) return group;
        const matched = group.questions.filter(
          ([q, a]) =>
            q.toLowerCase().includes(normalizedQuery) ||
            a.toLowerCase().includes(normalizedQuery),
        );
        return { ...group, questions: matched };
      })
      .filter((group) => group.questions.length > 0);
  }, [groups, activeGroup, normalizedQuery]);

  const totalMatches = filteredGroups.reduce(
    (sum, g) => sum + g.questions.length,
    0,
  );

  return (
    <div className="space-y-6">
      {/* Search + Category Filter Bar */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_10px_30px_rgba(15,23,42,0.04)] sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search questions (e.g. pricing, Android app, CSV import, security)..."
              aria-label="Search frequently asked questions"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-[#2345C8]/15 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2345C8]/15"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Filter FAQ category"
            className="flex flex-wrap gap-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeGroup === "all"}
              onClick={() => setActiveGroup("all")}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                activeGroup === "all"
                  ? "bg-[#2345C8] text-white shadow-[0_6px_16px_rgba(35,69,200,0.22)]"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-[#2345C8]/35 hover:text-[#2345C8]"
              }`}
            >
              All topics
            </button>
            {groups.map((group) => {
              const active = activeGroup === group.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveGroup(group.id)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? "bg-[#2345C8] text-white shadow-[0_6px_16px_rgba(35,69,200,0.22)]"
                      : "border border-slate-200 bg-white text-slate-600 hover:border-[#2345C8]/35 hover:text-[#2345C8]"
                  }`}
                >
                  {group.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {(normalizedQuery || activeGroup !== "all") && (
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span>
              Showing <strong className="text-slate-900">{totalMatches}</strong>{" "}
              {totalMatches === 1 ? "question" : "questions"}
              {normalizedQuery ? ` matching "${query.trim()}"` : ""}
            </span>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveGroup("all");
              }}
              className="font-bold text-[#2345C8] hover:text-[#2345C8]"
            >
              Reset filters
            </button>
          </div>
        )}
      </div>

      {/* Filtered FAQ Groups */}
      {filteredGroups.length > 0 ? (
        <div key={`${activeGroup}-${normalizedQuery}`} className="schooldb-page-enter grid gap-5">
          {filteredGroups.map((group) => (
            <section data-public-reveal
              key={group.id}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_10px_34px_rgba(15,23,42,0.045)] transition hover:border-[#2345C8]/35 sm:p-7"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#2345C8]">
                  {group.title}
                </p>
                <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[10px] font-bold text-[#2345C8]">
                  {group.questions.length}{" "}
                  {group.questions.length === 1 ? "answer" : "answers"}
                </span>
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                {group.intro}
              </p>
              <div className="mt-5">
                <SmoothFaqList items={group.questions} variant="subtle" />
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-[#2345C8]/15 bg-white p-8 text-center shadow-sm">
          <p className="text-base font-bold text-slate-900">
            No matching questions found for &ldquo;{query.trim()}&rdquo;
          </p>
          <p className="mt-2 text-sm text-slate-500">
            Ask us directly and we&apos;ll answer specifically for your school&apos;s setup.
          </p>
          <a
            href={`mailto:${email}?subject=${encodeURIComponent(`SchoolDB Question: ${query.trim()}`)}`}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#2345C8] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#1B37A6]"
          >
            Ask SchoolDB directly <ArrowRight className="size-4" />
          </a>
        </div>
      )}
    </div>
  );
}

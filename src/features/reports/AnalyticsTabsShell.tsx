"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  BarChart3,
  BookOpenCheck,
  IndianRupee,
  LayoutGrid,
  Sparkles,
  UsersRound,
} from "lucide-react";

import { cn } from "@/lib/utils";

type TabId =
  | "overview"
  | "academics"
  | "finance"
  | "operations"
  | "assistant"
  | "all";

const VALID_TABS = new Set<TabId>([
  "overview",
  "academics",
  "finance",
  "operations",
  "assistant",
  "all",
]);

type Props = {
  hasAssistant: boolean;
  overview: ReactNode;
  academics: ReactNode;
  finance: ReactNode;
  operations: ReactNode;
  assistant: ReactNode;
};

export function AnalyticsTabsShell({
  hasAssistant,
  overview,
  academics,
  finance,
  operations,
  assistant,
}: Props) {
  const [activeTab, setActiveTab] = useState<TabId>("overview");

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("tab");
    if (param && VALID_TABS.has(param as TabId)) {
      const id = window.setTimeout(() => setActiveTab(param as TabId), 0);
      return () => window.clearTimeout(id);
    }
  }, []);

  function selectTab(next: TabId) {
    setActiveTab(next);
    const url = new URL(window.location.href);
    if (next === "overview") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url.toString());
  }

  const tabs: Array<{ id: TabId; label: string; icon: typeof LayoutGrid }> = [
    { id: "overview", label: "Overview & KPIs", icon: LayoutGrid },
    { id: "academics", label: "Academics & Trends", icon: BookOpenCheck },
    { id: "finance", label: "Finance & Ageing", icon: IndianRupee },
    { id: "operations", label: "Attendance & Ops", icon: UsersRound },
    {
      id: "assistant",
      label: hasAssistant ? "Assistant & Goals" : "Goals & Settings",
      icon: Sparkles,
    },
    { id: "all", label: "All sections", icon: BarChart3 },
  ];

  const show = (id: Exclude<TabId, "all">) =>
    activeTab === "all" || activeTab === id;

  return (
    <div className="space-y-5">
      <div className="sticky top-0 z-20 -mx-1 px-1 py-1.5 print:hidden">
        <div
          role="tablist"
          aria-label="Analytics sections"
          className="flex w-full max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-border/80 bg-card p-1.5 shadow-xs [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectTab(tab.id)}
                className={cn(
                  "flex h-9 shrink-0 items-center gap-2 rounded-xl px-3.5 text-xs font-bold transition-[color,background-color,box-shadow] duration-150 outline-none focus-visible:ring-3 focus-visible:ring-primary/20",
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-secondary-foreground",
                )}
              >
                <Icon className="size-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className={cn(!show("overview") && "hidden print:block", "space-y-5")}>
        {overview}
      </div>
      <div className={cn(!show("academics") && "hidden print:block", "space-y-5")}>
        {academics}
      </div>
      <div className={cn(!show("finance") && "hidden print:block", "space-y-5")}>
        {finance}
      </div>
      <div className={cn(!show("operations") && "hidden print:block", "space-y-5")}>
        {operations}
      </div>
      <div className={cn(!show("assistant") && "hidden print:block", "space-y-5")}>
        {assistant}
      </div>
    </div>
  );
}

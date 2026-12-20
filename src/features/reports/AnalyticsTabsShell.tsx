"use client";

import { useState, type ReactNode } from "react";
import {
  BarChart3,
  BookOpenCheck,
  IndianRupee,
  LayoutGrid,
  Sparkles,
  UsersRound,
} from "lucide-react";
import { cn } from "@/lib/utils";

type TabId = "overview" | "academics" | "finance" | "operations" | "assistant" | "all";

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
    <div className="mt-4 space-y-5">
      <div className="sticky top-0 z-20 -mx-1 bg-background/90 px-1 py-2 backdrop-blur-md print:hidden">
        <div
          role="tablist"
          aria-label="Analytics sections"
          className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border bg-card p-1.5 shadow-xs"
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
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40",
                  active
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                )}
              >
                <Icon className="size-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className={cn(!show("overview") && "hidden print:block", "space-y-6")}>
        {overview}
      </div>
      <div className={cn(!show("academics") && "hidden print:block", "space-y-6")}>
        {academics}
      </div>
      <div className={cn(!show("finance") && "hidden print:block", "space-y-6")}>
        {finance}
      </div>
      <div className={cn(!show("operations") && "hidden print:block", "space-y-6")}>
        {operations}
      </div>
      <div className={cn(!show("assistant") && "hidden print:block", "space-y-6")}>
        {assistant}
      </div>
    </div>
  );
}

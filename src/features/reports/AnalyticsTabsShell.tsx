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
          className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-border/80 bg-muted/70 p-1 shadow-[inset_0_1px_2px_rgb(15_23_42/0.04)]"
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
                  "flex h-9 shrink-0 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition-[color,background-color,box-shadow] duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-card text-foreground shadow-[0_1px_3px_rgb(15_23_42/0.08),0_1px_1px_rgb(15_23_42/0.04)] ring-1 ring-border/80"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className={cn("size-3.5", active && "text-primary")} />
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

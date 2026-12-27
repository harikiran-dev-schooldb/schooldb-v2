"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Shield } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export type HouseStrengthItem = {
  id: string;
  name: string;
  code: string | null;
  color: string | null;
  _count: { students: number };
};

const HOUSE_FALLBACK_COLORS = ["#e11d48", "#2563eb", "#059669", "#d97706"];

function normalizeHex(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) return trimmed;
  const short = trimmed.match(/^#([0-9a-f]{3})$/i);
  if (short) {
    const [r, g, b] = short[1].split("");
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return null;
}

function resolveHouseAccent(name: string, color: string | null, index: number) {
  if (color) {
    const valid = normalizeHex(color);
    if (valid) return valid;
  }
  const normalized = name.toLowerCase();
  if (normalized.includes("ruby") || normalized.includes("red")) return "#e11d48";
  if (normalized.includes("sapphire") || normalized.includes("blue")) return "#2563eb";
  if (normalized.includes("emerald") || normalized.includes("green")) return "#059669";
  if (
    normalized.includes("topaz") ||
    normalized.includes("yellow") ||
    normalized.includes("gold")
  ) {
    return "#d97706";
  }
  return HOUSE_FALLBACK_COLORS[index % HOUSE_FALLBACK_COLORS.length];
}

function houseMonogram(name: string, code: string | null) {
  const cleanedCode = code?.trim().replace(/[^a-z0-9]/gi, "");
  if (cleanedCode && cleanedCode.length <= 3) return cleanedCode.toUpperCase();
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0] ?? ""}${words[1][0] ?? ""}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || "H";
}

function MiniShareRing({
  percentage,
  color,
}: {
  percentage: number;
  color: string;
}) {
  const size = 44;
  const stroke = 3.5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, percentage));
  const dash = (clamped / 100) * circumference;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="size-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`${color}24`}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={`${dash} ${circumference}`}
          strokeLinecap="round"
          className="transition-[stroke-dasharray] duration-500"
        />
      </svg>
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] font-bold tabular-nums text-foreground">
        {clamped}%
      </span>
    </div>
  );
}

export function HouseStrengthCard({
  schoolSlug,
  houses,
  totalSchoolStudents,
}: {
  schoolSlug: string;
  houses: HouseStrengthItem[];
  totalSchoolStudents: number;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);

  if (houses.length === 0) {
    return (
      <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
        No houses available.
      </div>
    );
  }

  const enriched = houses.map((house, idx) => {
    const accent = resolveHouseAccent(house.name, house.color, idx);
    return {
      ...house,
      accent,
      monogram: houseMonogram(house.name, house.code),
      count: house._count.students,
    };
  });

  const totalAssigned = enriched.reduce((sum, h) => sum + h.count, 0);
  const unassigned = Math.max(0, totalSchoolStudents - totalAssigned);
  const withShares = enriched.map((house) => ({
    ...house,
    share: totalAssigned > 0 ? Math.round((house.count / totalAssigned) * 100) : 0,
  }));

  const shares = withShares.map((h) => h.share);
  const spread =
    shares.length > 1 ? Math.max(...shares) - Math.min(...shares) : 0;
  const isBalanced = totalAssigned > 0 && spread <= 2;

  return (
    <Card className="premium-card flex h-full flex-col overflow-hidden rounded-2xl bg-card">
      <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-border/80 bg-card px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary/15 to-primary/5 text-primary ring-1 ring-inset ring-primary/20">
            <Shield className="size-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-[0.14em] text-primary uppercase">
              Student houses
            </p>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <CardTitle className="text-base font-bold">House strength</CardTitle>
              {totalAssigned > 0 ? (
                <span
                  className={
                    isBalanced
                      ? "rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-inset ring-emerald-500/20 dark:text-emerald-300"
                      : "rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-700 ring-1 ring-inset ring-amber-500/20 dark:text-amber-300"
                  }
                >
                  {isBalanced ? "Balanced" : `${spread} pt spread`}
                </span>
              ) : null}
            </div>
          </div>
        </div>
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="h-8 shrink-0 rounded-lg px-2.5 text-xs text-primary hover:bg-primary/[0.08]"
        >
          <Link href={`/${schoolSlug}/student-houses`}>
            Manage <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </Button>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
        {/* Unified spectrum bar */}
        <div className="space-y-2">
          <div
            className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted p-[2px] ring-1 ring-inset ring-border/60"
            role="img"
            aria-label={`House distribution across ${enriched.length} houses totaling ${totalAssigned.toLocaleString("en-IN")} students`}
          >
            <div className="flex h-full w-full gap-[2px] overflow-hidden rounded-full">
              {withShares.map((house) => {
                if (house.count <= 0) return null;
                const dimmed = activeId !== null && activeId !== house.id;
                return (
                  <div
                    key={house.id}
                    title={`${house.name}: ${house.count.toLocaleString("en-IN")} (${house.share}%)`}
                    className="h-full rounded-[3px] transition-opacity duration-200"
                    style={{
                      width: `${(house.count / Math.max(1, totalAssigned)) * 100}%`,
                      background: `linear-gradient(90deg, ${house.accent}, ${house.accent}CC)`,
                      opacity: dimmed ? 0.3 : 1,
                    }}
                  />
                );
              })}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span>
              <strong className="font-bold tabular-nums text-foreground">
                {totalAssigned.toLocaleString("en-IN")}
              </strong>{" "}
              assigned across {enriched.length} house{enriched.length === 1 ? "" : "s"}
            </span>
            {unassigned > 0 ? (
              <Link
                href={`/${schoolSlug}/student-houses`}
                className="font-semibold text-amber-700 hover:underline dark:text-amber-400"
              >
                {unassigned.toLocaleString("en-IN")} unassigned →
              </Link>
            ) : totalAssigned > 0 ? (
              <span className="font-medium text-emerald-700 dark:text-emerald-400">
                100% allocated
              </span>
            ) : null}
          </div>
        </div>

        {/* Crest-tinted house tiles */}
        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
          {withShares.slice(0, 4).map((house) => {
            const isActive = activeId === house.id;
            const dimmed = activeId !== null && !isActive;
            return (
              <Link
                key={house.id}
                href={`/${schoolSlug}/student-houses?houseId=${encodeURIComponent(house.id)}`}
                onMouseEnter={() => setActiveId(house.id)}
                onMouseLeave={() => setActiveId(null)}
                onFocus={() => setActiveId(house.id)}
                onBlur={() => setActiveId(null)}
                style={{
                  backgroundImage: `linear-gradient(135deg, ${house.accent}18 0%, ${house.accent}06 48%, transparent 100%)`,
                  borderColor: isActive ? `${house.accent}70` : `${house.accent}2E`,
                }}
                className="group relative flex flex-col justify-between gap-3.5 overflow-hidden rounded-2xl border bg-card p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-12px_rgba(15,23,42,0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div
                  className="pointer-events-none absolute -right-6 -top-6 size-20 rounded-full opacity-15 blur-xl transition-opacity duration-200 group-hover:opacity-25"
                  style={{ backgroundColor: house.accent }}
                  aria-hidden="true"
                />

                <div
                  className="relative flex items-start justify-between gap-2 transition-opacity duration-200"
                  style={{ opacity: dimmed ? 0.65 : 1 }}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="flex size-10 shrink-0 items-center justify-center rounded-xl text-xs font-black tracking-wide text-white shadow-sm ring-1 ring-inset ring-white/25"
                      style={{
                        background: `linear-gradient(145deg, ${house.accent} 0%, ${house.accent}CC 100%)`,
                        boxShadow: `0 6px 14px -6px ${house.accent}90`,
                      }}
                      aria-hidden="true"
                    >
                      {house.monogram}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold tracking-tight text-foreground">
                        {house.name}
                      </p>
                      <p className="truncate text-[11px] font-medium text-muted-foreground">
                        {house.code?.trim() ? house.code.trim().toUpperCase() : "House"}
                      </p>
                    </div>
                  </div>

                  <MiniShareRing percentage={house.share} color={house.accent} />
                </div>

                <div
                  className="relative flex items-end justify-between gap-2 transition-opacity duration-200"
                  style={{ opacity: dimmed ? 0.65 : 1 }}
                >
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-black leading-none tracking-[-0.03em] tabular-nums text-foreground">
                      {house.count.toLocaleString("en-IN")}
                    </span>
                    <span className="text-[11px] font-medium text-muted-foreground">
                      student{house.count === 1 ? "" : "s"}
                    </span>
                  </div>
                  <span
                    className="flex size-7 items-center justify-center rounded-lg transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    style={{
                      backgroundColor: `${house.accent}14`,
                      color: house.accent,
                    }}
                    aria-hidden="true"
                  >
                    <ArrowUpRight className="size-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>

        {enriched.length > 4 ? (
          <Link
            href={`/${schoolSlug}/student-houses`}
            className="text-center text-xs font-semibold text-primary hover:underline"
          >
            View all {enriched.length} houses →
          </Link>
        ) : null}
      </CardContent>
    </Card>
  );
}

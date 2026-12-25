"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Minus } from "lucide-react";

import { cn } from "@/lib/utils";

/* ==========================================================================
   INTERACTIVE DONUT CHART
   ========================================================================== */

export type DonutSlice = {
  id: string;
  label: string;
  value: number;
  color: string;
  hint?: string;
};

export function InteractiveDonutCard({
  eyebrow,
  title,
  centerValue,
  centerLabel,
  slices,
  href,
  ctaLabel,
  emptyActionLabel,
  emptyActionHref,
  className,
}: {
  eyebrow: string;
  title: string;
  centerValue: string;
  centerLabel: string;
  slices: DonutSlice[];
  href?: string;
  ctaLabel?: string;
  emptyActionLabel?: string;
  emptyActionHref?: string;
  className?: string;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const validSlices = slices.filter((slice) => slice.value > 0);
  const total = validSlices.reduce((sum, slice) => sum + slice.value, 0);
  const activeSlice = validSlices.find((slice) => slice.id === activeId) ?? null;

  const size = 168;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const arcs = validSlices.reduce<
    Array<DonutSlice & { dash: number; offset: number; pct: number }>
  >((acc, slice) => {
    const prevUsed = acc.reduce((sum, item) => sum + item.dash, 0);
    const pct = total > 0 ? slice.value / total : 0;
    const dash = pct * circumference;
    acc.push({ ...slice, dash, offset: -prevUsed, pct: Math.round(pct * 100) });
    return acc;
  }, []);

  return (
    <section
      className={cn(
        "premium-card flex min-w-0 flex-col justify-between rounded-2xl p-5",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            {eyebrow}
          </p>
          <h2 className="mt-0.5 truncate text-base font-bold tracking-tight text-foreground">
            {title}
          </h2>
        </div>
        {href && ctaLabel ? (
          <Link
            href={href}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/[0.08]"
          >
            {ctaLabel}
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        ) : null}
      </div>

      <div className="mt-4 flex flex-1 flex-col items-center justify-center gap-4">
        <div className="relative size-[152px] shrink-0">
          <svg
            viewBox={`0 0 ${size} ${size}`}
            className="-rotate-90 size-full overflow-visible"
            role="img"
            aria-label={title}
          >
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="var(--muted)"
              strokeWidth={strokeWidth}
            />
            {arcs.map((arc) => {
              const isSelected = activeId === arc.id;
              const isDimmed = activeId !== null && !isSelected;
              return (
                <circle
                  key={arc.id}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={arc.color}
                  strokeWidth={isSelected ? strokeWidth + 5 : strokeWidth}
                  strokeDasharray={`${Math.max(0, arc.dash - 2)} ${circumference}`}
                  strokeDashoffset={arc.offset}
                  strokeLinecap="butt"
                  className="cursor-pointer transition-[stroke-width,opacity] duration-200"
                  style={{ opacity: isDimmed ? 0.3 : 1 }}
                  onMouseEnter={() => setActiveId(arc.id)}
                  onMouseLeave={() => setActiveId(null)}
                  onFocus={() => setActiveId(arc.id)}
                  onBlur={() => setActiveId(null)}
                  tabIndex={0}
                />
              );
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
            <span className="text-2xl font-black leading-none tracking-[-0.03em] tabular-nums text-foreground">
              {activeSlice ? `${activeSlice.value.toLocaleString("en-IN")}` : centerValue}
            </span>
            <span className="mt-1 text-[11px] font-semibold text-muted-foreground">
              {activeSlice
                ? `${activeSlice.label} · ${Math.round((activeSlice.value / Math.max(1, total)) * 100)}%`
                : centerLabel}
            </span>
          </div>
        </div>

        <ul className="grid w-full min-w-0 grid-cols-2 gap-1.5">
          {arcs.length ? (
            arcs.map((arc) => {
              const isSelected = activeId === arc.id;
              return (
                <li key={arc.id} className="min-w-0">
                  <button
                    type="button"
                    onMouseEnter={() => setActiveId(arc.id)}
                    onMouseLeave={() => setActiveId(null)}
                    onFocus={() => setActiveId(arc.id)}
                    onBlur={() => setActiveId(null)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-xl border border-transparent px-2.5 py-2 text-left transition-colors",
                      isSelected ? "border-border/80 bg-muted/80" : "bg-muted/30 hover:bg-muted/60",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: arc.color }}
                        aria-hidden="true"
                      />
                      <span className="text-xs font-semibold text-foreground">
                        {arc.label}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs font-bold tabular-nums text-foreground">
                      {arc.value.toLocaleString("en-IN")}
                    </span>
                  </button>
                </li>
              );
            })
          ) : (
            <li className="col-span-2 flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border/80 bg-muted/20 px-3 py-3 text-center">
              <span className="text-xs font-medium text-muted-foreground">No fee installments generated yet</span>
              {emptyActionHref && emptyActionLabel ? (
                <Link
                  href={emptyActionHref}
                  className="inline-flex items-center gap-1 rounded-lg bg-primary/[0.08] px-2.5 py-1 text-[11px] font-semibold text-primary transition-colors hover:bg-primary/15"
                >
                  {emptyActionLabel}
                  <ArrowRight className="size-3" aria-hidden="true" />
                </Link>
              ) : null}
            </li>
          )}
        </ul>
      </div>
    </section>
  );
}

/* ==========================================================================
   INTERACTIVE COMPARISON BAR CHART
   ========================================================================== */

export type BarDatum = {
  id: string;
  label: string;
  value: number;
  displayValue: string;
  color: string;
  note?: string;
};

export function InteractiveBarChartCard({
  eyebrow,
  title,
  deltaText,
  deltaDirection = "flat",
  bars,
  href,
  ctaLabel,
  className,
}: {
  eyebrow: string;
  title: string;
  deltaText?: string;
  deltaDirection?: "up" | "down" | "flat";
  bars: BarDatum[];
  href?: string;
  ctaLabel?: string;
  className?: string;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const max = Math.max(...bars.map((bar) => Math.max(0, bar.value)), 1);
  const hovered = bars.find((bar) => bar.id === hoveredId) ?? bars[0] ?? null;

  const DeltaIcon =
    deltaDirection === "up"
      ? ArrowUpRight
      : deltaDirection === "down"
        ? ArrowDownRight
        : Minus;

  return (
    <section
      className={cn(
        "premium-card flex min-w-0 flex-col justify-between rounded-2xl p-5",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            {eyebrow}
          </p>
          <h2 className="mt-0.5 truncate text-base font-bold tracking-tight text-foreground">
            {title}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {deltaText ? (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
                deltaDirection === "up"
                  ? "bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-300"
                  : deltaDirection === "down"
                    ? "bg-amber-500/10 text-amber-800 ring-amber-500/25 dark:text-amber-300"
                    : "bg-muted text-muted-foreground ring-border/70",
              )}
            >
              <DeltaIcon className="size-3" aria-hidden="true" />
              {deltaText}
            </span>
          ) : null}
          {href && ctaLabel ? (
            <Link
              href={href}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/[0.08]"
            >
              {ctaLabel}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </div>

      {/* Live readout strip */}
      {hovered ? (
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-border/70 bg-muted/35 px-3.5 py-2">
          <div className="flex items-center gap-2">
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: hovered.color }}
              aria-hidden="true"
            />
            <span className="text-xs font-semibold text-muted-foreground">
              {hovered.label}
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-black tracking-tight tabular-nums text-foreground">
              {hovered.displayValue}
            </span>
            {hovered.note ? (
              <span className="text-[11px] font-medium text-muted-foreground">
                {hovered.note}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Bars */}
      <div className="mt-4 flex h-[142px] items-end gap-3 border-b border-border/70 px-1 pb-0 sm:gap-5">
        {bars.map((bar) => {
          const pct = Math.max(bar.value > 0 ? 8 : 3, Math.round((Math.max(0, bar.value) / max) * 100));
          const active = hoveredId === bar.id;
          const dimmed = hoveredId !== null && !active;
          return (
            <button
              key={bar.id}
              type="button"
              onMouseEnter={() => setHoveredId(bar.id)}
              onMouseLeave={() => setHoveredId(null)}
              onFocus={() => setHoveredId(bar.id)}
              onBlur={() => setHoveredId(null)}
              className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
            >
              <span
                className={cn(
                  "truncate text-[11px] font-bold tabular-nums transition-opacity",
                  active ? "text-foreground opacity-100" : "text-muted-foreground opacity-80",
                )}
              >
                {bar.displayValue}
              </span>
              <div
                className="w-full max-w-16 rounded-t-xl transition-[height,opacity,transform] duration-200"
                style={{
                  height: `${pct}%`,
                  background: `linear-gradient(180deg, ${bar.color} 0%, ${bar.color}CC 100%)`,
                  opacity: dimmed ? 0.35 : 1,
                  transform: active ? "translateY(-2px)" : "none",
                }}
              />
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex gap-3 px-1 sm:gap-5">
        {bars.map((bar) => (
          <p
            key={bar.id}
            className="min-w-0 flex-1 truncate text-center text-[11px] font-semibold text-muted-foreground"
          >
            {bar.label}
          </p>
        ))}
      </div>
    </section>
  );
}

/* ==========================================================================
   INTERACTIVE TABBED AREA TREND CHART
   ========================================================================== */

export type AreaPoint = {
  label: string;
  axisLabel?: string;
  sublabel?: string;
  value: number;
  displayValue: string;
};

export function InteractiveAreaTrendCard({
  eyebrow,
  title,
  tabs,
  className,
}: {
  eyebrow: string;
  title: string;
  tabs: Array<{
    id: string;
    label: string;
    color: string;
    points: AreaPoint[];
    emptyText: string;
    emptyActionLabel?: string;
    emptyActionHref?: string;
    unitSuffix?: string;
  }>;
  className?: string;
}) {
  const [activeTabId, setActiveTabId] = useState(tabs[0]?.id ?? "");
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const gradientId = useId();

  const tab = tabs.find((item) => item.id === activeTabId) ?? tabs[0];
  const points = tab?.points ?? [];
  const activeIndex = hoveredIndex !== null && hoveredIndex < points.length
    ? hoveredIndex
    : points.length - 1;
  const activePoint = activeIndex >= 0 ? points[activeIndex] : null;

  const width = 560;
  const height = 165;
  const padLeft = 10;
  const padRight = 10;
  const padTop = 18;
  const padBottom = 10;

  const values = points.map((pt) => pt.value);
  const rawMin = values.length ? Math.min(...values) : 0;
  const rawMax = values.length ? Math.max(...values) : 100;
  const padRange = Math.max((rawMax - rawMin) * 0.18, rawMax === 0 ? 10 : rawMax * 0.08);
  const min = Math.max(0, rawMin - padRange);
  const max = rawMax + padRange;
  const span = max - min || 1;
  const stepX = points.length > 1 ? (width - padLeft - padRight) / (points.length - 1) : 0;

  const coords = points.map((pt, index) => {
    const x = points.length === 1 ? width / 2 : padLeft + index * stepX;
    const y = height - padBottom - ((pt.value - min) / span) * (height - padTop - padBottom);
    return { x, y, pt };
  });

  // Smooth cubic bezier curve
  const buildSmoothPath = (list: typeof coords) => {
    if (list.length === 0) return "";
    if (list.length === 1) return `M ${list[0].x} ${list[0].y}`;
    let d = `M ${list[0].x.toFixed(1)} ${list[0].y.toFixed(1)}`;
    for (let i = 1; i < list.length; i += 1) {
      const prev = list[i - 1];
      const curr = list[i];
      const midX = ((prev.x + curr.x) / 2).toFixed(1);
      d += ` C ${midX} ${prev.y.toFixed(1)}, ${midX} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
    }
    return d;
  };

  const linePath = buildSmoothPath(coords);
  const areaPath = coords.length >= 2
    ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height - padBottom} L ${coords[0].x.toFixed(1)} ${height - padBottom} Z`
    : "";

  const activeCoord = activeIndex >= 0 ? coords[activeIndex] : null;

  return (
    <section className={cn("premium-card flex min-w-0 flex-col rounded-2xl p-5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            {eyebrow}
          </p>
          <h2 className="mt-0.5 truncate text-base font-bold tracking-tight text-foreground">
            {title}
          </h2>
        </div>

        <div
          role="tablist"
          aria-label="Trend view"
          className="inline-flex rounded-xl border border-border/80 bg-muted/70 p-0.5"
        >
          {tabs.map((item) => {
            const selected = item.id === tab?.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setActiveTabId(item.id);
                  setHoveredIndex(null);
                }}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
                  selected
                    ? "bg-card text-foreground shadow-sm ring-1 ring-border/70"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {points.length >= 2 && tab ? (
        <>
          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2.5">
              <span className="text-2xl font-black tracking-[-0.03em] tabular-nums text-foreground">
                {activePoint?.displayValue ?? "—"}
              </span>
              {activePoint ? (
                <span className="text-xs font-medium text-muted-foreground">
                  {activePoint.label}
                  {activePoint.sublabel ? ` · ${activePoint.sublabel}` : ""}
                </span>
              ) : null}
            </div>
            <span className="text-[11px] font-medium text-muted-foreground">
              Hover chart to inspect values
            </span>
          </div>

          <div className="relative mt-2 w-full">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              preserveAspectRatio="none"
              className="h-[175px] w-full overflow-visible"
              onMouseLeave={() => setHoveredIndex(null)}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={tab.color} stopOpacity="0.26" />
                  <stop offset="100%" stopColor={tab.color} stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Subtle gridlines */}
              {[0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = padTop + (height - padTop - padBottom) * ratio;
                return (
                  <line
                    key={ratio}
                    x1={padLeft}
                    x2={width - padRight}
                    y1={y}
                    y2={y}
                    stroke="var(--border)"
                    strokeDasharray="3 4"
                    strokeWidth="1"
                  />
                );
              })}

              <path d={areaPath} fill={`url(#${gradientId})`} />
              <path
                d={linePath}
                fill="none"
                stroke={tab.color}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />

              {/* Crosshair */}
              {activeCoord ? (
                <line
                  x1={activeCoord.x}
                  x2={activeCoord.x}
                  y1={padTop}
                  y2={height - padBottom}
                  stroke={tab.color}
                  strokeWidth="1"
                  strokeDasharray="3 3"
                  opacity="0.55"
                  vectorEffect="non-scaling-stroke"
                />
              ) : null}

              {/* Hit targets */}
              {coords.map(({ x, pt }, index) => (
                <rect
                  key={`${pt.label}-${index}`}
                  x={x - Math.max(stepX / 2, 18)}
                  y={0}
                  width={Math.max(stepX, 36)}
                  height={height}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIndex(index)}
                />
              ))}
            </svg>
            {/* Perfect circular dots overlaid in HTML so preserveAspectRatio="none" never distorts them */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[175px]" aria-hidden="true">
              {coords.map(({ x, y, pt }, index) => {
                const isActive = index === activeIndex;
                return (
                  <span
                    key={`dot-${pt.label}-${index}`}
                    className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-all duration-150"
                    style={{
                      left: `${(x / width) * 100}%`,
                      top: `${(y / height) * 100}%`,
                      width: isActive ? 11 : 6,
                      height: isActive ? 11 : 6,
                      borderColor: tab.color,
                      backgroundColor: isActive ? tab.color : "var(--card)",
                      boxShadow: isActive ? `0 0 0 4px ${tab.color}26` : "none",
                    }}
                  />
                );
              })}
            </div>

            <div className="mt-1 flex items-center justify-between gap-2 text-[11px] font-medium text-muted-foreground">
              {points.filter((_, i) => i === 0 || i === Math.floor(points.length / 2) || i === points.length - 1).map((pt, i) => (
                <span key={`${pt.label}-${i}`} className="truncate" title={pt.axisLabel ?? pt.label}>
                  {pt.axisLabel ?? pt.label}
                </span>
              ))}
            </div>
          </div>
        </>
      ) : (
        <div className="mt-4 flex h-[200px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border/80 bg-muted/20 p-5 text-center">
          <p className="max-w-sm text-sm font-medium text-muted-foreground">
            {tab?.emptyText ?? "Not enough data points yet."}
          </p>
          {tab?.emptyActionHref && tab?.emptyActionLabel ? (
            <Link
              href={tab.emptyActionHref}
              className="inline-flex items-center gap-1.5 rounded-xl border border-primary/25 bg-primary/[0.08] px-3.5 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary/15"
            >
              {tab.emptyActionLabel}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      )}
    </section>
  );
}

/* ==========================================================================
   COMPACT RADIAL ATTENDANCE GAUGE
   ========================================================================== */

export function RadialProgressRing({
  value,
  target,
  color = "#4338CA",
  size = 64,
}: {
  value: number;
  target?: number;
  color?: string;
  size?: number;
}) {
  const strokeWidth = 7;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, value));
  const dash = (clamped / 100) * circumference;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="-rotate-90 size-full" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--muted)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={`${dash} ${circumference}`}
          strokeLinecap="round"
          className="transition-[stroke-dasharray] duration-500"
        />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xs font-black leading-none tabular-nums text-foreground">
          {Math.round(clamped)}%
        </span>
        {target ? (
          <span className="mt-0.5 text-[10px] font-semibold leading-none text-muted-foreground">
            /{target}%
          </span>
        ) : null}
      </div>
    </div>
  );
}

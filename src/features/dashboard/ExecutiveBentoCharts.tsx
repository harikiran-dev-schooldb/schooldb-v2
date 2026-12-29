"use client";

import { useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  gradientTo?: string;
  href?: string;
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
  footer,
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
  footer?: ReactNode;
  className?: string;
}) {
  const router = useRouter();
  const baseId = useId();
  const [activeId, setActiveId] = useState<string | null>(null);
  const validSlices = slices.filter((slice) => slice.value > 0);
  const total = validSlices.reduce((sum, slice) => sum + slice.value, 0);
  const activeSlice = validSlices.find((slice) => slice.id === activeId) ?? null;

  const size = 188;
  const strokeWidth = 17;
  const radius = (size - strokeWidth) / 2 - 4;
  const circumference = 2 * Math.PI * radius;
  const gap = validSlices.length > 1 ? 3.5 : 0;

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

      <div className="mt-4 flex flex-1 flex-col items-center justify-center gap-5">
        <div className="relative size-[176px] shrink-0">
          <svg
            viewBox={`0 0 ${size} ${size}`}
            className="-rotate-90 size-full overflow-visible"
            role="img"
            aria-label={title}
          >
            <defs>
              {arcs.map((arc) => (
                <linearGradient
                  key={`grad-${arc.id}`}
                  id={`${baseId}-${arc.id}`}
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor={arc.color} />
                  <stop offset="100%" stopColor={arc.gradientTo ?? arc.color} />
                </linearGradient>
              ))}
            </defs>

            {/* Outer soft halo + track */}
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
              r={radius - strokeWidth / 2 - 7}
              fill="none"
              stroke="var(--border)"
              strokeWidth="1"
              strokeDasharray="2 4"
              opacity="0.7"
            />

            {arcs.map((arc) => {
              const isSelected = activeId === arc.id;
              const isDimmed = activeId !== null && !isSelected;
              const visibleDash = Math.max(0.5, arc.dash - gap);
              return (
                <circle
                  key={arc.id}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={`url(#${baseId}-${arc.id})`}
                  strokeWidth={isSelected ? strokeWidth + 5 : strokeWidth}
                  strokeDasharray={`${visibleDash} ${circumference}`}
                  strokeDashoffset={arc.offset - gap / 2}
                  strokeLinecap="butt"
                  role={arc.href ? "link" : undefined}
                  aria-label={
                    arc.href
                      ? `${arc.label}: ${arc.value.toLocaleString("en-IN")} (${arc.pct}%) — open`
                      : `${arc.label}: ${arc.value.toLocaleString("en-IN")} (${arc.pct}%)`
                  }
                  className="cursor-pointer transition-[stroke-width,opacity,filter] duration-200 focus:outline-none"
                  style={{
                    opacity: isDimmed ? 0.25 : 1,
                    filter: isSelected
                      ? `drop-shadow(0 0 8px color-mix(in srgb, ${arc.color} 40.000%, transparent))`
                      : "none",
                  }}
                  onMouseEnter={() => setActiveId(arc.id)}
                  onMouseLeave={() => setActiveId(null)}
                  onFocus={() => setActiveId(arc.id)}
                  onBlur={() => setActiveId(null)}
                  onClick={() => {
                    if (arc.href) router.push(arc.href);
                  }}
                  onKeyDown={(event) => {
                    if (arc.href && (event.key === "Enter" || event.key === " ")) {
                      event.preventDefault();
                      router.push(arc.href);
                    }
                  }}
                  tabIndex={0}
                />
              );
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
            <span
              className="text-[30px] font-black leading-none tracking-[-0.04em] tabular-nums transition-colors duration-200"
              style={{ color: activeSlice ? activeSlice.color : undefined }}
            >
              {activeSlice
                ? activeSlice.value.toLocaleString("en-IN")
                : centerValue}
            </span>
            <span className="mt-1.5 text-[11px] font-semibold leading-tight text-muted-foreground">
              {activeSlice
                ? `${activeSlice.label} · ${Math.round((activeSlice.value / Math.max(1, total)) * 100)}%`
                : centerLabel}
            </span>
          </div>
        </div>

        <ul className="grid w-full min-w-0 grid-cols-2 gap-2">
          {arcs.length ? (
            arcs.map((arc) => {
              const isSelected = activeId === arc.id;
              const isDimmed = activeId !== null && !isSelected;
              const sharedClass = cn(
                "group flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isSelected ? "-translate-y-0.5 shadow-sm" : "hover:-translate-y-0.5",
              );
              const tileStyle = {
                backgroundColor: isSelected ? `color-mix(in srgb, ${arc.color} 9.412%, transparent)` : `color-mix(in srgb, ${arc.color} 4.706%, transparent)`,
                borderColor: isSelected ? `color-mix(in srgb, ${arc.color} 40.000%, transparent)` : `color-mix(in srgb, ${arc.color} 14.118%, transparent)`,
                opacity: isDimmed ? 0.55 : 1,
              };
              const inner = (
                <>
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-full ring-2 ring-white/80 dark:ring-slate-900"
                      style={{
                        background: `linear-gradient(135deg, ${arc.color}, ${arc.gradientTo ?? arc.color})`,
                      }}
                      aria-hidden="true"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold leading-tight text-foreground">
                        {arc.label}
                      </span>
                      <span className="block text-[10px] font-medium tabular-nums text-muted-foreground">
                        {arc.pct}% share
                      </span>
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-extrabold tabular-nums text-foreground">
                    {arc.value.toLocaleString("en-IN")}
                  </span>
                </>
              );
              return (
                <li key={arc.id} className="min-w-0">
                  {arc.href ? (
                    <Link
                      href={arc.href}
                      style={tileStyle}
                      onMouseEnter={() => setActiveId(arc.id)}
                      onMouseLeave={() => setActiveId(null)}
                      onFocus={() => setActiveId(arc.id)}
                      onBlur={() => setActiveId(null)}
                      className={sharedClass}
                    >
                      {inner}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      style={tileStyle}
                      onMouseEnter={() => setActiveId(arc.id)}
                      onMouseLeave={() => setActiveId(null)}
                      onFocus={() => setActiveId(arc.id)}
                      onBlur={() => setActiveId(null)}
                      className={sharedClass}
                    >
                      {inner}
                    </button>
                  )}
                </li>
              );
            })
          ) : (
            <li className="col-span-2 flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border/80 bg-muted/20 px-3 py-3 text-center">
              <span className="text-xs font-medium text-muted-foreground">
                No fee installments generated yet
              </span>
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

      {footer ? <div className="mt-4 border-t border-border/70 pt-3">{footer}</div> : null}
    </section>
  );
}

/* ==========================================================================
   INTERACTIVE SEMI-CIRCLE GAUGE CARD
   ========================================================================== */

export function InteractiveSemiGaugeCard({
  eyebrow,
  title,
  headerControl,
  centerValue,
  centerLabel,
  slices,
  href,
  ctaLabel,
  emptyActionLabel,
  emptyActionHref,
  footer,
  className,
}: {
  eyebrow: string;
  title: string;
  headerControl?: ReactNode;
  centerValue: string;
  centerLabel: string;
  slices: DonutSlice[];
  href?: string;
  ctaLabel?: string;
  emptyActionLabel?: string;
  emptyActionHref?: string;
  footer?: ReactNode;
  className?: string;
}) {
  const router = useRouter();
  const baseId = useId();
  const [activeId, setActiveId] = useState<string | null>(null);
  const validSlices = slices.filter((slice) => slice.value > 0);
  const total = validSlices.reduce((sum, slice) => sum + slice.value, 0);
  const activeSlice = validSlices.find((slice) => slice.id === activeId) ?? null;

  const cx = 110;
  const cy = 104;
  const r = 82;
  const strokeWidth = 18;
  const halfCircumference = Math.PI * r;
  const gap = validSlices.length > 1 ? 3.5 : 0;

  const segments = validSlices.reduce<
    Array<DonutSlice & { dash: number; offset: number; pct: number }>
  >((acc, slice) => {
    const prevUsed = acc.reduce((sum, item) => sum + item.dash, 0);
    const pct = total > 0 ? slice.value / total : 0;
    const dash = pct * halfCircumference;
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
        <div className="flex shrink-0 items-center gap-1.5">
          {headerControl}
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

      <div className="mt-3 flex flex-1 flex-col items-center justify-center gap-4">
        <div className="relative h-[126px] w-full max-w-[250px]">
          <svg
            viewBox="0 0 220 116"
            className="size-full overflow-visible"
            role="img"
            aria-label={title}
          >
            <defs>
              {segments.map((seg) => (
                <linearGradient
                  key={`sg-${seg.id}`}
                  id={`${baseId}-sg-${seg.id}`}
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="0%"
                >
                  <stop offset="0%" stopColor={seg.color} />
                  <stop offset="100%" stopColor={seg.gradientTo ?? seg.color} />
                </linearGradient>
              ))}
            </defs>

            {/* Track + subtle inner guide arc */}
            <path
              d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
              fill="none"
              stroke="var(--muted)"
              strokeWidth={strokeWidth}
              strokeLinecap="butt"
            />
            <path
              d={`M ${cx - (r - strokeWidth / 2 - 7)} ${cy} A ${r - strokeWidth / 2 - 7} ${r - strokeWidth / 2 - 7} 0 0 1 ${cx + (r - strokeWidth / 2 - 7)} ${cy}`}
              fill="none"
              stroke="var(--border)"
              strokeWidth="1"
              strokeDasharray="2 4"
              opacity="0.7"
            />

            {segments.map((seg) => {
              const isSelected = activeId === seg.id;
              const isDimmed = activeId !== null && !isSelected;
              const visibleDash = Math.max(0.5, seg.dash - gap);
              return (
                <path
                  key={seg.id}
                  d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
                  fill="none"
                  stroke={`url(#${baseId}-sg-${seg.id})`}
                  strokeWidth={isSelected ? strokeWidth + 5 : strokeWidth}
                  strokeDasharray={`${visibleDash} ${halfCircumference * 2}`}
                  strokeDashoffset={seg.offset - gap / 2}
                  strokeLinecap="butt"
                  role={seg.href ? "link" : undefined}
                  aria-label={
                    seg.href
                      ? `${seg.label}: ${seg.value.toLocaleString("en-IN")} (${seg.pct}%) — open`
                      : `${seg.label}: ${seg.value.toLocaleString("en-IN")} (${seg.pct}%)`
                  }
                  tabIndex={0}
                  className="cursor-pointer transition-[stroke-width,opacity,filter] duration-200 focus:outline-none"
                  style={{
                    opacity: isDimmed ? 0.25 : 1,
                    filter: isSelected
                      ? `drop-shadow(0 0 8px color-mix(in srgb, ${seg.color} 40.000%, transparent))`
                      : "none",
                  }}
                  onMouseEnter={() => setActiveId(seg.id)}
                  onMouseLeave={() => setActiveId(null)}
                  onFocus={() => setActiveId(seg.id)}
                  onBlur={() => setActiveId(null)}
                  onClick={() => {
                    if (seg.href) router.push(seg.href);
                  }}
                  onKeyDown={(event) => {
                    if (seg.href && (event.key === "Enter" || event.key === " ")) {
                      event.preventDefault();
                      router.push(seg.href);
                    }
                  }}
                />
              );
            })}
          </svg>

          <div className="pointer-events-none absolute inset-x-0 bottom-1.5 flex flex-col items-center text-center">
            <span
              className="text-[32px] font-black leading-none tracking-[-0.04em] tabular-nums transition-colors duration-200"
              style={{ color: activeSlice ? activeSlice.color : undefined }}
            >
              {activeSlice
                ? activeSlice.value.toLocaleString("en-IN")
                : centerValue}
            </span>
            <span className="mt-1 text-[11px] font-semibold text-muted-foreground">
              {activeSlice
                ? `${activeSlice.label} · ${Math.round((activeSlice.value / Math.max(1, total)) * 100)}% of count`
                : centerLabel}
            </span>
          </div>
        </div>

        <ul className="grid w-full min-w-0 grid-cols-2 gap-2">
          {segments.length ? (
            segments.map((seg) => {
              const isSelected = activeId === seg.id;
              const isDimmed = activeId !== null && !isSelected;
              const sharedClass = cn(
                "group flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isSelected ? "-translate-y-0.5 shadow-sm" : "hover:-translate-y-0.5",
              );
              const tileStyle = {
                backgroundColor: isSelected ? `color-mix(in srgb, ${seg.color} 9.412%, transparent)` : `color-mix(in srgb, ${seg.color} 4.706%, transparent)`,
                borderColor: isSelected ? `color-mix(in srgb, ${seg.color} 40.000%, transparent)` : `color-mix(in srgb, ${seg.color} 14.902%, transparent)`,
                opacity: isDimmed ? 0.55 : 1,
              };
              const inner = (
                <>
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-full ring-2 ring-white/80 dark:ring-slate-900"
                      style={{
                        background: `linear-gradient(135deg, ${seg.color}, ${seg.gradientTo ?? seg.color})`,
                      }}
                      aria-hidden="true"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold leading-tight text-foreground">
                        {seg.label}
                      </span>
                      <span className="block text-[10px] font-medium tabular-nums text-muted-foreground">
                        {seg.pct}% share
                      </span>
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-extrabold tabular-nums text-foreground">
                    {seg.value.toLocaleString("en-IN")}
                  </span>
                </>
              );
              return (
                <li key={seg.id} className="min-w-0">
                  {seg.href ? (
                    <Link
                      href={seg.href}
                      style={tileStyle}
                      onMouseEnter={() => setActiveId(seg.id)}
                      onMouseLeave={() => setActiveId(null)}
                      onFocus={() => setActiveId(seg.id)}
                      onBlur={() => setActiveId(null)}
                      className={sharedClass}
                    >
                      {inner}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      style={tileStyle}
                      onMouseEnter={() => setActiveId(seg.id)}
                      onMouseLeave={() => setActiveId(null)}
                      onFocus={() => setActiveId(seg.id)}
                      onBlur={() => setActiveId(null)}
                      className={sharedClass}
                    >
                      {inner}
                    </button>
                  )}
                </li>
              );
            })
          ) : (
            <li className="col-span-2 flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border/80 bg-muted/20 px-3 py-3 text-center">
              <span className="text-xs font-medium text-muted-foreground">
                No fee installments generated yet
              </span>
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

      {footer ? <div className="mt-4 border-t border-border/70 pt-3">{footer}</div> : null}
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
  href?: string;
};

export function InteractiveBarChartCard({
  eyebrow,
  title,
  deltaText,
  deltaDirection = "flat",
  bars,
  target,
  href,
  ctaLabel,
  footer,
  className,
}: {
  eyebrow: string;
  title: string;
  deltaText?: string;
  deltaDirection?: "up" | "down" | "flat";
  bars: BarDatum[];
  target?: { value: number; label: string };
  href?: string;
  ctaLabel?: string;
  footer?: ReactNode;
  className?: string;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const targetVal = target && target.value > 0 ? target.value : 0;
  const max = Math.max(
    ...bars.map((bar) => Math.max(0, bar.value)),
    targetVal,
    1,
  );
  const hovered = bars.find((bar) => bar.id === hoveredId) ?? bars[0] ?? null;

  const DeltaIcon =
    deltaDirection === "up"
      ? ArrowUpRight
      : deltaDirection === "down"
        ? ArrowDownRight
        : Minus;

  const targetBottomPct = targetVal > 0 ? Math.min(96, Math.round((targetVal / max) * 100)) : 0;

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
      <div className="relative mt-4 flex h-[142px] items-end gap-3 border-b border-border/70 px-1 pb-0 sm:gap-5">
        {targetVal > 0 ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-emerald-600/70"
            style={{ bottom: `${targetBottomPct}%` }}
          >
            <span className="absolute right-0 -top-4 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300">
              {target?.label}
            </span>
          </div>
        ) : null}

        {bars.map((bar) => {
          const pct = Math.max(
            bar.value > 0 ? 8 : 3,
            Math.round((Math.max(0, bar.value) / max) * 100),
          );
          const active = hoveredId === bar.id;
          const dimmed = hoveredId !== null && !active;
          const sharedClass =
            "group relative z-0 flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring";
          const content = (
            <>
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
                  background: `linear-gradient(180deg, ${bar.color} 0%, color-mix(in srgb, ${bar.color} 80.000%, transparent) 100%)`,
                  opacity: dimmed ? 0.35 : 1,
                  transform: active ? "translateY(-2px)" : "none",
                }}
              />
            </>
          );

          return bar.href ? (
            <Link
              key={bar.id}
              href={bar.href}
              aria-label={`${bar.label}: ${bar.displayValue}${bar.note ? ` (${bar.note})` : ""}`}
              onMouseEnter={() => setHoveredId(bar.id)}
              onMouseLeave={() => setHoveredId(null)}
              onFocus={() => setHoveredId(bar.id)}
              onBlur={() => setHoveredId(null)}
              className={sharedClass}
            >
              {content}
            </Link>
          ) : (
            <button
              key={bar.id}
              type="button"
              onMouseEnter={() => setHoveredId(bar.id)}
              onMouseLeave={() => setHoveredId(null)}
              onFocus={() => setHoveredId(bar.id)}
              onBlur={() => setHoveredId(null)}
              className={sharedClass}
            >
              {content}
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

      {footer ? <div className="mt-3.5 border-t border-border/70 pt-3">{footer}</div> : null}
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

export type TrendTab = {
  id: string;
  label: string;
  color: string;
  points: AreaPoint[];
  pointsByRange?: Record<string, AreaPoint[]>;
  targetValue?: number;
  targetLabel?: string;
  emptyText: string;
  emptyActionLabel?: string;
  emptyActionHref?: string;
  unitSuffix?: string;
};

export function InteractiveAreaTrendCard({
  eyebrow,
  title,
  tabs,
  rangeOptions,
  defaultRangeId,
  className,
}: {
  eyebrow: string;
  title: string;
  tabs: TrendTab[];
  rangeOptions?: Array<{ id: string; label: string }>;
  defaultRangeId?: string;
  className?: string;
}) {
  const [activeTabId, setActiveTabId] = useState(tabs[0]?.id ?? "");
  const [activeRangeId, setActiveRangeId] = useState(
    defaultRangeId ?? rangeOptions?.[0]?.id ?? "",
  );
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const gradientId = useId();

  const tab = tabs.find((item) => item.id === activeTabId) ?? tabs[0];
  const points =
    tab?.pointsByRange && activeRangeId
      ? (tab.pointsByRange[activeRangeId] ?? tab.points)
      : (tab?.points ?? []);

  const activeIndex =
    hoveredIndex !== null && hoveredIndex < points.length
      ? hoveredIndex
      : points.length - 1;
  const activePoint = activeIndex >= 0 ? points[activeIndex] : null;

  const width = 560;
  const height = 165;
  const padLeft = 10;
  const padRight = 10;
  const padTop = 18;
  const padBottom = 10;

  const targetValue =
    tab?.targetValue !== undefined && tab.targetValue > 0 ? tab.targetValue : null;
  const values = points.map((pt) => pt.value);
  const rawMin = values.length
    ? Math.min(...values, ...(targetValue !== null ? [targetValue] : []))
    : 0;
  const rawMax = values.length
    ? Math.max(...values, ...(targetValue !== null ? [targetValue] : []))
    : 100;
  const padRange = Math.max(
    (rawMax - rawMin) * 0.18,
    rawMax === 0 ? 10 : rawMax * 0.08,
  );
  const min = Math.max(0, rawMin - padRange);
  const max = rawMax + padRange;
  const span = max - min || 1;
  const stepX =
    points.length > 1 ? (width - padLeft - padRight) / (points.length - 1) : 0;

  const coords = points.map((pt, index) => {
    const x = points.length === 1 ? width / 2 : padLeft + index * stepX;
    const y =
      height - padBottom - ((pt.value - min) / span) * (height - padTop - padBottom);
    return { x, y, pt };
  });

  const targetY =
    targetValue !== null
      ? height -
        padBottom -
        ((targetValue - min) / span) * (height - padTop - padBottom)
      : null;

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
  const areaPath =
    coords.length >= 2
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height - padBottom} L ${coords[0].x.toFixed(1)} ${height - padBottom} Z`
      : "";

  const activeCoord = activeIndex >= 0 ? coords[activeIndex] : null;

  const tickIndices = new Set<number>();
  if (points.length > 0) {
    tickIndices.add(0);
    tickIndices.add(points.length - 1);
    if (points.length >= 4) {
      tickIndices.add(Math.floor((points.length - 1) / 3));
      tickIndices.add(Math.floor(((points.length - 1) * 2) / 3));
    } else if (points.length === 3) {
      tickIndices.add(1);
    }
  }
  const tickPoints = [...tickIndices]
    .sort((a, b) => a - b)
    .map((index) => points[index]);

  return (
    <section
      className={cn("premium-card flex min-w-0 flex-col rounded-2xl p-5", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            {eyebrow}
          </p>
          <h2 className="mt-0.5 truncate text-base font-bold tracking-tight text-foreground">
            {title}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {rangeOptions && rangeOptions.length > 1 ? (
            <div
              role="group"
              aria-label="Trend time range"
              className="inline-flex rounded-xl border border-border/80 bg-muted/70 p-0.5"
            >
              {rangeOptions.map((option) => {
                const selected = option.id === activeRangeId;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setActiveRangeId(option.id);
                      setHoveredIndex(null);
                    }}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all",
                      selected
                        ? "bg-card text-foreground shadow-sm ring-1 ring-border/70"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          ) : null}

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
      </div>

      {points.length >= 2 && tab ? (
        <>
          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="text-2xl font-black tracking-[-0.03em] tabular-nums text-foreground">
                {activePoint?.displayValue ?? "—"}
              </span>
              {activePoint ? (
                <span className="text-xs font-medium text-muted-foreground">
                  {activePoint.axisLabel ?? activePoint.label}
                  {activePoint.sublabel ? ` · ${activePoint.sublabel}` : ""}
                </span>
              ) : null}
            </div>
            {tab.targetLabel ? (
              <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-500/20 dark:text-emerald-300">
                {tab.targetLabel}
              </span>
            ) : (
              <span className="text-[11px] font-medium text-muted-foreground">
                Hover, tap, or focus points
              </span>
            )}
          </div>

          <div
            className="relative mt-2 w-full"
            onMouseLeave={() => setHoveredIndex(null)}
          >
            <svg
              viewBox={`0 0 ${width} ${height}`}
              preserveAspectRatio="none"
              className="h-[175px] w-full overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={tab.color} stopOpacity="0.26" />
                  <stop offset="100%" stopColor={tab.color} stopOpacity="0.01" />
                </linearGradient>
              </defs>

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

              {targetY !== null ? (
                <line
                  x1={padLeft}
                  x2={width - padRight}
                  y1={targetY}
                  y2={targetY}
                  stroke="#059669"
                  strokeDasharray="5 4"
                  strokeWidth="1.5"
                  opacity="0.8"
                  vectorEffect="non-scaling-stroke"
                />
              ) : null}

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
            </svg>

            {/* Accessible interactive dot buttons overlaid in HTML so circles never distort */}
            <div className="absolute inset-x-0 top-0 h-[175px]">
              {coords.map(({ x, y, pt }, index) => {
                const isActive = index === activeIndex;
                return (
                  <button
                    key={`pt-${pt.label}-${index}`}
                    type="button"
                    aria-label={`${pt.axisLabel ?? pt.label}: ${pt.displayValue}${pt.sublabel ? ` (${pt.sublabel})` : ""}`}
                    onMouseEnter={() => setHoveredIndex(index)}
                    onFocus={() => setHoveredIndex(index)}
                    onClick={() => setHoveredIndex(index)}
                    className="group absolute -translate-x-1/2 -translate-y-1/2 flex size-7 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    style={{
                      left: `${(x / width) * 100}%`,
                      top: `${(y / height) * 100}%`,
                    }}
                  >
                    <span
                      className="block rounded-full border-2 transition-all duration-150"
                      style={{
                        width: isActive ? 11 : 6,
                        height: isActive ? 11 : 6,
                        borderColor: tab.color,
                        backgroundColor: isActive ? tab.color : "var(--card)",
                        boxShadow: isActive ? `0 0 0 4px color-mix(in srgb, ${tab.color} 14.902%, transparent)` : "none",
                      }}
                    />
                  </button>
                );
              })}
            </div>

            <div className="mt-1 flex items-center justify-between gap-2 text-[11px] font-medium text-muted-foreground">
              {tickPoints.map((pt, index) => (
                <span key={`${pt.label}-${index}`} className="shrink-0 tabular-nums">
                  {pt.label}
                </span>
              ))}
            </div>
          </div>
        </>
      ) : (
        <div className="mt-4 flex h-[200px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border/80 bg-muted/20 p-5 text-center">
          <p className="max-w-sm text-sm font-medium text-muted-foreground">
            {points.length === 1 && activePoint
              ? `Only 1 day recorded so far (${activePoint.label}: ${activePoint.displayValue}). Record another day to see the trend.`
              : (tab?.emptyText ?? "Not enough data points yet.")}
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
  color = "var(--primary)",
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

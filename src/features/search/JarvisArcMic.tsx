"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

export type JarvisReactorState = "idle" | "listening" | "thinking" | "ready" | "error";

const SEGMENT_COUNT = 24;
const SEGMENTS = Array.from({ length: SEGMENT_COUNT }, (_, i) => i * (360 / SEGMENT_COUNT));

const STATE_PALETTE: Record<
  JarvisReactorState,
  {
    primary: string;
    secondary: string;
    highlight: string;
    aura: string;
    coreTop: string;
    coreMid: string;
    coreEnd: string;
    hexStroke: string;
    spinClass: string;
    triClass: string;
  }
> = {
  idle: {
    primary: "#22d3ee",
    secondary: "#38bdf8",
    highlight: "#e0f2fe",
    aura: "rgba(34, 211, 238, 0.28)",
    coreTop: "#082f49",
    coreMid: "#02131f",
    coreEnd: "#000a12",
    hexStroke: "rgba(56, 189, 248, 0.22)",
    spinClass: "schooldb-jarvis-spin",
    triClass: "schooldb-jarvis-tri",
  },
  listening: {
    primary: "#22d3ee",
    secondary: "#38bdf8",
    highlight: "#e0f2fe",
    aura: "rgba(34, 211, 238, 0.44)",
    coreTop: "#0c4a6e",
    coreMid: "#031826",
    coreEnd: "#000c14",
    hexStroke: "rgba(56, 189, 248, 0.30)",
    spinClass: "schooldb-jarvis-spin-fast",
    triClass: "schooldb-jarvis-tri-fast",
  },
  thinking: {
    primary: "#f59e0b",
    secondary: "#fbbf24",
    highlight: "#fef3c7",
    aura: "rgba(245, 158, 11, 0.40)",
    coreTop: "#451a03",
    coreMid: "#1f0c02",
    coreEnd: "#0d0501",
    hexStroke: "rgba(251, 191, 36, 0.28)",
    spinClass: "schooldb-jarvis-spin-fast",
    triClass: "schooldb-jarvis-tri-fast",
  },
  ready: {
    primary: "#10b981",
    secondary: "#34d399",
    highlight: "#d1fae5",
    aura: "rgba(16, 185, 129, 0.40)",
    coreTop: "#064e3b",
    coreMid: "#022119",
    coreEnd: "#01100c",
    hexStroke: "rgba(52, 211, 153, 0.28)",
    spinClass: "schooldb-jarvis-spin",
    triClass: "schooldb-jarvis-tri",
  },
  error: {
    primary: "#f43f5e",
    secondary: "#fb7185",
    highlight: "#ffe4e6",
    aura: "rgba(244, 63, 94, 0.38)",
    coreTop: "#4c0519",
    coreMid: "#22030c",
    coreEnd: "#0f0105",
    hexStroke: "rgba(251, 113, 133, 0.28)",
    spinClass: "schooldb-jarvis-spin",
    triClass: "schooldb-jarvis-tri-fast",
  },
};

export function JarvisArcReactor({
  listening = false,
  state,
  audioLevel = 0,
  size = "md",
  className,
}: {
  listening?: boolean;
  state?: JarvisReactorState;
  /** Normalized microphone energy between 0 and 1. */
  audioLevel?: number;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const effectiveState: JarvisReactorState = state ?? (listening ? "listening" : "idle");
  const palette = STATE_PALETTE[effectiveState];
  const level = Math.max(0, Math.min(1, audioLevel));
  const uid = useId().replace(/:/g, "");
  const coreBgId = `jarvis-core-bg-${uid}`;
  const triGlowId = `jarvis-tri-glow-${uid}`;
  const neonId = `jarvis-neon-${uid}`;
  const hexId = `jarvis-hex-${uid}`;
  const dim = size === "sm" ? "size-7" : size === "lg" ? "size-28" : "size-16";

  const auraScale = 1 + level * 0.22;
  const ringScale = 1 + level * 0.045;
  const triScale = 1 + level * 0.08;
  const isActive = effectiveState === "listening" || effectiveState === "thinking";

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center rounded-full select-none",
        dim,
        className,
      )}
      aria-hidden="true"
    >
      {/* Audio-reactive circular ambient glow (NO outer square) */}
      <span
        className="pointer-events-none absolute inset-0 rounded-full transition-all duration-100"
        style={{
          opacity: isActive ? 0.72 + level * 0.28 : 0.65,
          transform: `scale(${auraScale})`,
          background: `radial-gradient(circle, ${palette.aura} 0%, ${palette.aura.replace(/[\d.]+\)$/, "0.14)")} 52%, transparent 74%)`,
        }}
      />

      <svg
        viewBox="0 0 120 120"
        className="relative size-full overflow-visible transition-transform duration-100"
        style={{ transform: `scale(${ringScale})` }}
        fill="none"
      >
        <defs>
          <radialGradient id={coreBgId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={palette.coreTop} stopOpacity="0.96" />
            <stop offset="70%" stopColor={palette.coreMid} stopOpacity="0.96" />
            <stop offset="100%" stopColor={palette.coreEnd} stopOpacity="0.99" />
          </radialGradient>
          <linearGradient id={triGlowId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={palette.highlight} />
            <stop offset="50%" stopColor={palette.primary} />
            <stop offset="100%" stopColor={palette.secondary} />
          </linearGradient>
          <filter id={neonId} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation={2.4 + level * 1.4} result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <pattern id={hexId} width="10" height="8.66" patternUnits="userSpaceOnUse">
            <path
              d="M5 0L10 2.5V6.16L5 8.66L0 6.16V2.5Z"
              fill="none"
              stroke={palette.hexStroke}
              strokeWidth="0.6"
            />
          </pattern>
        </defs>

        {/* Continuous rotating segmented outer circle ring */}
        <g
          className={palette.spinClass}
          style={{ transformOrigin: "60px 60px" }}
        >
          {SEGMENTS.map((deg, idx) => {
            const energyBoost = level > 0.05 ? Math.sin(idx * 0.9 + level * 8) * 0.14 : 0;
            const opacity = deg % 90 === 0 ? 0.22 : Math.max(0.45, Math.min(1, 0.88 + energyBoost + level * 0.12));
            return (
              <rect
                key={deg}
                x="56.5"
                y={5 - level * 1.8}
                width="7"
                height={14 + level * 2.2}
                rx="1.2"
                fill={palette.primary}
                fillOpacity={opacity}
                transform={`rotate(${deg} 60 60)`}
                filter={`url(#${neonId})`}
              />
            );
          })}
          {/* Outer hairline tracking circle */}
          <circle
            cx="60"
            cy="60"
            r="56.5"
            stroke={palette.secondary}
            strokeOpacity="0.68"
            strokeWidth="1.2"
          />
          {/* Inner hairline bezel */}
          <circle
            cx="60"
            cy="60"
            r="38"
            stroke={palette.highlight}
            strokeOpacity="0.82"
            strokeWidth="1.6"
          />
        </g>

        {/* Circular dark core with subtle hex mesh */}
        <circle cx="60" cy="60" r="35" fill={`url(#${coreBgId})`} />
        <circle cx="60" cy="60" r="35" fill={`url(#${hexId})`} />
        <circle
          cx="60"
          cy="60"
          r="35"
          stroke={palette.primary}
          strokeWidth={1.8 + level * 0.9}
          filter={`url(#${neonId})`}
        />

        {/* Inverted neon triangle that blinks: shine -> normal -> shine (and reacts to voice) */}
        <g
          className={palette.triClass}
          style={{ transformOrigin: "60px 62px" }}
        >
          <g
            style={{
              transformOrigin: "60px 62px",
              transform: `scale(${triScale})`,
              transition: "transform 90ms ease-out",
            }}
          >
            <path
              d="M39 48.5 L81 48.5 Q85 48.5 83 52 L62 86 Q60 89.5 58 86 L37 52 Q35 48.5 39 48.5 Z"
              fill={palette.coreMid}
              stroke={`url(#${triGlowId})`}
              strokeWidth={3.6 + level * 1.1}
              strokeLinejoin="round"
              filter={`url(#${neonId})`}
            />
          </g>
        </g>
      </svg>
    </span>
  );
}

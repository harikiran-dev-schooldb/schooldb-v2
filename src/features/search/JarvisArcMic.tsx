"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

const SEGMENT_COUNT = 24;
const SEGMENTS = Array.from({ length: SEGMENT_COUNT }, (_, i) => i * (360 / SEGMENT_COUNT));

export function JarvisArcReactor({
  listening = false,
  size = "md",
  className,
}: {
  listening?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const coreBgId = `jarvis-core-bg-${uid}`;
  const triGlowId = `jarvis-tri-glow-${uid}`;
  const neonId = `jarvis-neon-${uid}`;
  const hexId = `jarvis-hex-${uid}`;
  const dim = size === "sm" ? "size-7" : size === "lg" ? "size-28" : "size-16";

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center rounded-full select-none",
        dim,
        className,
      )}
      aria-hidden="true"
    >
      {/* Subtle circular ambient cyan glow (NO outer square) */}
      <span
        className={cn(
          "pointer-events-none absolute inset-0 rounded-full transition-opacity duration-300",
          listening ? "opacity-100" : "opacity-65",
        )}
        style={{
          background:
            "radial-gradient(circle, rgba(34, 211, 238, 0.34) 0%, rgba(14, 165, 233, 0.14) 52%, transparent 74%)",
        }}
      />

      <svg
        viewBox="0 0 120 120"
        className="relative size-full overflow-visible"
        fill="none"
      >
        <defs>
          <radialGradient id={coreBgId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#082f49" stopOpacity="0.95" />
            <stop offset="70%" stopColor="#02131f" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#000a12" stopOpacity="0.98" />
          </radialGradient>
          <linearGradient id={triGlowId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#e0f2fe" />
            <stop offset="50%" stopColor="#22d3ee" />
            <stop offset="100%" stopColor="#38bdf8" />
          </linearGradient>
          <filter id={neonId} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <pattern id={hexId} width="10" height="8.66" patternUnits="userSpaceOnUse">
            <path
              d="M5 0L10 2.5V6.16L5 8.66L0 6.16V2.5Z"
              fill="none"
              stroke="rgba(56,189,248,0.22)"
              strokeWidth="0.6"
            />
          </pattern>
        </defs>

        {/* Continuous rotating segmented outer circle ring */}
        <g
          className={cn(
            listening ? "schooldb-jarvis-spin-fast" : "schooldb-jarvis-spin",
          )}
          style={{ transformOrigin: "60px 60px" }}
        >
          {SEGMENTS.map((deg) => (
            <rect
              key={deg}
              x="56.5"
              y="5"
              width="7"
              height="14"
              rx="1.2"
              fill="#22d3ee"
              fillOpacity={deg % 90 === 0 ? "0.2" : "0.92"}
              transform={`rotate(${deg} 60 60)`}
              filter={`url(#${neonId})`}
            />
          ))}
          {/* Outer hairline tracking circle */}
          <circle
            cx="60"
            cy="60"
            r="56.5"
            stroke="#38bdf8"
            strokeOpacity="0.65"
            strokeWidth="1.2"
          />
          {/* Inner hairline bezel */}
          <circle
            cx="60"
            cy="60"
            r="38"
            stroke="#7dd3fc"
            strokeOpacity="0.85"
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
          stroke="#22d3ee"
          strokeWidth="1.8"
          filter={`url(#${neonId})`}
        />

        {/* Inverted neon triangle that blinks: shine -> normal -> shine */}
        <g
          className={cn(
            listening ? "schooldb-jarvis-tri-fast" : "schooldb-jarvis-tri",
          )}
          style={{ transformOrigin: "60px 62px" }}
        >
          <path
            d="M39 48.5 L81 48.5 Q85 48.5 83 52 L62 86 Q60 89.5 58 86 L37 52 Q35 48.5 39 48.5 Z"
            fill="#02131f"
            stroke={`url(#${triGlowId})`}
            strokeWidth="3.6"
            strokeLinejoin="round"
            filter={`url(#${neonId})`}
          />
        </g>
      </svg>
    </span>
  );
}

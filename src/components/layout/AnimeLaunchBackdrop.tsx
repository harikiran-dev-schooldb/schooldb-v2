"use client";

const SPARKS = [
  { angle: 12, dist: 112, delay: "0ms", size: 10 },
  { angle: 44, dist: 138, delay: "60ms", size: 7 },
  { angle: 78, dist: 106, delay: "120ms", size: 9 },
  { angle: 114, dist: 142, delay: "30ms", size: 8 },
  { angle: 148, dist: 116, delay: "90ms", size: 11 },
  { angle: 186, dist: 134, delay: "150ms", size: 7 },
  { angle: 222, dist: 118, delay: "45ms", size: 9 },
  { angle: 258, dist: 144, delay: "110ms", size: 8 },
  { angle: 294, dist: 108, delay: "75ms", size: 10 },
  { angle: 332, dist: 136, delay: "20ms", size: 7 },
] as const;

export function AnimeLaunchBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {/* Subtle 3D perspective floor grid */}
      <div className="schooldb-workspace-grid absolute inset-0" />

      {/* Manga radial speed lines bursting from the center emblem */}
      <div className="schooldb-anime-speedlines absolute left-1/2 top-1/2 size-[160vmax] -translate-x-1/2 -translate-y-1/2" />

      {/* Central energy flare */}
      <div className="schooldb-workspace-launch-flare absolute left-1/2 top-1/2 size-56 -translate-x-1/2 -translate-y-1/2 rounded-full" />

      {/* Expanding shockwave rings */}
      <div className="schooldb-anime-shockwave schooldb-anime-shockwave-one absolute left-1/2 top-1/2 size-44 -translate-x-1/2 -translate-y-1/2 rounded-full" />
      <div className="schooldb-anime-shockwave schooldb-anime-shockwave-two absolute left-1/2 top-1/2 size-44 -translate-x-1/2 -translate-y-1/2 rounded-full" />

      {/* Twin diagonal anime energy slashes */}
      <div className="schooldb-anime-slash schooldb-anime-slash-one" />
      <div className="schooldb-anime-slash schooldb-anime-slash-two" />

      {/* Crisp corner anime frame marks */}
      <span className="absolute left-5 top-5 h-8 w-8 border-l-2 border-t-2 border-primary/50 sm:left-8 sm:top-8" />
      <span className="absolute right-5 top-5 h-8 w-8 border-r-2 border-t-2 border-primary/50 sm:right-8 sm:top-8" />
      <span className="absolute bottom-5 left-5 h-8 w-8 border-b-2 border-l-2 border-brand-accent/55 sm:bottom-8 sm:left-8" />
      <span className="absolute bottom-5 right-5 h-8 w-8 border-b-2 border-r-2 border-brand-accent/55 sm:bottom-8 sm:right-8" />
    </div>
  );
}

export function AnimeEmblemSparks() {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
      {SPARKS.map((spark) => (
        <span
          key={spark.angle}
          className="schooldb-anime-spark absolute"
          style={
            {
              width: `${spark.size}px`,
              height: `${spark.size}px`,
              animationDelay: spark.delay,
              "--spark-angle": `${spark.angle}deg`,
              "--spark-dist": `${spark.dist}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

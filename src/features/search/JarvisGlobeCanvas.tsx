"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import type { JarvisReactorState } from "./JarvisArcMic";

type Rgb = [number, number, number];

const STATE_COLORS: Record<
  JarvisReactorState,
  { core: Rgb; bright: Rgb; deep: Rgb; glow: string }
> = {
  idle: {
    core: [0, 216, 214],
    bright: [148, 252, 248],
    deep: [6, 78, 86],
    glow: "rgba(0, 216, 214, 0.20)",
  },
  listening: {
    core: [24, 240, 232],
    bright: [191, 254, 254],
    deep: [8, 102, 112],
    glow: "rgba(24, 240, 232, 0.28)",
  },
  thinking: {
    core: [245, 178, 36],
    bright: [254, 240, 178],
    deep: [110, 62, 6],
    glow: "rgba(245, 178, 36, 0.24)",
  },
  ready: {
    core: [34, 217, 152],
    bright: [186, 252, 224],
    deep: [6, 92, 66],
    glow: "rgba(34, 217, 152, 0.25)",
  },
  error: {
    core: [244, 63, 94],
    bright: [255, 198, 208],
    deep: [110, 14, 34],
    glow: "rgba(244, 63, 94, 0.24)",
  },
};

function rgba([r, g, b]: Rgb, a: number): string {
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}

// Precompute latitude/longitude geodesic sphere geometry once at module scope.
const SPHERE_LATS = 7;
const SPHERE_LONS = 14;
type Vec3 = { x: number; y: number; z: number };

const GLOBE_NODES: Vec3[][] = [];
for (let i = 0; i <= SPHERE_LATS; i += 1) {
  const phi = (i / SPHERE_LATS) * Math.PI;
  const row: Vec3[] = [];
  for (let j = 0; j < SPHERE_LONS; j += 1) {
    const theta = (j / SPHERE_LONS) * Math.PI * 2 + (i % 2 === 0 ? 0 : Math.PI / SPHERE_LONS);
    row.push({
      x: Math.sin(phi) * Math.cos(theta),
      y: Math.cos(phi),
      z: Math.sin(phi) * Math.sin(theta),
    });
  }
  GLOBE_NODES.push(row);
}

// Subtle floating star-like holographic dust around the globe
const DUST_PARTICLES = Array.from({ length: 48 }, (_, idx) => {
  const angle = (idx * 2.39996) % (Math.PI * 2);
  const dist = 0.28 + ((idx * 37) % 100) / 145;
  return {
    angle,
    dist,
    size: 0.8 + (idx % 3) * 0.55,
    speed: (idx % 2 === 0 ? 1 : -1) * (0.04 + (idx % 5) * 0.015),
    phase: idx * 1.1,
  };
});

const CRIMSON_COLORS: Record<
  JarvisReactorState,
  { core: Rgb; bright: Rgb; deep: Rgb; glow: string }
> = {
  idle: {
    core: [225, 29, 72],
    bright: [255, 165, 180],
    deep: [76, 5, 25],
    glow: "rgba(225, 29, 72, 0.24)",
  },
  listening: {
    core: [255, 42, 76],
    bright: [255, 196, 206],
    deep: [98, 8, 28],
    glow: "rgba(255, 42, 76, 0.34)",
  },
  thinking: {
    core: [255, 108, 28],
    bright: [255, 214, 170],
    deep: [108, 32, 6],
    glow: "rgba(255, 108, 28, 0.28)",
  },
  ready: {
    core: [255, 48, 82],
    bright: [255, 205, 214],
    deep: [96, 10, 30],
    glow: "rgba(255, 48, 82, 0.30)",
  },
  error: {
    core: [244, 63, 94],
    bright: [255, 210, 220],
    deep: [110, 14, 34],
    glow: "rgba(244, 63, 94, 0.26)",
  },
};

export function JarvisGlobeCanvas({
  state = "listening",
  theme = "cyan",
  floating = false,
  audioLevel = 0,
  size = 440,
  className,
}: {
  state?: JarvisReactorState;
  theme?: "cyan" | "crimson";
  /** Adds a soft circular radial core contrast halo so the hologram pops over transparent/light backgrounds. */
  floating?: boolean;
  audioLevel?: number;
  size?: number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<JarvisReactorState>(state);
  const themeRef = useRef<"cyan" | "crimson">(theme);
  const floatingRef = useRef(floating);
  const audioRef = useRef(audioLevel);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    floatingRef.current = floating;
  }, [floating]);

  useEffect(() => {
    audioRef.current = audioLevel;
  }, [audioLevel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let t = 0;
    let smoothLevel = 0;
    let lastTime = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const side = Math.max(180, Math.round(rect.width || size));
      canvas.width = side * dpr;
      canvas.height = side * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const rotate3D = (v: Vec3, ry: number, rx: number): Vec3 => {
      const cosy = Math.cos(ry);
      const siny = Math.sin(ry);
      const x1 = v.x * cosy + v.z * siny;
      const z1 = -v.x * siny + v.z * cosy;
      const cosx = Math.cos(rx);
      const sinx = Math.sin(rx);
      const y2 = v.y * cosx - z1 * sinx;
      const z2 = v.y * sinx + z1 * cosx;
      return { x: x1, y: y2, z: z2 };
    };

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const curState = stateRef.current;
      const pal =
        themeRef.current === "crimson"
          ? CRIMSON_COLORS[curState]
          : STATE_COLORS[curState];
      const targetLevel = Math.max(0, Math.min(1, audioRef.current));
      smoothLevel += (targetLevel - smoothLevel) * Math.min(1, dt * 10);

      const speedMult =
        curState === "thinking" ? 1.8 : curState === "listening" ? 1.25 : 0.72;
      if (!reduceMotion) {
        t += dt * speedMult;
      }

      const w = canvas.width / Math.min(window.devicePixelRatio || 1, 2);
      const h = canvas.height / Math.min(window.devicePixelRatio || 1, 2);
      const cx = w / 2;
      const cy = h / 2;
      const R = Math.min(w, h) * 0.44;

      ctx.clearRect(0, 0, w, h);
      ctx.save();

      // 0. When floating directly over a light/transparent page, add a soft circular contrast aura
      // strictly behind the globe silhouette (no box, no rectangle, fades cleanly to 0).
      if (floatingRef.current) {
        const isCrimson = themeRef.current === "crimson";
        const disc = ctx.createRadialGradient(cx, cy, R * 0.06, cx, cy, R * 1.06);
        disc.addColorStop(0, isCrimson ? "rgba(32, 3, 10, 0.94)" : "rgba(2, 20, 26, 0.94)");
        disc.addColorStop(0.58, isCrimson ? "rgba(24, 2, 8, 0.84)" : "rgba(2, 16, 22, 0.84)");
        disc.addColorStop(0.82, isCrimson ? "rgba(18, 1, 6, 0.42)" : "rgba(1, 10, 14, 0.42)");
        disc.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = disc;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 1.06, 0, Math.PI * 2);
        ctx.fill();
      }

      // 1. Deep radial holographic ambient glow
      const bgGrad = ctx.createRadialGradient(cx, cy, R * 0.04, cx, cy, R * 1.15);
      bgGrad.addColorStop(0, rgba(pal.core, 0.24 + smoothLevel * 0.14));
      bgGrad.addColorStop(0.32, rgba(pal.deep, 0.22));
      bgGrad.addColorStop(0.68, rgba(pal.deep, 0.08));
      bgGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = bgGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalCompositeOperation = "lighter";

      // 2. Outer 3D wavy particle-mesh torus ribbon (Iron Man 3 JARVIS signature)
      const torusSegs = 88;
      const ribbonStrands = 7;
      const baseOuter = R * 0.86;
      const ribbonThickness = R * (0.14 + smoothLevel * 0.06);
      const waveAmp =
        (curState === "listening"
          ? 0.13 + smoothLevel * 0.18
          : curState === "thinking"
            ? 0.16
            : curState === "ready"
              ? 0.075
              : 0.055) * R;

      const strandPoints: Array<Array<{ x: number; y: number; depth: number; crest: number }>> = [];
      for (let s = 0; s < ribbonStrands; s += 1) {
        const sf = s / (ribbonStrands - 1); // 0..1
        const pts: Array<{ x: number; y: number; depth: number; crest: number }> = [];
        const phaseOffset = sf * 1.65;
        const radialOffset = (sf - 0.5) * ribbonThickness;
        for (let i = 0; i <= torusSegs; i += 1) {
          const a = (i / torusSegs) * Math.PI * 2 + t * 0.18 * (s % 2 === 0 ? 1 : -0.6);
          const wave1 = Math.sin(a * 5 + t * 2.1 + phaseOffset);
          const wave2 = Math.cos(a * 9 - t * 1.6 + phaseOffset * 1.4) * 0.52;
          const wave3 = Math.sin(a * 3 + t * 1.1 - sf * 2.0) * 0.45;
          const disp = (wave1 + wave2 + wave3) * 0.5 * waveAmp;
          const zWave = Math.cos(a * 4 + t * 1.5 + sf * 3.1);
          const rCur = baseOuter + radialOffset + disp;
          const perspective = 1 + zWave * 0.08;
          pts.push({
            x: cx + Math.cos(a) * rCur * perspective,
            y: cy + Math.sin(a) * rCur * perspective,
            depth: (zWave + 1) * 0.5,
            crest: Math.max(0, (disp / Math.max(1, waveAmp) + 0.4) * 0.7),
          });
        }
        strandPoints.push(pts);
      }

      // Draw translucent gossamer contour lines across the 3D ribbon
      for (let s = 0; s < ribbonStrands; s += 1) {
        const pts = strandPoints[s];
        const edgeFade = 1 - Math.abs(s / (ribbonStrands - 1) - 0.5) * 1.15;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i += 1) {
          if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
          else ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.strokeStyle = rgba(
          s === 0 || s === ribbonStrands - 1 ? pal.bright : pal.core,
          (0.16 + smoothLevel * 0.14) * Math.max(0.35, edgeFade),
        );
        ctx.lineWidth = s === 0 || s === ribbonStrands - 1 ? 1.25 : 0.7;
        ctx.stroke();
      }

      // Draw cross-mesh triangulated ribs & luminous particles
      for (let i = 0; i < torusSegs; i += 1) {
        const showRib = i % 2 === 0;
        for (let s = 0; s < ribbonStrands; s += 1) {
          const p = strandPoints[s][i];
          if (showRib && s < ribbonStrands - 1) {
            const pNext = strandPoints[s + 1][i];
            const pDiag = strandPoints[s + 1][i + 1];
            const alpha = (0.045 + p.depth * 0.08 + p.crest * 0.05) * (0.85 + smoothLevel * 0.4);
            ctx.strokeStyle = rgba(pal.core, alpha);
            ctx.lineWidth = 0.55;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(pNext.x, pNext.y);
            ctx.lineTo(pDiag.x, pDiag.y);
            ctx.stroke();
          }

          // Stippled glowing dot
          const dotAlpha = 0.18 + p.depth * 0.42 + p.crest * 0.25 + smoothLevel * 0.14;
          const dotR = 0.65 + p.depth * 0.85 + (s === 0 || s === ribbonStrands - 1 ? 0.35 : 0);
          ctx.fillStyle = rgba(p.crest > 0.75 ? pal.bright : pal.core, Math.min(0.95, dotAlpha));
          ctx.beginPath();
          ctx.arc(p.x, p.y, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Inner concentric HUD hairline rings & scalloped halo
      const ring1 = R * 0.52;
      const ring2 = R * 0.44;
      const ring3 = R * 0.36;

      ctx.strokeStyle = rgba(pal.core, 0.32);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, ring1, 0, Math.PI * 2);
      ctx.stroke();

      // Scalloped soft pulsing inner halo
      const scallops = 24;
      ctx.strokeStyle = rgba(pal.bright, 0.2 + smoothLevel * 0.16);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (let i = 0; i <= scallops * 6; i += 1) {
        const a = (i / (scallops * 6)) * Math.PI * 2 - t * 0.22;
        const r = ring2 + Math.sin(a * scallops) * (R * 0.012) * (1 + smoothLevel * 0.6);
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Counter-rotating segmented arc brackets
      const arcs = [
        { r: ring1 * 1.07, start: t * 0.42, span: 0.95, width: 2.2, alpha: 0.58 },
        { r: ring1 * 1.07, start: t * 0.42 + Math.PI, span: 0.85, width: 2.2, alpha: 0.58 },
        { r: ring3 * 1.08, start: -t * 0.65, span: 1.25, width: 2.6, alpha: 0.65 },
        { r: ring3 * 1.08, start: -t * 0.65 + 2.5, span: 0.9, width: 1.5, alpha: 0.45 },
        { r: ring3 * 1.08, start: -t * 0.65 + 4.3, span: 0.7, width: 2.0, alpha: 0.52 },
      ];
      for (const arc of arcs) {
        ctx.strokeStyle = rgba(pal.bright, arc.alpha + smoothLevel * 0.16);
        ctx.lineWidth = arc.width;
        ctx.lineCap = "butt";
        ctx.beginPath();
        ctx.arc(cx, cy, arc.r, arc.start, arc.start + arc.span);
        ctx.stroke();
      }

      // Fine horizontal crosshair hairlines flanking the globe
      ctx.strokeStyle = rgba(pal.core, 0.28);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(cx - ring1 * 1.28, cy);
      ctx.lineTo(cx - ring1 * 0.98, cy);
      ctx.moveTo(cx + ring1 * 0.98, cy);
      ctx.lineTo(cx + ring1 * 1.28, cy);
      ctx.stroke();

      // Subtle glowing inner ring framing the globe
      ctx.strokeStyle = rgba(pal.core, 0.48 + smoothLevel * 0.2);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, ring3, 0, Math.PI * 2);
      ctx.stroke();

      // 4. True 3D Rotating Geodesic Sphere (Globe!) in the center
      const globeR = R * (0.285 + smoothLevel * 0.025 + Math.sin(t * 2.0) * 0.008);
      const rotY = t * 0.55;
      const rotX = 0.32 + Math.sin(t * 0.4) * 0.12;
      const fov = 2.6;

      const projected: Array<Array<{ x: number; y: number; z: number }>> = GLOBE_NODES.map((row) =>
        row.map((node) => {
          const p = rotate3D(node, rotY, rotX);
          const scale = fov / (fov - p.z * 0.65);
          return {
            x: cx + p.x * globeR * scale,
            y: cy + p.y * globeR * scale,
            z: p.z,
          };
        }),
      );

      // Draw triangulated geodesic wireframe edges with depth-based brightness
      ctx.lineWidth = 0.85;
      for (let i = 0; i < SPHERE_LATS; i += 1) {
        for (let j = 0; j < SPHERE_LONS; j += 1) {
          const a = projected[i][j];
          const b = projected[i][(j + 1) % SPHERE_LONS];
          const c = projected[i + 1][j];
          const d = projected[i + 1][(j + 1) % SPHERE_LONS];

          const drawEdge = (p1: typeof a, p2: typeof b) => {
            const avgZ = (p1.z + p2.z) * 0.5;
            const depthNorm = (avgZ + 1) * 0.5; // 0 (back) .. 1 (front)
            const alpha = 0.08 + depthNorm * (0.58 + smoothLevel * 0.18);
            ctx.strokeStyle = rgba(depthNorm > 0.65 ? pal.bright : pal.core, alpha);
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
          };

          if (i > 0) drawEdge(a, b);
          drawEdge(a, c);
          drawEdge(a, d);
        }
      }

      // Glowing intersection nodes on the globe
      for (let i = 0; i <= SPHERE_LATS; i += 1) {
        for (let j = 0; j < SPHERE_LONS; j += 1) {
          const p = projected[i][j];
          const depthNorm = (p.z + 1) * 0.5;
          if (depthNorm < 0.25) continue;
          ctx.fillStyle = rgba(pal.bright, 0.22 + depthNorm * 0.68);
          ctx.beginPath();
          ctx.arc(p.x, p.y, 0.7 + depthNorm * 1.15, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Subtle blinking/shining inverted core triangle inside the globe
      const blink = 0.55 + Math.sin(t * (curState === "listening" ? 4.2 : 2.1)) * 0.4;
      const triR = globeR * (0.34 + smoothLevel * 0.06);
      ctx.save();
      ctx.translate(cx, cy + triR * 0.08);
      ctx.beginPath();
      ctx.moveTo(-triR * 0.96, -triR * 0.55);
      ctx.lineTo(triR * 0.96, -triR * 0.55);
      ctx.lineTo(0, triR * 0.98);
      ctx.closePath();
      ctx.strokeStyle = rgba(pal.bright, 0.38 + blink * 0.48);
      ctx.lineWidth = 2.0 + smoothLevel * 1.0;
      ctx.lineJoin = "round";
      ctx.shadowColor = rgba(pal.core, 0.9);
      ctx.shadowBlur = 10 + blink * 12;
      ctx.stroke();
      ctx.restore();

      // 5. Floating holographic dust specks around the orb
      for (const p of DUST_PARTICLES) {
        const a = p.angle + t * p.speed;
        const r = R * (p.dist + Math.sin(t * 0.9 + p.phase) * 0.02);
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        const alpha = (0.14 + Math.sin(t * 1.8 + p.phase) * 0.12) * (0.8 + smoothLevel * 0.5);
        ctx.fillStyle = rgba(pal.bright, alpha);
        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      if (!reduceMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [size]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className={cn("block max-w-full max-h-full select-none pointer-events-none", className)}
      aria-hidden="true"
    />
  );
}

"use client";

import Image from "next/image";
import { Building2 } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";

type Props = {
  src: string | null | undefined;
  schoolName: string;
  className?: string;
  imageClassName?: string;
  fallbackClassName?: string;
  sizes?: string;
  priority?: boolean;
};

export function SchoolLogo({
  src,
  schoolName,
  className,
  imageClassName,
  fallbackClassName,
  sizes = "64px",
  priority = false,
}: Props) {
  const normalizedSrc = src?.trim() || null;
  const [imageState, setImageState] = useState<{
    src: string | null;
    status: "loading" | "ready" | "error";
  }>({
    src: normalizedSrc,
    status: normalizedSrc ? "loading" : "error",
  });
  const state =
    imageState.src === normalizedSrc
      ? imageState.status
      : normalizedSrc
        ? "loading"
        : "error";

  const showImage = Boolean(normalizedSrc) && state !== "error";
  const initials = schoolName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <div
      role="img"
      aria-label={`${schoolName} logo`}
      data-state={state}
      className={cn(
        "relative isolate flex shrink-0 items-center justify-center overflow-hidden",
        "bg-[radial-gradient(circle_at_30%_20%,#ffffff_0%,var(--secondary)_52%,color-mix(in_srgb,var(--primary)_14%,#e2e8f0)_100%)]",
        "text-primary ring-1 ring-inset ring-border",
        className,
      )}
    >
      <span
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,.55),transparent_48%,color-mix(in_srgb,var(--primary)_10%,transparent))]"
        aria-hidden="true"
      />

      {initials ? (
        <span
          className={cn(
            "relative z-0 text-[13px] font-black tracking-tight text-primary",
            state === "ready" && "opacity-0",
            fallbackClassName,
          )}
          aria-hidden="true"
        >
          {initials}
        </span>
      ) : (
        <Building2
          className={cn(
            "relative z-0 size-[42%]",
            state === "ready" && "opacity-0",
            fallbackClassName,
          )}
          strokeWidth={2}
          aria-hidden="true"
        />
      )}

      {showImage ? (
        <Image
          src={normalizedSrc!}
          alt=""
          fill
          sizes={sizes}
          unoptimized
          priority={priority}
          onLoad={(event) => {
            const img = event.currentTarget;
            if (img.naturalWidth > 0 && img.naturalHeight > 0) {
              setImageState({ src: normalizedSrc, status: "ready" });
            } else {
              setImageState({ src: normalizedSrc, status: "error" });
            }
          }}
          onError={() => setImageState({ src: normalizedSrc, status: "error" })}
          className={cn(
            "relative z-10 object-contain p-[10%] drop-shadow-[0_1px_2px_rgba(15,23,42,.32)] transition-opacity duration-300",
            state === "ready" ? "opacity-100" : "opacity-0",
            imageClassName,
          )}
        />
      ) : null}
    </div>
  );
}

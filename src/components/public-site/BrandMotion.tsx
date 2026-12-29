"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, MessageCircle, X, ZoomIn } from "lucide-react";

export function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      const frame = window.requestAnimationFrame(() => setVisible(true));
      return () => window.cancelAnimationFrame(frame);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -32px 0px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-public-reveal-wrapper
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-[opacity,transform] duration-700 ease-out will-change-transform motion-reduce:transform-none motion-reduce:transition-none motion-reduce:opacity-100 ${
        visible ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function AnimatedBarChart({ heights, color = "#2345C8" }: { heights: readonly number[]; color?: string }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  return (
    <div className="mt-5 flex h-24 items-end gap-1.5">
      {heights.map((height, index) => (
        <div
          key={index}
          style={{
            height: mounted ? `${height}%` : "12%",
            backgroundColor: color,
            transitionDelay: `${index * 45}ms`,
          }}
          className="flex-1 rounded-t transition-[height,background-color] duration-700 ease-out motion-reduce:transition-none"
        />
      ))}
    </div>
  );
}

export function SmoothFaqList({
  items,
  variant = "card",
}: {
  items: readonly (readonly [string, string])[];
  variant?: "card" | "subtle";
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="grid gap-3 md:grid-cols-2 md:items-start">
      {items.map(([question, answer], index) => {
        const isOpen = openIndex === index;
        return (
          <div
            key={question}
            className={`rounded-2xl border transition-colors duration-200 ${
              variant === "subtle"
                ? isOpen
                  ? "border-[#2345C8]/15 bg-[#EEF2FF]"
                  : "border-slate-200/80 bg-slate-50/55 hover:border-slate-300"
                : isOpen
                  ? "border-[#2345C8]/15 bg-white shadow-[0_12px_32px_rgba(35,69,200,0.08)]"
                  : "border-slate-200/80 bg-white shadow-[0_8px_28px_rgba(15,23,42,0.035)] hover:border-[#2345C8]/35"
            }`}
          >
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenIndex(isOpen ? null : index)}
              className="flex w-full items-center justify-between gap-4 p-5 text-left text-sm font-bold text-slate-900"
            >
              <span>{question}</span>
              <span
                className={`flex size-7 shrink-0 items-center justify-center rounded-lg text-lg font-medium transition-transform duration-300 ${
                  isOpen
                    ? "rotate-45 bg-[#2345C8] text-white"
                    : "bg-[#EEF2FF] text-[#2345C8]"
                }`}
              >
                +
              </span>
            </button>
            <div
              className={`grid transition-[grid-template-rows,opacity] duration-500 ease-out motion-reduce:transition-none ${
                isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
              }`}
            >
              <div className="overflow-hidden">
                <p className="border-t border-slate-100 px-5 pb-5 pt-4 text-sm leading-6 text-slate-600">
                  {answer}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export interface ShowcaseScreen {
  readonly src: string;
  readonly alt: string;
  readonly eyebrow?: string;
  readonly title: string;
  readonly text?: string;
}

export function ScreenshotGallery({
  screens,
  layout = "student",
}: {
  screens: readonly ShowcaseScreen[];
  layout?: "student" | "admin";
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveIndex(null);
      if (event.key === "ArrowRight") {
        setActiveIndex((prev) => (prev === null ? null : (prev + 1) % screens.length));
      }
      if (event.key === "ArrowLeft") {
        setActiveIndex((prev) =>
          prev === null ? null : (prev - 1 + screens.length) % screens.length,
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, screens.length]);

  const activeScreen = activeIndex !== null ? screens[activeIndex] : null;

  return (
    <>
      {layout === "student" ? (
        <div className="mt-12 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:grid lg:grid-cols-4 lg:overflow-visible lg:pb-0">
          {screens.map((screen, index) => (
            <Reveal key={screen.title} delay={index * 70} className="min-w-[78vw] snap-center sm:min-w-[340px] lg:min-w-0">
              <article className="group h-full overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-white p-3 shadow-[0_18px_55px_rgba(15,23,42,0.08)] transition duration-300 hover:-translate-y-1.5 hover:border-[#2345C8]/35 hover:shadow-[0_24px_65px_rgba(35,69,200,0.14)]">
                <button
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  className="relative block w-full overflow-hidden rounded-[1.35rem] bg-gradient-to-b from-[#EAF0FF] to-slate-50 p-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2345C8]/30"
                  aria-label={`Zoom ${screen.title} screenshot`}
                >
                  <Image
                    src={screen.src}
                    alt={screen.alt}
                    width={1187}
                    height={2513}
                    sizes="(max-width: 640px) 82vw, (max-width: 1024px) 340px, 24vw"
                    className="mx-auto h-auto max-h-[520px] w-full object-contain transition duration-300 group-hover:scale-[1.02]"
                  />
                  <span className="pointer-events-none absolute right-3 top-3 flex size-8 items-center justify-center rounded-full bg-white/90 text-slate-700 opacity-0 shadow-sm backdrop-blur transition duration-200 group-hover:opacity-100">
                    <ZoomIn className="size-4" />
                  </span>
                </button>
                <div className="px-3 pb-4 pt-5 sm:px-4">
                  {screen.eyebrow && (
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#2345C8]">
                      {screen.eyebrow}
                    </p>
                  )}
                  <h3 className="mt-2 text-lg font-bold tracking-tight text-slate-950">
                    {screen.title}
                  </h3>
                  {screen.text && (
                    <p className="mt-2 text-sm leading-6 text-slate-500">
                      {screen.text}
                    </p>
                  )}
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {screens.map((screen, index) => (
            <button
              key={screen.title}
              type="button"
              onClick={() => setActiveIndex(index)}
              aria-label={`Zoom ${screen.title} screenshot`}
              className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-b from-[#EAF0FF] to-slate-50 p-2.5 text-left transition duration-300 hover:-translate-y-1 hover:border-[#2345C8]/35 hover:shadow-[0_18px_40px_rgba(35,69,200,0.12)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2345C8]/30"
            >
              <Image
                src={screen.src}
                alt={screen.alt}
                width={1187}
                height={2513}
                sizes="(max-width: 1024px) 44vw, 24vw"
                className="mx-auto h-auto max-h-[460px] w-full object-contain transition duration-300 group-hover:scale-[1.02]"
              />
              <span className="pointer-events-none absolute right-3 top-3 flex size-8 items-center justify-center rounded-full bg-white/90 text-slate-700 opacity-0 shadow-sm backdrop-blur transition duration-200 group-hover:opacity-100">
                <ZoomIn className="size-4" />
              </span>
              <p className="mt-2.5 text-center text-xs font-bold text-slate-700">
                {screen.title}
              </p>
            </button>
          ))}
        </div>
      )}

      {activeScreen && activeIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeScreen.title}
          onClick={() => setActiveIndex(null)}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm transition-opacity duration-200"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="relative flex max-h-[92vh] w-full max-w-2xl flex-col items-center rounded-3xl border border-white/10 bg-slate-900/95 p-4 text-white shadow-2xl sm:p-6"
          >
            <div className="flex w-full items-center justify-between gap-4 pb-3">
              <div>
                <p className="text-sm font-bold text-white">{activeScreen.title}</p>
                {activeScreen.text && (
                  <p className="text-xs text-slate-300">{activeScreen.text}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                aria-label="Close preview"
                className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white transition hover:bg-white/20"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="relative flex w-full flex-1 items-center justify-center overflow-hidden">
              {screens.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setActiveIndex((activeIndex - 1 + screens.length) % screens.length)
                  }
                  aria-label="Previous screenshot"
                  className="absolute left-1 z-10 flex size-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/25"
                >
                  <ChevronLeft className="size-5" />
                </button>
              )}
              <Image
                src={activeScreen.src}
                alt={activeScreen.alt}
                width={1187}
                height={2513}
                className="max-h-[76vh] w-auto rounded-2xl object-contain"
              />
              {screens.length > 1 && (
                <button
                  type="button"
                  onClick={() => setActiveIndex((activeIndex + 1) % screens.length)}
                  aria-label="Next screenshot"
                  className="absolute right-1 z-10 flex size-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/25"
                >
                  <ChevronRight className="size-5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function FloatingWhatsApp({ href }: { href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label="Chat with SchoolDB on WhatsApp"
      className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-bold text-white shadow-[0_14px_32px_rgba(37,211,102,0.35)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#1ebe5d] hover:shadow-[0_18px_38px_rgba(37,211,102,0.42)]"
    >
      <MessageCircle className="size-5" />
      <span className="hidden sm:inline">WhatsApp Demo</span>
    </a>
  );
}

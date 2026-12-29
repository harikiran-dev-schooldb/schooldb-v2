"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Progressive enhancement: content remains readable before JS and without animation. */
export function PublicMotion({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const animations = new Set<Animation>();
    let observer: IntersectionObserver | undefined;

    const cancelAnimations = () => {
      animations.forEach((animation) => animation.cancel());
      animations.clear();
    };
    const syncMotion = () => {
      observer?.disconnect();
      cancelAnimations();
      if (media.matches) return;

      observer = new IntersectionObserver((entries) => {
        entries.filter((entry) => entry.isIntersecting).forEach((entry, index) => {
          const element = entry.target as HTMLElement;
          observer?.unobserve(element);
          element.dataset.publicMotion = "revealed";
          if (element.matches(":focus-within") || typeof element.animate !== "function") return;
          const animation = element.animate(
            [{ opacity: 0, transform: "translateY(22px)" }, { opacity: 1, transform: "translateY(0)" }],
            { duration: 750, delay: Math.min(index, 3) * 65, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" },
          );
          animations.add(animation);
          animation.onfinish = () => animations.delete(animation);
          animation.oncancel = () => animations.delete(animation);
        });
      }, { threshold: 0, rootMargin: "0px 0px -24px 0px" });

      root.querySelectorAll<HTMLElement>("[data-public-reveal], article, .schooldb-public-content > section").forEach((element) => {
        // Existing Reveal wrappers own their nested content's animation.
        if (element.closest("[data-public-reveal-wrapper]")) return;
        if (element.parentElement?.closest("[data-public-reveal], article")) return;
        if (!element.dataset.publicMotion) observer?.observe(element);
      });
    };
    // Never fade a focused field or link while a visitor is interacting with it.
    const onFocus = () => cancelAnimations();
    syncMotion();
    media.addEventListener("change", syncMotion);
    root.addEventListener("focusin", onFocus);
    return () => {
      observer?.disconnect();
      cancelAnimations();
      media.removeEventListener("change", syncMotion);
      root.removeEventListener("focusin", onFocus);
    };
  }, []);

  return <div ref={rootRef} className="schooldb-public-motion contents">{children}</div>;
}

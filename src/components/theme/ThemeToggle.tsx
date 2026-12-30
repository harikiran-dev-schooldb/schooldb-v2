"use client";

import { useSyncExternalStore } from "react";
import { Laptop, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";

const THEME_ORDER = ["light", "dark", "system"] as const;
type ThemeMode = (typeof THEME_ORDER)[number];

const THEME_META: Record<ThemeMode, { label: string; icon: typeof Sun }> = {
  light: { label: "Light", icon: Sun },
  dark: { label: "Dark", icon: Moon },
  system: { label: "System", icon: Laptop },
};

const emptySubscribe = () => () => {};

export function ThemeToggle() {
  const { setTheme, theme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const current: ThemeMode =
    theme === "dark" || theme === "system" || theme === "light" ? theme : "light";
  const nextIndex = (THEME_ORDER.indexOf(current) + 1) % THEME_ORDER.length;
  const next = THEME_ORDER[nextIndex];
  const CurrentIcon = mounted ? THEME_META[current].icon : Sun;
  const title = mounted
    ? `Theme: ${THEME_META[current].label} (click for ${THEME_META[next].label})`
    : "Toggle color theme";

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={() => setTheme(next)}
      className="size-8 rounded-full text-foreground/75 transition-transform hover:bg-muted/70 hover:text-foreground active:scale-95 sm:size-8"
      aria-label={title}
      title={title}
    >
      {mounted ? (
        <CurrentIcon className="size-[18px]" aria-hidden="true" />
      ) : (
        <>
          <Sun className="size-[18px] dark:hidden" aria-hidden="true" />
          <Moon className="hidden size-[18px] dark:block" aria-hidden="true" />
        </>
      )}
    </Button>
  );
}

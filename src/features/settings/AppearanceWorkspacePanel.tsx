"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  History,
  Laptop,
  Moon,
  Palette,
  Share2,
  Smartphone,
  Star,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { isStandalonePwa } from "@/lib/browser-push";
import { cn } from "@/lib/utils";
import {
  parseWorkspacePreferences,
  workspacePreferenceKey,
  type WorkspacePreferences,
} from "@/lib/workspace-preferences";
import type { WorkspaceShortcutPage } from "./settings-types";

const THEME_OPTIONS = [
  {
    value: "light" as const,
    label: "Light",
    description: "Crisp daylight surfaces ideal for bright rooms and offices.",
    icon: Sun,
  },
  {
    value: "dark" as const,
    label: "Dark",
    description: "Low-glare charcoal surfaces comfortable for evening use.",
    icon: Moon,
  },
  {
    value: "system" as const,
    label: "System",
    description: "Automatically follows your phone or computer appearance.",
    icon: Laptop,
  },
];

function subscribeHydration() {
  return () => undefined;
}

function subscribeWorkspacePrefs(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener("schooldb:workspace-preferences", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("schooldb:workspace-preferences", listener);
  };
}

function saveWorkspacePreferences(key: string, next: WorkspacePreferences) {
  try {
    window.localStorage.setItem(key, JSON.stringify(next));
    window.dispatchEvent(new Event("schooldb:workspace-preferences"));
  } catch {
    toast.error("Unable to update saved shortcuts on this browser.");
  }
}

function ThemePreview({ mode }: { mode: "light" | "dark" | "system" }) {
  if (mode === "system") {
    return (
      <div
        aria-hidden="true"
        className="relative grid h-20 grid-cols-2 overflow-hidden rounded-xl border border-border/80"
      >
        <div
          className="flex flex-col gap-1.5 p-2.5"
          style={{ backgroundColor: "#f8fafc" }}
        >
          <span
            className="h-2 w-8 rounded-full"
            style={{ backgroundColor: "var(--school-brand-light, var(--primary))" }}
          />
          <span
            className="h-6 rounded-md border"
            style={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0" }}
          />
          <span
            className="h-2 w-10 rounded-full"
            style={{ backgroundColor: "#cbd5e1" }}
          />
        </div>
        <div
          className="flex flex-col gap-1.5 p-2.5"
          style={{ backgroundColor: "#0f172a" }}
        >
          <span
            className="h-2 w-8 rounded-full"
            style={{ backgroundColor: "var(--school-brand-dark, var(--primary))" }}
          />
          <span
            className="h-6 rounded-md border"
            style={{ backgroundColor: "#1e293b", borderColor: "#334155" }}
          />
          <span
            className="h-2 w-10 rounded-full"
            style={{ backgroundColor: "#475569" }}
          />
        </div>
      </div>
    );
  }

  const dark = mode === "dark";
  return (
    <div
      aria-hidden="true"
      className="flex h-20 gap-2 overflow-hidden rounded-xl border border-border/80 p-2.5"
      style={{ backgroundColor: dark ? "#0f172a" : "#f8fafc" }}
    >
      <div
        className="flex w-7 shrink-0 flex-col gap-1.5 rounded-md p-1.5"
        style={{ backgroundColor: dark ? "#1e293b" : "#e2e8f0" }}
      >
        <span
          className="h-2 w-full rounded-sm"
          style={{ backgroundColor: dark ? "var(--school-brand-dark, var(--primary))" : "var(--school-brand-light, var(--primary))" }}
        />
        <span
          className="h-1.5 w-full rounded-sm"
          style={{ backgroundColor: dark ? "#475569" : "#94a3b8" }}
        />
        <span
          className="h-1.5 w-full rounded-sm"
          style={{ backgroundColor: dark ? "#334155" : "#cbd5e1" }}
        />
      </div>
      <div className="flex flex-1 flex-col gap-1.5">
        <span
          className="h-3 w-2/3 rounded-md"
          style={{ backgroundColor: dark ? "#334155" : "#cbd5e1" }}
        />
        <div className="grid flex-1 grid-cols-2 gap-1.5">
          <span
            className="rounded-md border"
            style={{
              backgroundColor: dark ? "#1e293b" : "#ffffff",
              borderColor: dark ? "#334155" : "#e2e8f0",
            }}
          />
          <span
            className="rounded-md border"
            style={{
              backgroundColor: dark ? "#1e293b" : "#ffffff",
              borderColor: dark ? "#334155" : "#e2e8f0",
            }}
          />
        </div>
      </div>
    </div>
  );
}

export function AppearanceWorkspacePanel({
  schoolSlug,
  workspaceShortcuts,
}: {
  schoolSlug: string;
  workspaceShortcuts?: {
    membershipId: string;
    pages: WorkspaceShortcutPage[];
  };
}) {
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );
  const { theme = "light", resolvedTheme, setTheme } = useTheme();
  const [installed, setInstalled] = useState<boolean | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => setInstalled(isStandalonePwa()), 0);
    return () => window.clearTimeout(id);
  }, []);

  const prefKey = workspaceShortcuts
    ? workspacePreferenceKey(schoolSlug, workspaceShortcuts.membershipId)
    : "";
  const rawPrefs = useSyncExternalStore(
    subscribeWorkspacePrefs,
    () => {
      if (!prefKey) return null;
      try {
        return window.localStorage.getItem(prefKey);
      } catch {
        return null;
      }
    },
    () => null,
  );

  const pageMap = new Map(
    (workspaceShortcuts?.pages ?? []).map((page) => [page.href, page]),
  );
  const parsed = parseWorkspacePreferences(rawPrefs, new Set(pageMap.keys()));

  async function shareSchoolDb() {
    const data = {
      title: "SchoolDB",
      text: "Open SchoolDB",
      url: window.location.origin,
    };
    try {
      if (navigator.share) await navigator.share(data);
      else {
        await navigator.clipboard.writeText(data.url);
        toast.success("SchoolDB link copied.");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error("Unable to share SchoolDB.");
    }
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Palette className="size-5 text-primary" />
                Color theme
              </CardTitle>
              <CardDescription className="mt-1">
                Personalize how SchoolDB looks on this browser or device. Saved automatically.
              </CardDescription>
            </div>
            {hydrated ? (
              <Badge variant="secondary" className="capitalize">
                {theme === "system" && resolvedTheme
                  ? `System · ${resolvedTheme}`
                  : theme}
              </Badge>
            ) : null}
          </div>
        </CardHeader>
        <CardContent>
          <div
            className="grid gap-3 sm:grid-cols-3"
            role="radiogroup"
            aria-label="Color theme"
          >
            {THEME_OPTIONS.map(({ value, label, description, icon: Icon }) => {
              const selected = hydrated && theme === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={!hydrated}
                  onClick={() => {
                    setTheme(value);
                    toast.success(`Switched to ${label.toLowerCase()} theme.`);
                  }}
                  className={cn(
                    "group flex flex-col gap-3 rounded-2xl border p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/20 disabled:opacity-60",
                    selected
                      ? "border-primary bg-primary/[0.04] ring-1 ring-primary/20"
                      : "border-border/70 bg-card hover:border-primary/35 hover:bg-muted/20",
                  )}
                >
                  <ThemePreview mode={value} />
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-foreground">
                      <Icon className="size-4 text-primary" />
                      {label}
                    </span>
                    <span
                      className={cn(
                        "flex size-5 items-center justify-center rounded-full border transition-colors",
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background",
                      )}
                    >
                      {selected ? <Check className="size-3" /> : null}
                    </span>
                  </div>
                  <p className="text-xs leading-5 text-muted-foreground">
                    {description}
                  </p>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        {workspaceShortcuts ? (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Star className="size-5 text-primary" />
                    Pinned &amp; recent shortcuts
                  </CardTitle>
                  <CardDescription className="mt-1">
                    Stored locally for your workspace on this device. Pin favorites from search (Ctrl / Cmd + K).
                  </CardDescription>
                </div>
                {parsed.recent.length > 0 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      saveWorkspacePreferences(prefKey, {
                        pinned: parsed.pinned,
                        recent: [],
                      });
                      toast.success("Recent shortcuts cleared.");
                    }}
                  >
                    <Trash2 className="size-3.5" />
                    Clear recent
                  </Button>
                ) : null}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  Pinned favorites ({parsed.pinned.length})
                </p>
                {parsed.pinned.length ? (
                  <div className="flex flex-wrap gap-2">
                    {parsed.pinned.map((href) => {
                      const page = pageMap.get(href);
                      if (!page) return null;
                      return (
                        <div
                          key={href}
                          className="inline-flex items-center gap-1 rounded-xl border border-primary/25 bg-primary/[0.04] pl-3 pr-1.5 py-1.5 text-sm"
                        >
                          <Star className="size-3.5 text-primary" />
                          <Link
                            href={`/${schoolSlug}/${href}`}
                            className="font-medium text-foreground hover:underline"
                          >
                            {page.title}
                          </Link>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            className="size-6 rounded-lg text-muted-foreground hover:text-destructive"
                            aria-label={`Unpin ${page.title}`}
                            onClick={() =>
                              saveWorkspacePreferences(prefKey, {
                                ...parsed,
                                pinned: parsed.pinned.filter(
                                  (item) => item !== href,
                                ),
                              })
                            }
                          >
                            <X className="size-3.5" />
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
                    No pinned pages yet. Open quick search (Ctrl / Cmd + K) to star the pages you visit most.
                  </p>
                )}
              </div>

              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  Recent pages ({parsed.recent.length})
                </p>
                {parsed.recent.length ? (
                  <div className="flex flex-wrap gap-2">
                    {parsed.recent.map((href) => {
                      const page = pageMap.get(href);
                      if (!page) return null;
                      return (
                        <div
                          key={href}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-border/70 bg-muted/20 pl-3 pr-1.5 py-1.5 text-sm"
                        >
                          <History className="size-3.5 text-muted-foreground" />
                          <Link
                            href={`/${schoolSlug}/${href}`}
                            className="font-medium text-foreground hover:underline"
                          >
                            {page.title}
                          </Link>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            className="size-6 rounded-lg text-muted-foreground hover:text-destructive"
                            aria-label={`Remove ${page.title} from recent`}
                            onClick={() =>
                              saveWorkspacePreferences(prefKey, {
                                ...parsed,
                                recent: parsed.recent.filter(
                                  (item) => item !== href,
                                ),
                              })
                            }
                          >
                            <X className="size-3.5" />
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
                    Pages you open through quick search will appear here for fast access.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        ) : null}

        <Card className={workspaceShortcuts ? undefined : "lg:col-span-2"}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Smartphone className="size-5 text-primary" />
              App &amp; device experience
            </CardTitle>
            <CardDescription>
              Check how SchoolDB is running on this device or share the portal link.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-muted/20 p-3.5">
              <span className="text-sm font-medium">Display mode</span>
              <Badge variant={installed ? "success" : "secondary"}>
                {installed === null
                  ? "Checking"
                  : installed
                    ? "Installed app"
                    : "Browser tab"}
              </Badge>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
              <Button asChild variant="outline" className="w-full justify-between">
                <Link href={`/${schoolSlug}/pwa`}>
                  <span className="inline-flex items-center gap-2">
                    <Smartphone className="size-4" />
                    PWA &amp; device settings
                  </span>
                  <ArrowUpRight className="size-4 text-muted-foreground" />
                </Link>
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full justify-start"
                onClick={() => void shareSchoolDb()}
              >
                <Share2 className="size-4" />
                Share SchoolDB link
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

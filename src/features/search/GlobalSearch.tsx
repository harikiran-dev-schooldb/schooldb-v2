"use client";

import { Fragment, useEffect, useMemo, useRef, useState, useId } from "react";
import {
  ArrowRight,
  Compass,
  CornerDownLeft,
  FileText,
  GraduationCap,
  LoaderCircle,
  MessageSquare,
  Mic,
  MicOff,
  ReceiptIndianRupee,
  Search,
  Star,
  UserPlus,
  Users,
  X,
  Zap,
} from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { nextResultIndex } from "@/lib/premium-interactions";
import { useSchool } from "@/contexts/school-context";
import { workspacePages } from "@/lib/workspace-navigation";
import {
  EMPTY_WORKSPACE_PREFERENCES,
  parseWorkspacePreferences,
  updateWorkspacePreferences,
  workspacePreferenceKey,
  sanitizeWorkspacePreferences,
  type WorkspacePreferences,
} from "@/lib/workspace-preferences";
import { cn } from "@/lib/utils";
import { JarvisArcReactor } from "./JarvisArcMic";

type BrowserSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => BrowserSpeechRecognition;
  webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
};

type SearchResult = {
  id: string;
  type: "Action" | "Student" | "Teacher" | "Admission" | "Receipt" | "Query" | "Page";
  title: string;
  description: string;
  href: string;
};

const QUICK_ACTIONS: Array<{ id: string; title: string; description: string; route: string; keywords: string }> = [
  { id: "mark-attendance", title: "Mark attendance", description: "Open daily register and mark students", route: "attendance", keywords: "attendance present absent register mark" },
  { id: "collect-fee", title: "Collect fee payment", description: "Record cash, UPI, or Cashfree payment", route: "fees/collection", keywords: "fee pay collect receipt payment cash upi" },
  { id: "students-dir", title: "Open student directory", description: "Browse, filter, or add student records", route: "students", keywords: "student add directory admission roster" },
  { id: "review-admissions", title: "Review admissions", description: "Triage submitted and pending applications", route: "admissions/reviews", keywords: "admission enquiry intake review apply" },
  { id: "export-reports", title: "Export reports", description: "Download CSV, XLSX, or school summaries", route: "reports", keywords: "report export csv xlsx download summary" },
  { id: "analytics", title: "School analytics", description: "Review KPIs, attendance, and finance trends", route: "management-analytics", keywords: "analytics intelligence kpi trends chart" },
  { id: "expenses", title: "Record expense", description: "Track school operating expenses", route: "expenses", keywords: "expense bill voucher spend" },
];

const RESULT_TYPE_META: Record<SearchResult["type"], { icon: typeof Search; badgeClass: string; groupLabel: string }> = {
  Action: { icon: Zap, badgeClass: "bg-primary/12 text-primary dark:bg-primary/15 dark:text-primary", groupLabel: "Quick Actions" },
  Page: { icon: Compass, badgeClass: "bg-slate-500/10 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300", groupLabel: "Workspace Pages" },
  Student: { icon: GraduationCap, badgeClass: "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/15 dark:text-brand-accent", groupLabel: "Students" },
  Teacher: { icon: Users, badgeClass: "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/15 dark:text-brand-accent", groupLabel: "Teachers" },
  Admission: { icon: UserPlus, badgeClass: "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/15 dark:text-brand-accent", groupLabel: "Admissions" },
  Receipt: { icon: ReceiptIndianRupee, badgeClass: "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/15 dark:text-brand-accent", groupLabel: "Fee Receipts" },
  Query: { icon: MessageSquare, badgeClass: "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/15 dark:text-brand-accent", groupLabel: "Support Queries" },
};

type ApiEnvelope = {
  success: boolean;
  data?: SearchResult[];
  message?: string;
};

export function GlobalSearch({ schoolSlug }: { schoolSlug: string }) {
  const router = useRouter();
  const { school, membership, teacherAccess } = useSchool();
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const [open, setOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const listId = useId();
  const [activeIndex, setActiveIndex] = useState(-1);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [kind, setKind] = useState<"All" | SearchResult["type"]>("All");
  const pages = useMemo(() => workspacePages(school, membership, teacherAccess), [school, membership, teacherAccess]);
  const allowed = useMemo(() => new Set(pages.map(page => page.href)), [pages]);
  const preferenceKey = workspacePreferenceKey(schoolSlug, membership.id);
  const [preferences, setPreferences] = useState<WorkspacePreferences>(EMPTY_WORKSPACE_PREFERENCES);
  const safePreferences = sanitizeWorkspacePreferences(preferences, allowed);
  const toResult = (page: (typeof pages)[number]): SearchResult => ({
    id: `page-${page.href}`,
    type: "Page",
    title: page.title,
    description: page.group,
    href: `/${schoolSlug}/${page.href}`,
  });
  const shortcutRoutes = [
    ...new Set([
      ...safePreferences.pinned,
      ...safePreferences.recent,
      "dashboard",
      "teacher/dashboard",
      "admissions/dashboard",
      "students",
      "attendance",
      "fees/dashboard",
      "queries",
      ...pages.map(page => page.href),
    ]),
  ]
    .filter(href => allowed.has(href))
    .slice(0, 12);
  const shortcuts = shortcutRoutes.flatMap(href => {
    const page = pages.find(entry => entry.href === href);
    return page ? [toResult(page)] : [];
  });

  function loadPreferences() {
    try {
      setPreferences(parseWorkspacePreferences(window.localStorage.getItem(preferenceKey), allowed));
    } catch {
      setPreferences(EMPTY_WORKSPACE_PREFERENCES);
    }
  }

  function savePreference(href: string, action: "pin" | "visit") {
    const next = updateWorkspacePreferences(safePreferences, href, action, allowed);
    setPreferences(next);
    try {
      window.localStorage.setItem(preferenceKey, JSON.stringify(next));
      window.dispatchEvent(new Event("schooldb:workspace-preferences"));
    } catch {
      /* Browser storage is optional. */
    }
  }

  const pageResults = useMemo<SearchResult[]>(() => {
    const term = query.trim().toLowerCase();
    if (term.length < 2) return [];
    return pages
      .filter(page => `${page.title} ${page.group} ${page.href}`.toLowerCase().includes(term))
      .slice(0, 10)
      .map(page => ({
        id: `page-${page.href}`,
        type: "Page",
        title: page.title,
        description: page.group,
        href: `/${schoolSlug}/${page.href}`,
      }));
  }, [query, pages, schoolSlug]);

  const quickActions = useMemo<SearchResult[]>(() => {
    const term = query.trim().toLowerCase();
    return QUICK_ACTIONS.filter(action => allowed.has(action.route))
      .filter(action => !term || `${action.title} ${action.description} ${action.keywords}`.toLowerCase().includes(term))
      .slice(0, term ? 4 : 5)
      .map(action => ({
        id: `action-${action.id}`,
        type: "Action",
        title: action.title,
        description: action.description,
        href: `/${schoolSlug}/${action.route}`,
      }));
  }, [allowed, query, schoolSlug]);

  const matches = (
    query.trim().length < 2
      ? kind === "All"
        ? [...quickActions, ...shortcuts]
        : kind === "Action"
          ? quickActions
          : kind === "Page"
            ? shortcuts
            : []
      : [...(kind === "All" || kind === "Action" ? quickActions : []), ...pageResults, ...results]
  ).filter(result => kind === "All" || result.type === kind);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        try {
          setPreferences(parseWorkspacePreferences(window.localStorage.getItem(preferenceKey), allowed));
        } catch {
          setPreferences(EMPTY_WORKSPACE_PREFERENCES);
        }
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [preferenceKey, allowed]);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 50);
    return () => window.clearTimeout(focusTimer);
  }, [open]);

  useEffect(() => {
    const normalized = query.trim();
    if (!open || normalized.length < 2 || kind === "Page" || kind === "Action") return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`/api/v1/search?q=${encodeURIComponent(normalized)}`, {
          signal: controller.signal,
          headers: {
            "x-school-slug": schoolSlug,
            "x-school-pathname": "/api/v1/search",
            "x-school-method": "GET",
          },
        });
        const payload = (await response.json()) as ApiEnvelope;
        if (!response.ok || !payload.success) {
          throw new Error(payload.message || "Search is unavailable.");
        }
        if (!controller.signal.aborted) setResults(payload.data || []);
      } catch (searchError) {
        if (controller.signal.aborted || (searchError instanceof DOMException && searchError.name === "AbortError")) return;
        setResults([]);
        setError(searchError instanceof Error ? searchError.message : "Search is unavailable.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, schoolSlug, kind]);

  function openResult(result: SearchResult) {
    if (result.type === "Page") savePreference(result.id.slice(5), "visit");
    updateOpen(false);
    router.push(result.href);
  }

  function updateQuery(value: string) {
    setActiveIndex(-1);
    setQuery(value);
    setResults([]);
    setLoading(value.trim().length >= 2 && kind !== "Page" && kind !== "Action");
    setError("");
  }

  function stopVoiceSearch() {
    const active = recognitionRef.current;
    recognitionRef.current = null;
    if (active) {
      try {
        active.stop();
      } catch {
        /* Recognition may already have ended. */
      }
    }
    setListening(false);
  }

  function toggleVoiceSearch() {
    if (listening) {
      stopVoiceSearch();
      return;
    }
    setVoiceError("");
    setVoiceNote("");
    const speechWindow = window as SpeechWindow;
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceError("Voice search is not supported in this browser. Try Chrome or Edge.");
      return;
    }
    try {
      const recognition = new Recognition();
      recognition.lang = "en-IN";
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.continuous = false;
      recognition.onresult = (event) => {
        if (recognitionRef.current !== recognition) return;
        let transcript = "";
        for (let i = 0; i < event.results.length; i += 1) {
          transcript += event.results[i][0].transcript;
        }
        const cleaned = transcript.trim();
        setVoiceNote(cleaned);
        if (cleaned) updateQuery(cleaned);
      };
      recognition.onerror = (event) => {
        if (recognitionRef.current !== recognition) return;
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setVoiceError("Microphone permission denied. Allow mic access in your browser.");
        } else if (event.error !== "aborted" && event.error !== "no-speech") {
          setVoiceError("Could not capture voice. Please try again.");
        }
        recognitionRef.current = null;
        setListening(false);
      };
      recognition.onend = () => {
        if (recognitionRef.current !== recognition) return;
        recognitionRef.current = null;
        setListening(false);
        inputRef.current?.focus();
      };
      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setVoiceError("Could not start microphone.");
      setListening(false);
    }
  }

  useEffect(() => {
    return () => {
      const active = recognitionRef.current;
      recognitionRef.current = null;
      if (active) {
        try {
          active.abort();
        } catch {
          /* Ignore abort errors during unmount. */
        }
      }
    };
  }, []);

  function updateOpen(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      stopVoiceSearch();
      setActiveIndex(-1);
      setQuery("");
      setKind("All");
      setResults([]);
      setLoading(false);
      setError("");
      setVoiceNote("");
      setVoiceError("");
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Search SchoolDB"
        title="Search SchoolDB (⌘K)"
        className="size-10 rounded-full border border-border/80 bg-card text-foreground/75 shadow-xs transition-all hover:border-primary/35 hover:bg-secondary/35 hover:text-foreground lg:h-10 lg:w-60 lg:justify-between lg:px-3.5"
        onClick={() => {
          loadPreferences();
          setOpen(true);
        }}
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="size-3.5 shrink-0" />
          <span className="hidden truncate text-xs font-medium text-foreground/75 lg:inline">
            Search or jump to…
          </span>
        </span>
        <kbd className="hidden shrink-0 rounded-full border border-border/80 bg-muted/60 px-2 py-0.5 font-mono text-[10px] font-semibold text-foreground/70 lg:inline">
          ⌘K
        </kbd>
      </Button>

      <Dialog open={open} onOpenChange={updateOpen}>
        <DialogContent className="max-w-2xl gap-0 overflow-hidden rounded-2xl border-border/80 bg-card/95 p-0 shadow-2xl backdrop-blur-2xl">
          <DialogHeader className="sr-only">
            <DialogTitle>Search SchoolDB</DialogTitle>
            <DialogDescription>
              Find accessible pages, students, teachers, admissions, receipts and support queries.
            </DialogDescription>
          </DialogHeader>

          {/* Integrated command input */}
          <div className="flex items-center gap-2.5 border-b border-border/75 px-4 py-3.5">
            {listening ? (
              <JarvisArcReactor listening size="sm" />
            ) : loading ? (
              <LoaderCircle className="size-4.5 shrink-0 animate-spin text-primary" />
            ) : (
              <Search className="size-4.5 shrink-0 text-muted-foreground" />
            )}
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => updateQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                  event.preventDefault();
                  const next = nextResultIndex(activeIndex, matches.length, event.key === "ArrowDown" ? 1 : -1);
                  setActiveIndex(next);
                  if (next >= 0) document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: "nearest" });
                } else if (event.key === "Enter" && !loading && matches.length) {
                  event.preventDefault();
                  openResult(matches[activeIndex] ?? matches[0]);
                }
              }}
              placeholder={listening ? "Listening… speak a name, page, or action" : "Jump to a page, action, student, receipt or ticket…"}
              aria-label="Search SchoolDB records"
              className="h-8 min-w-0 flex-1 bg-transparent text-sm font-medium text-foreground outline-none placeholder:text-muted-foreground"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  updateQuery("");
                  setVoiceNote("");
                  inputRef.current?.focus();
                }}
                className="rounded-lg p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                aria-label="Clear search"
              >
                <X className="size-4" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={toggleVoiceSearch}
              aria-pressed={listening}
              aria-label={listening ? "Stop voice search" : "Search by voice"}
              title={listening ? "Stop listening" : "Voice search (Jarvis)"}
              className={cn(
                "mr-6 inline-flex size-8 shrink-0 items-center justify-center rounded-full border transition-all",
                listening
                  ? "border-cyan-400/70 bg-cyan-500/15 text-cyan-500 shadow-[0_0_16px_rgba(34,211,238,0.45)]"
                  : "border-border/80 bg-muted/40 text-muted-foreground hover:border-cyan-400/50 hover:bg-cyan-500/10 hover:text-cyan-600 dark:hover:text-cyan-400",
              )}
            >
              {listening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
            </button>
          </div>

          {/* Jarvis Arc Reactor Voice Overlay (circular only — no outer square) */}
          {listening || voiceError ? (
            <div className="flex flex-col items-center justify-center gap-2.5 border-b border-cyan-500/20 bg-gradient-to-b from-[#031420] via-[#041d2e] to-[#02101a] px-4 py-5 text-center text-cyan-50">
              {listening ? (
                <>
                  <button
                    type="button"
                    onClick={stopVoiceSearch}
                    aria-label="Stop listening"
                    className="group relative flex items-center justify-center rounded-full transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <JarvisArcReactor listening size="lg" />
                  </button>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-cyan-300">
                    Jarvis Listening · Tap to stop
                  </p>
                  <p className="max-w-md text-xs text-cyan-100/80">
                    {voiceNote
                      ? `“${voiceNote}”`
                      : "Say “Mark attendance”, “Collect fees”, or a student name…"}
                  </p>
                </>
              ) : (
                <div className="flex items-center gap-2 text-xs text-amber-200">
                  <MicOff className="size-4 shrink-0" />
                  <span>{voiceError}</span>
                  <button
                    type="button"
                    onClick={() => setVoiceError("")}
                    className="ml-1 underline hover:text-white"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>
          ) : null}

          {/* Category pills */}
          <div
            className="flex items-center gap-1.5 overflow-x-auto border-b border-border/60 bg-muted/25 px-4 py-2.5"
            role="group"
            aria-label="Search category"
          >
            {(["All", "Action", "Page", "Student", "Teacher", "Admission", "Receipt", "Query"] as const).map(type => {
              const selected = kind === type;
              return (
                <button
                  key={type}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setActiveIndex(-1);
                    setKind(type);
                    setResults([]);
                    setLoading(type !== "Page" && type !== "Action" && query.trim().length >= 2);
                    setError("");
                  }}
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all",
                    selected
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "border border-border/75 bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground",
                  )}
                >
                  {type === "Page" ? "Pages" : type === "Action" ? "Actions" : type}
                </button>
              );
            })}
          </div>

          <p className="sr-only" aria-live="polite">
            {activeIndex >= 0 && matches[activeIndex] ? `${matches[activeIndex].title} selected` : ""}
          </p>

          {/* Results */}
          <div className="max-h-[54dvh] overflow-y-auto p-2" aria-busy={loading}>
            {error && matches.length === 0 ? (
              <p className="p-6 text-center text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : query.trim().length < 2 && matches.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">
                Type at least two characters to search {kind.toLowerCase()} records.
              </p>
            ) : !loading && matches.length === 0 ? (
              <div className="p-8 text-center">
                <Search className="mx-auto size-6 text-muted-foreground/60" />
                <p className="mt-2 text-sm font-semibold text-foreground">No matching results</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Try another name, admission number, receipt, or page title.
                </p>
              </div>
            ) : (
              <div className="space-y-0.5">
                {matches.map((result, index) => {
                  const meta = RESULT_TYPE_META[result.type] ?? {
                    icon: FileText,
                    badgeClass: "bg-primary/10 text-primary",
                    groupLabel: "Results",
                  };
                  const TypeIcon = meta.icon;
                  const showGroupHeader =
                    kind === "All" && (index === 0 || matches[index - 1].type !== result.type);
                  const isActiveRow = activeIndex === index;
                  const isPinned = result.type === "Page" && safePreferences.pinned.includes(result.id.slice(5));

                  return (
                    <Fragment key={result.id}>
                      {showGroupHeader && (
                        <div className="px-2.5 pb-1 pt-2.5 first:pt-1">
                          <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                            {result.type === "Page" && query.trim().length < 2
                              ? "Pinned & Recent"
                              : meta.groupLabel}
                          </span>
                        </div>
                      )}
                      <div
                        id={`${listId}-${index}`}
                        onMouseEnter={() => setActiveIndex(index)}
                        className={cn(
                          "group flex items-center rounded-xl transition-colors",
                          isActiveRow ? "bg-primary/[0.08] dark:bg-primary/15" : "hover:bg-muted/55",
                        )}
                      >
                        <button
                          type="button"
                          className="flex min-w-0 flex-1 items-center gap-3 px-2.5 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary rounded-xl"
                          onClick={() => openResult(result)}
                        >
                          <span className={cn("inline-flex size-8 shrink-0 items-center justify-center rounded-lg", meta.badgeClass)}>
                            <TypeIcon className="size-4" aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2">
                              <span className="truncate text-[13px] font-semibold text-foreground">
                                {result.title}
                              </span>
                              {kind !== "All" && (
                                <span className={cn("hidden shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold sm:inline", meta.badgeClass)}>
                                  {result.type}
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 block truncate text-[11.5px] text-muted-foreground">
                              {result.description}
                            </span>
                          </span>
                          {isActiveRow ? (
                            <span className="hidden shrink-0 items-center gap-1 rounded-md border border-primary/20 bg-card px-1.5 py-0.5 text-[10px] font-semibold text-primary sm:inline-flex">
                              <CornerDownLeft className="size-3" /> Open
                            </span>
                          ) : (
                            <ArrowRight className="size-3.5 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                          )}
                        </button>
                        {result.type === "Page" && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="mr-1.5 size-8 shrink-0 rounded-lg"
                            aria-pressed={isPinned}
                            aria-label={`${isPinned ? "Unpin" : "Pin"} ${result.title}`}
                            onClick={() => savePreference(result.id.slice(5), "pin")}
                          >
                            <Star
                              className={cn(
                                "size-3.5 transition-colors",
                                isPinned ? "fill-primary text-primary" : "text-muted-foreground/70 hover:text-foreground",
                              )}
                            />
                          </Button>
                        )}
                      </div>
                    </Fragment>
                  );
                })}
              </div>
            )}
          </div>

          {/* Keyboard hints footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 bg-muted/25 px-4 py-2.5 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <kbd className="rounded border border-border/80 bg-card px-1.5 py-0.5 font-mono text-[10px]">↑</kbd>
              <kbd className="rounded border border-border/80 bg-card px-1.5 py-0.5 font-mono text-[10px]">↓</kbd>
              <span>navigate</span>
              <kbd className="ml-1.5 rounded border border-border/80 bg-card px-1.5 py-0.5 font-mono text-[10px]">↵</kbd>
              <span>open</span>
              <kbd className="ml-1.5 rounded border border-border/80 bg-card px-1.5 py-0.5 font-mono text-[10px]">esc</kbd>
              <span>close</span>
            </span>
            <span className="hidden sm:inline">
              Star pages to pin · <kbd className="rounded border border-border/80 bg-card px-1.5 py-0.5 font-mono text-[10px]">⌘K</kbd>
            </span>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

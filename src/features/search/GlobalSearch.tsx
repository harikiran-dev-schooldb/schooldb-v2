"use client";

import { useEffect, useMemo, useRef, useState, useId } from "react";
import { ArrowRight, LoaderCircle, Search, Star } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { nextResultIndex } from "@/lib/premium-interactions";
import { useSchool } from "@/contexts/school-context";
import { workspacePages } from "@/lib/workspace-navigation";
import { EMPTY_WORKSPACE_PREFERENCES, parseWorkspacePreferences, updateWorkspacePreferences, workspacePreferenceKey, sanitizeWorkspacePreferences, type WorkspacePreferences } from "@/lib/workspace-preferences";

type SearchResult = {
  id: string;
  type: "Student" | "Teacher" | "Admission" | "Receipt" | "Query" | "Page";
  title: string;
  description: string;
  href: string;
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
  const [open, setOpen] = useState(false);
  const listId=useId();
  const [activeIndex,setActiveIndex]=useState(-1);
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
  const toResult = (page: (typeof pages)[number]): SearchResult => ({ id: `page-${page.href}`, type: "Page", title: page.title, description: page.group, href: `/${schoolSlug}/${page.href}` });
  const shortcutRoutes = [...new Set([...safePreferences.pinned, ...safePreferences.recent, "dashboard", "teacher/dashboard", "admissions/dashboard", "students", "attendance", "fees/dashboard", "queries", ...pages.map(page => page.href)])].filter(href => allowed.has(href)).slice(0, 12);
  const shortcuts = shortcutRoutes.flatMap(href => { const page = pages.find(entry => entry.href === href); return page ? [toResult(page)] : []; });
  function loadPreferences() {
    try { setPreferences(parseWorkspacePreferences(window.localStorage.getItem(preferenceKey), allowed)); }
    catch { setPreferences(EMPTY_WORKSPACE_PREFERENCES); }
  }
  function savePreference(href: string, action: "pin" | "visit") {
    const next = updateWorkspacePreferences(safePreferences, href, action, allowed);
    setPreferences(next);
    try { window.localStorage.setItem(preferenceKey, JSON.stringify(next)); window.dispatchEvent(new Event("schooldb:workspace-preferences")); } catch { /* Browser storage is optional. */ }
  }
  const pageResults = useMemo<SearchResult[]>(() => {
    const term = query.trim().toLowerCase();
    if (term.length < 2) return [];
    return pages
      .filter(page => `${page.title} ${page.group} ${page.href}`.toLowerCase().includes(term))
      .slice(0, 10).map(page => ({ id: `page-${page.href}`, type: "Page", title: page.title, description: page.group, href: `/${schoolSlug}/${page.href}` }));
  }, [query, pages, schoolSlug]);
  const matches = (query.trim().length < 2 ? (kind === "All" || kind === "Page" ? shortcuts : []) : [...pageResults, ...results]).filter(result => kind === "All" || result.type === kind);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        try { setPreferences(parseWorkspacePreferences(window.localStorage.getItem(preferenceKey), allowed)); } catch { setPreferences(EMPTY_WORKSPACE_PREFERENCES); }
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
    if (!open || normalized.length < 2 || kind === "Page") return;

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
    setLoading(value.trim().length >= 2 && kind !== "Page");
    setError("");
  }

  function updateOpen(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setActiveIndex(-1);
      setQuery("");
      setKind("All");
      setResults([]);
      setLoading(false);
      setError("");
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
        className="rounded-xl text-muted-foreground transition-all hover:bg-card hover:text-foreground hover:shadow-sm"
        onClick={() => { loadPreferences(); setOpen(true); }}
      >
        <Search className="size-[18px]" />
      </Button>

      <Dialog open={open} onOpenChange={updateOpen}>
        <DialogContent className="max-w-2xl gap-3 p-4 sm:p-5">
          <DialogHeader>
            <DialogTitle>Search SchoolDB</DialogTitle>
            <DialogDescription>
              Find accessible pages, students, teachers, admissions, receipts and support queries.
            </DialogDescription>
          </DialogHeader>

          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={inputRef}
              value={query}
              onChange={(event) => updateQuery(event.target.value)}
              onKeyDown={(event) => {
                if(event.nativeEvent.isComposing)return;
                if(event.key==="ArrowDown"||event.key==="ArrowUp"){
                  event.preventDefault();
                  const next=nextResultIndex(activeIndex,matches.length,event.key==="ArrowDown"?1:-1);
                  setActiveIndex(next);
                  if(next>=0)document.getElementById(listId+"-"+next)?.scrollIntoView({block:"nearest"});
                } else if(event.key==="Enter"&&!loading&&matches.length){
                  event.preventDefault();openResult(matches[activeIndex]??matches[0]);
                }
              }}
              placeholder="Search pages, names, admission numbers or tickets..."
              aria-label="Search SchoolDB records"
              className="pl-10 pr-10"
            />
            {loading && (
              <LoaderCircle className="absolute right-3.5 top-1/2 size-4 -translate-y-1/2 animate-spin text-primary" />
            )}
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Search category">
            {(["All", "Page", "Student", "Teacher", "Admission", "Receipt", "Query"] as const).map(type => <Button key={type} type="button" size="sm" variant={kind === type ? "default" : "outline"} aria-pressed={kind === type} onClick={() => { setActiveIndex(-1); setKind(type); setResults([]); setLoading(type !== "Page" && query.trim().length >= 2); setError(""); }}>{type === "Page" ? "Pages" : type}</Button>)}
          </div>
          {query.trim().length < 2 && (kind === "All" || kind === "Page") && <p className="text-xs font-medium text-muted-foreground">Pinned and recent pages · select a star to personalize</p>}
          <p className="sr-only" aria-live="polite">{activeIndex>=0&&matches[activeIndex]?matches[activeIndex].title+" selected":""}</p>
          <div className="max-h-[55dvh] overflow-y-auto rounded-xl border bg-card" aria-busy={loading}>
            {error && matches.length === 0 ? (
              <p className="p-5 text-sm text-destructive" role="alert">{error}</p>
            ) : query.trim().length < 2 && matches.length === 0 ? (
              <p className="p-5 text-sm text-muted-foreground">Enter at least two characters.</p>
            ) : !loading && matches.length === 0 ? (
              <p className="p-5 text-sm text-muted-foreground">No accessible records match this search.</p>
            ) : (
              <div className="divide-y">
                {matches.map((result,index) => (
                  <div key={result.id} id={listId+"-"+index} className={activeIndex===index?"flex items-center bg-secondary":"flex items-center"}>
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left transition hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                    onClick={() => openResult(result)}
                  >
                    <span className="w-20 shrink-0 rounded-full bg-primary/10 px-2 py-1 text-center text-[10px] font-bold uppercase tracking-wide text-primary">
                      {result.type}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{result.title}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">{result.description}</span>
                    </span>
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
                  </button>
                  {result.type === "Page" && (
                    <Button type="button" variant="ghost" size="icon" className="mr-1 shrink-0" aria-pressed={safePreferences.pinned.includes(result.id.slice(5))} aria-label={`${safePreferences.pinned.includes(result.id.slice(5)) ? "Unpin" : "Pin"} ${result.title}`} onClick={() => savePreference(result.id.slice(5), "pin")}>
                      <Star className={safePreferences.pinned.includes(result.id.slice(5)) ? "size-4 fill-primary text-primary" : "size-4 text-muted-foreground"} />
                    </Button>
                  )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <p className="text-[11px] text-muted-foreground">
            Use ↑ / ↓ to highlight a result, Enter to open it. Search: <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono">⌘K</kbd> or <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono">Ctrl K</kbd> anywhere.
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}

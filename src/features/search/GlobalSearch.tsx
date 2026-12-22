"use client";

import { useEffect, useMemo, useRef, useState, useId } from "react";
import {
  ArrowRight,
  Compass,
  FileText,
  GraduationCap,
  LoaderCircle,
  MessageSquare,
  ReceiptIndianRupee,
  Search,
  Star,
  UserPlus,
  Users,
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
import { Input } from "@/components/ui/input";
import { nextResultIndex } from "@/lib/premium-interactions";
import { useSchool } from "@/contexts/school-context";
import { workspacePages } from "@/lib/workspace-navigation";
import { EMPTY_WORKSPACE_PREFERENCES, parseWorkspacePreferences, updateWorkspacePreferences, workspacePreferenceKey, sanitizeWorkspacePreferences, type WorkspacePreferences } from "@/lib/workspace-preferences";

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

const RESULT_TYPE_META: Record<SearchResult["type"], { icon: typeof Search; badgeClass: string }> = {
  Action: { icon: Zap, badgeClass: "bg-indigo-500/12 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300" },
  Page: { icon: Compass, badgeClass: "bg-slate-500/10 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300" },
  Student: { icon: GraduationCap, badgeClass: "bg-sky-500/12 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300" },
  Teacher: { icon: Users, badgeClass: "bg-violet-500/12 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300" },
  Admission: { icon: UserPlus, badgeClass: "bg-amber-500/12 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300" },
  Receipt: { icon: ReceiptIndianRupee, badgeClass: "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300" },
  Query: { icon: MessageSquare, badgeClass: "bg-rose-500/12 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300" },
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
      ? (kind === "All" ? [...quickActions, ...shortcuts] : kind === "Action" ? quickActions : kind === "Page" ? shortcuts : [])
      : [...(kind === "All" || kind === "Action" ? quickActions : []), ...pageResults, ...results]
  ).filter(result => kind === "All" || result.type === kind);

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
        className="rounded-xl text-muted-foreground transition-all hover:bg-card hover:text-foreground hover:shadow-sm lg:h-9 lg:w-60 lg:justify-between lg:border lg:border-border/80 lg:bg-muted/35 lg:px-3"
        onClick={() => { loadPreferences(); setOpen(true); }}
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="size-4 shrink-0" />
          <span className="hidden truncate text-xs font-medium text-muted-foreground lg:inline">
            Search or jump to…
          </span>
        </span>
        <kbd className="hidden shrink-0 rounded-md border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground lg:inline">
          ⌘K
        </kbd>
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
            {(["All", "Action", "Page", "Student", "Teacher", "Admission", "Receipt", "Query"] as const).map(type => <Button key={type} type="button" size="sm" variant={kind === type ? "default" : "outline"} aria-pressed={kind === type} onClick={() => { setActiveIndex(-1); setKind(type); setResults([]); setLoading(type !== "Page" && type !== "Action" && query.trim().length >= 2); setError(""); }}>{type === "Page" ? "Pages" : type === "Action" ? "Actions" : type}</Button>)}
          </div>
          {query.trim().length < 2 && (kind === "All" || kind === "Page" || kind === "Action") && <p className="text-xs font-medium text-muted-foreground">Quick actions, pinned &amp; recent pages · select a star to personalize</p>}
          <p className="sr-only" aria-live="polite">{activeIndex>=0&&matches[activeIndex]?matches[activeIndex].title+" selected":""}</p>
          <div className="max-h-[55dvh] overflow-y-auto rounded-xl border bg-card" aria-busy={loading}>
            {error && matches.length === 0 ? (
              <p className="p-5 text-sm text-destructive" role="alert">{error}</p>
            ) : query.trim().length < 2 && matches.length === 0 ? (
              <p className="p-5 text-sm text-muted-foreground">Enter at least two characters.</p>
            ) : !loading && matches.length === 0 ? (
              <p className="p-5 text-sm text-muted-foreground">No accessible records match this search.</p>
            ) : (
              <div className="divide-y divide-border/70">
                {matches.map((result,index) => {
                  const meta = RESULT_TYPE_META[result.type] ?? { icon: FileText, badgeClass: "bg-primary/10 text-primary" };
                  const TypeIcon = meta.icon;
                  return (
                  <div key={result.id} id={listId+"-"+index} className={activeIndex===index?"flex items-center bg-secondary/80":"flex items-center"}>
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-3 px-3.5 py-2.5 text-left transition hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                    onClick={() => openResult(result)}
                  >
                    <span className={`inline-flex shrink-0 items-center justify-center rounded-xl p-2 ${meta.badgeClass}`}>
                      <TypeIcon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-foreground">{result.title}</span>
                        <span className={`hidden shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold sm:inline ${meta.badgeClass}`}>
                          {result.type}
                        </span>
                      </span>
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
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono">↑</kbd>
              <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono">↓</kbd>
              navigate
              <kbd className="ml-1.5 rounded border bg-muted px-1.5 py-0.5 font-mono">↵</kbd>
              open
              <kbd className="ml-1.5 rounded border bg-muted px-1.5 py-0.5 font-mono">esc</kbd>
              close
            </span>
            <span>Shortcut: <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono">⌘K</kbd> / <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono">Ctrl K</kbd></span>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

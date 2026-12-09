"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { Star, History } from "lucide-react";
import { useSchool } from "@/contexts/school-context";
import { workspacePages } from "@/lib/workspace-navigation";
import { parseWorkspacePreferences, workspacePreferenceKey } from "@/lib/workspace-preferences";

function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener("schooldb:workspace-preferences", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("schooldb:workspace-preferences", listener);
  };
}
const serverSnapshot = () => null;

export function PersonalWorkspaceShortcuts() {
  const { school, membership, teacherAccess } = useSchool();
  const key = workspacePreferenceKey(school.slug, membership.id);
  const raw = useSyncExternalStore(subscribe, () => {
    try { return window.localStorage.getItem(key); } catch { return null; }
  }, serverSnapshot);
  const pages = workspacePages(school, membership, teacherAccess);
  const pageMap = new Map(pages.map(page => [page.href, page]));
  const preferences = parseWorkspacePreferences(raw, new Set(pageMap.keys()));
  const pinned = preferences.pinned;
  const recent = preferences.recent.filter(href => !pinned.includes(href));
  if (!pinned.length && !recent.length) return null;
  return <section aria-label="Personal workspace" className="rounded-xl border border-border bg-card p-3 sm:p-4">
    <div className="mb-2 flex items-center justify-between gap-2"><h2 className="font-semibold">My workspace</h2><p className="text-xs text-muted-foreground">Manage favorites in search (Ctrl / Cmd + K)</p></div>
    <div className="flex flex-wrap gap-2">
      {[...pinned.map(href => ({ href, favorite: true })), ...recent.map(href => ({ href, favorite: false }))].slice(0, 10).map(({ href, favorite }) =>
        <Link key={href} href={`/${school.slug}/${href}`} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border px-3 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          {favorite ? <Star aria-hidden="true" className="size-4 text-primary" /> : <History aria-hidden="true" className="size-4 text-muted-foreground" />}
          {pageMap.get(href)?.title}
        </Link>
      )}
    </div>
  </section>;
}

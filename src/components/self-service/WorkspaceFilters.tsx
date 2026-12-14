"use client";

import { useTransition, useId } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, LoaderCircle } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { workspaceFilterQuery } from "@/lib/workspace-filter-policy";

export type WorkspaceFilter = {
  name: string; label: string; value: string;
  options: { value: string; label: string }[];
  reset?: string[];
};
export function WorkspaceFilters({ filters, compact = false }: { filters: WorkspaceFilter[]; compact?: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const id = useId();
  return <section aria-label="Page filters" aria-busy={pending} className={compact ? "print:hidden" : "rounded-xl border border-border/70 bg-card p-4 shadow-sm print:hidden"}>
    <div className={compact ? "grid gap-2" : "grid gap-3 sm:grid-cols-2 xl:grid-cols-4"}>
      {filters.map(filter => <div key={filter.name} className="min-w-0 space-y-1.5">
        <label id={id + filter.name} className="text-xs font-semibold text-muted-foreground">{filter.label}</label>
        <Select value={filter.value || undefined} disabled={pending || filter.options.length === 0} onValueChange={value => {
          startTransition(() => router.push(workspaceFilterQuery(window.location.search, filter.name, value, filter.reset), { scroll: false }));
        }}>
          <SelectTrigger aria-labelledby={id + filter.name} className="w-full"><SelectValue placeholder="Not available" /></SelectTrigger>
          <SelectContent>{filter.options.map(option => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>)}
      {pending && <span role="status" className="flex items-center gap-2 self-end py-2 text-xs text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Loading…</span>}
    </div>
  </section>;
}

export function WorkspacePagination({ page, pages, total }: { page: number; pages: number; total: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  if (pages < 2) return null;
  function navigate(next: number) {
    const params = new URLSearchParams(window.location.search);
    params.set("page", String(next));
    startTransition(() => router.push("?" + params.toString(), { scroll: false }));
  }
  return <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3 text-sm print:hidden">
    <span className="text-muted-foreground">Page {page} of {pages} · {total} records</span>
    <div className="flex gap-2"><Button type="button" variant="outline" size="sm" disabled={pending || page <= 1} onClick={() => navigate(page - 1)}><ChevronLeft className="size-4" />Previous</Button><Button type="button" variant="outline" size="sm" disabled={pending || page >= pages} onClick={() => navigate(page + 1)}>Next<ChevronRight className="size-4" /></Button></div>
  </nav>;
}

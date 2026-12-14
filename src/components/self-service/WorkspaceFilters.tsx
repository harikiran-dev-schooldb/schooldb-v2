"use client";

import { useTransition, useId } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, LoaderCircle, SlidersHorizontal } from "lucide-react";
import { RemoteCombobox } from "@/components/common/combobox/RemoteCombobox";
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
  return <section aria-label="Page filters" aria-busy={pending} className={compact ? "print:hidden" : "min-w-0 rounded-xl border border-border/70 bg-card p-3 sm:p-4 print:hidden"}>
    {!compact && <div className="mb-3 flex items-center gap-2">
      <SlidersHorizontal aria-hidden="true" className="size-4 text-primary" />
      <span className="text-sm font-semibold">Filters</span>
      {pending && <span role="status" className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground"><LoaderCircle aria-hidden="true" className="size-4 animate-spin" />Updating…</span>}
    </div>}
    <div className={compact ? "grid gap-2" : "grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-x-4 gap-y-3"}>
      {filters.map(filter => <div key={filter.name} className="min-w-0 space-y-1.5">
        <label htmlFor={id + filter.name} className="text-xs font-semibold text-muted-foreground">{filter.label}</label>
        <RemoteCombobox
          id={id + filter.name}
          ariaLabel={filter.label}
          value={filter.value || undefined}
          options={filter.options.map(option => ({ id: option.value, label: option.label }))}
          disabled={pending || filter.options.length === 0}
          placeholder="Not available"
          searchPlaceholder={"Search " + filter.label.toLowerCase()}
          onChange={value => {
            if (value === filter.value) return;
            startTransition(() => router.push(workspaceFilterQuery(window.location.search, filter.name, value, filter.reset), { scroll: false }));
          }}
        />
      </div>)}
    </div>
    {compact && pending && <span role="status" className="sr-only">Updating filters…</span>}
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
  return <nav aria-label="Pagination" aria-busy={pending} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-card px-3 py-2 text-sm print:hidden">
    <span className="text-muted-foreground tabular-nums" aria-live="polite">Page {page} of {pages} · {total} records</span>
    <div className="flex gap-2"><Button type="button" variant="outline" size="sm" disabled={pending || page <= 1} onClick={() => navigate(page - 1)}><ChevronLeft className="size-4" />Previous</Button><Button type="button" variant="outline" size="sm" disabled={pending || page >= pages} onClick={() => navigate(page + 1)}>Next<ChevronRight className="size-4" /></Button></div>
  </nav>;
}

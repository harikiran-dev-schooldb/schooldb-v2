"use client";

import { useState } from "react";
import { Database, LoaderCircle, ScanSearch, ShieldAlert, TableProperties } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ContactInventoryRow } from "./contact-inventory-core";

type Inventory = { rows: ContactInventoryRow[]; trackedModules: number; rowsWithContactFields: number; modulesWithRequiredFields: number; cutoverReady: false };

function Stat({ label, value, detail }: { label: string; value: number; detail: string }) {
  return <div className="rounded-2xl border bg-muted/20 p-4"><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-bold tabular-nums">{value.toLocaleString("en-IN")}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{detail}</p></div>;
}

export function ContactInventoryPanel({ schoolSlug }: { schoolSlug: string }) {
  const [data, setData] = useState<Inventory | null>(null);
  const [busy, setBusy] = useState(false);

  async function scan() {
    setBusy(true);
    try {
      const response = await fetch("/api/v1/privacy-policy/contact-inventory", { headers: { "x-school-slug": schoolSlug }, cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Inventory scan failed.");
      setData(body.data);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Inventory scan failed."); }
    finally { setBusy(false); }
  }

  return <Card className="overflow-hidden border-border/70 shadow-sm">
    <CardHeader className="border-b bg-muted/15 sm:flex sm:flex-row sm:items-center sm:justify-between sm:gap-5">
      <div className="space-y-1.5"><div className="flex items-center gap-2"><span className="flex size-9 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600"><Database className="size-4" /></span><CardTitle>Contact storage inventory</CardTitle></div><CardDescription className="max-w-3xl">Read-only, school-scoped counts for explicitly tracked contact columns. The scan never returns contact values.</CardDescription></div>
      <Button className="mt-3 shrink-0 sm:mt-0" variant="outline" disabled={busy} onClick={() => void scan()}>{busy ? <LoaderCircle className="size-4 animate-spin" /> : <ScanSearch className="size-4" />}{busy ? "Scanning…" : data ? "Scan again" : "Scan contact storage"}</Button>
    </CardHeader>
    <CardContent className="p-0">
      {!data ? <div className="flex min-h-48 flex-col items-center justify-center px-6 py-10 text-center"><span className="flex size-12 items-center justify-center rounded-2xl bg-muted"><TableProperties className="size-5 text-muted-foreground" /></span><p className="mt-4 text-sm font-semibold">Inventory not scanned yet</p><p className="mt-1 max-w-md text-xs leading-5 text-muted-foreground">Run a scan to see which school modules still contain contact fields and identity dependencies.</p></div> : <div className="space-y-5 p-5 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-3"><Stat label="Tracked tables" value={data.trackedModules} detail="Explicitly covered by this inventory" /><Stat label="Contact-bearing rows" value={data.rowsWithContactFields} detail="Rows with at least one tracked value" /><Stat label="Required-field tables" value={data.modulesWithRequiredFields} detail="Need schema or workflow changes" /></div>
        <div className="overflow-hidden rounded-2xl border"><div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="px-4 py-3">Module</th><th className="px-4 py-3 text-right">Records</th><th className="px-4 py-3 text-right">Contact rows</th><th className="px-4 py-3">Migration dependency</th></tr></thead><tbody className="divide-y">{data.rows.map((row) => <tr key={row.table} className="transition-colors hover:bg-muted/20"><td className="px-4 py-3"><p className="font-medium">{row.label}</p><p className="mt-0.5 text-xs text-muted-foreground">{row.table}</p></td><td className="px-4 py-3 text-right tabular-nums">{row.totalRecords.toLocaleString("en-IN")}</td><td className="px-4 py-3 text-right"><Badge variant={row.plaintextRecords > 0 ? "warning" : "success"}>{row.plaintextRecords.toLocaleString("en-IN")}</Badge></td><td className="px-4 py-3 text-muted-foreground">{row.identityDependency ? "Login / shared identity" : row.requiredFields.length ? `Required: ${row.requiredFields.join(", ")}` : "Nullable fields"}</td></tr>)}</tbody></table></div></div>
        <div className="flex gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] p-4 text-sm"><ShieldAlert className="mt-0.5 size-5 shrink-0 text-amber-600" /><div><p className="font-semibold text-amber-900 dark:text-amber-100">Cutover remains locked</p><p className="mt-1 leading-5 text-amber-900/75 dark:text-amber-100/70">Counts include empty strings, repeated contacts and account identity records; they are not unique people. Free text, logs, external providers and backups are outside this scan.</p></div></div>
      </div>}
    </CardContent>
  </Card>;
}

"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ContactInventoryRow } from "./contact-inventory-core";

type Inventory = { rows: ContactInventoryRow[]; trackedModules: number; rowsWithContactFields: number; modulesWithRequiredFields: number; cutoverReady: false };

export function ContactInventoryPanel({ schoolSlug }: { schoolSlug: string }) {
  const [data, setData] = useState<Inventory | null>(null);
  const [busy, setBusy] = useState(false);
  async function scan() {
    setBusy(true);
    setData(null);
    try {
      const response = await fetch("/api/v1/privacy-policy/contact-inventory", { headers: { "x-school-slug": schoolSlug }, cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Inventory scan failed.");
      setData(body.data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Inventory scan failed.");
    } finally { setBusy(false); }
  }
  return <Card className="xl:col-span-2"><CardHeader>
    <CardTitle>Contact privacy readiness</CardTitle>
    <CardDescription>Read-only, school-scoped inventory of explicitly tracked contact columns. No contact values are displayed.</CardDescription>
  </CardHeader><CardContent className="space-y-4">
    <Button variant="outline" disabled={busy} onClick={()=>void scan()}>{busy?"Scanning…":"Scan school contact storage"}</Button>
    {data && <>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-muted p-4"><p className="text-2xl font-bold">{data.trackedModules}</p><p className="text-sm">Tracked tables</p></div>
        <div className="rounded-2xl bg-muted p-4"><p className="text-2xl font-bold">{data.rowsWithContactFields}</p><p className="text-sm">Rows with contact fields</p></div>
        <div className="rounded-2xl bg-muted p-4"><p className="text-2xl font-bold">{data.modulesWithRequiredFields}</p><p className="text-sm">Tables with required contact fields</p></div>
      </div>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b"><th className="p-3">Module</th><th className="p-3 text-right">Records</th><th className="p-3 text-right">With contact fields</th><th className="p-3">Dependency</th></tr></thead><tbody>{data.rows.map(row=><tr key={row.table} className="border-b"><td className="p-3 font-medium">{row.label}</td><td className="p-3 text-right tabular-nums">{row.totalRecords}</td><td className="p-3 text-right tabular-nums">{row.plaintextRecords}</td><td className="p-3">{row.identityDependency?"Login / shared identity":row.requiredFields.length?"Required fields: "+row.requiredFields.join(", "):"Nullable fields"}</td></tr>)}</tbody></table></div>
      <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">Cutover remains locked. Counts include empty strings, repeated contacts and account identity records; they are not counts of unique people. Free-text, logs, external providers and backups are not covered by this scan.</p>
    </>}
  </CardContent></Card>;
}

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Download, RotateCcw, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSchool } from "@/contexts/school-context";
import { parseImportCsv, MAX_IMPORT_BYTES, safeCsvCell } from "./admin-import-core";

type Config = { kind: string; title: string; description: string; headers: string[]; sample: string[] };
type ErrorRow = { row: number; message: string };
type History = { id: string; entityType: string; summary: string; actorName: string; createdAt: string; rollbackAvailable: boolean };


export function BulkAdminImport({ config }: { config: Config }) {
  const { school } = useSchool(); const [rows, setRows] = useState<Record<string, string>[]>([]); const [errors, setErrors] = useState<ErrorRow[]>([]); const [file, setFile] = useState(""); const [busy, setBusy] = useState(false); const [history, setHistory] = useState<History[]>([]);
  const [importRequestId, setImportRequestId] = useState<string>("");
  const [validated, setValidated] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [historyError, setHistoryError] = useState(false);
  const lock = useRef(false);
  async function loadHistory() {
    try { const r = await fetch("/api/v1/bulk-admin/history", { cache: "no-store" }); const b = await r.json(); if (!r.ok || !b.success) throw new Error("History unavailable"); setHistory(b.data); setHistoryError(false); }
    catch { setHistoryError(true); }
  }
  useEffect(() => {
    let cancelled = false;
    void fetch("/api/v1/bulk-admin/history", { cache: "no-store" })
      .then((response) => response.json().then((body) => ({ response, body })))
      .then(({ response, body }) => {
        if (!cancelled) { if (response.ok && body.success) setHistory(body.data); else setHistoryError(true); }
      }).catch(() => { if (!cancelled) setHistoryError(true); });
    return () => { cancelled = true; };
  }, []);
  function download(name: string, content: string) { const url = URL.createObjectURL(new Blob([content], { type: "text/csv" })); const a = document.createElement("a"); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url); }
  function template() { download(`${config.kind}-template.csv`, `${config.headers.join(",")}\n${config.sample.map(safeCsvCell).join(",")}`); }
  async function read(selected: File) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setFile(selected.name); setImportRequestId(""); setRows([]); setErrors([]); setValidated(false); setAttempted(false);
    try {
      if(selected.size>MAX_IMPORT_BYTES)throw Error("File exceeds the 2 MB import limit.");
      const parsed=parseImportCsv(await selected.text(),config.headers);
      setRows(parsed);
    } catch (e) { setErrors([{ row: 0, message: e instanceof Error ? e.message : "Unable to read file." }]); }
    finally { lock.current = false; setBusy(false); }
  }
  async function validate() {
    if (lock.current || attempted || !rows.length) return;
    lock.current = true; setBusy(true); setErrors([]); setValidated(false);
    try {
      const response = await fetch(`/api/v1/bulk-admin/${config.kind}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rows, dryRun: true }) });
      const body = await response.json();
      if (!response.ok || !body.success) throw new Error(body.message || "Validation failed.");
      if (!body.data.valid) { setErrors(body.data.errors); return; }
      setValidated(true);
    } catch (e) { setErrors([{ row: 0, message: e instanceof Error ? e.message : "Validation failed." }]); }
    finally { lock.current = false; setBusy(false); }
  }
  async function importRows() {
    if (lock.current || !validated || attempted || !rows.length || !confirm(`Import ${rows.length} validated rows?`)) return;
    lock.current = true; setBusy(true); setAttempted(true); setValidated(false);
    try {
      const key = importRequestId || crypto.randomUUID();
      setImportRequestId(key);
      const response = await fetch(`/api/v1/bulk-admin/${config.kind}`, { method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": key }, body: JSON.stringify({ rows }) });
      const body = await response.json();
      if (!response.ok || !body.success) throw new Error(body.message || "Import failed.");
      toast.success(body.message); setRows([]); setFile(""); await loadHistory();
    } catch (e) { setErrors([{ row: 0, message: (e instanceof Error ? e.message : "Import failed.") + " Review import history and existing records before uploading a new file." }]); await loadHistory(); }
    finally { lock.current = false; setBusy(false); }
  }
  async function rollback(id: string) {
    if (lock.current || !confirm("Remove only the records created by this import?")) return;
    lock.current = true; setBusy(true);
    try { const response = await fetch("/api/v1/bulk-admin/history", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ auditId: id }) }); const body = await response.json(); if (!response.ok || !body.success) throw new Error(body.message || "Rollback failed."); toast.success(body.message); await loadHistory(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Rollback failed."); }
    finally { lock.current = false; setBusy(false); }
  }
  return <div className="space-y-6"><PageHeader eyebrow="Bulk operations" title={config.title} description={config.description} />
    <Card className="rounded-2xl"><CardHeader><CardTitle>1. Template and export</CardTitle></CardHeader><CardContent className="flex flex-wrap gap-3"><Button variant="outline" onClick={template}><Download className="mr-2 size-4" />Download template</Button><Button variant="outline" asChild><a href={`/api/v1/bulk-admin/${config.kind}`}><Download className="mr-2 size-4" />Export current data</a></Button></CardContent></Card>
    <Card className="rounded-2xl"><CardHeader><CardTitle>2. Upload, map and validate</CardTitle></CardHeader><CardContent className="space-y-4"><label className="flex cursor-pointer items-center justify-center rounded-2xl border-2 border-dashed p-8 text-sm font-semibold"><UploadCloud className="mr-2 size-5" />{file || "Choose CSV file"}<input className="sr-only" type="file" accept=".csv" disabled={busy} onChange={(e) => { const selected = e.target.files?.[0]; e.target.value = ""; if (selected) void read(selected); }} /></label><p className="text-xs text-muted-foreground">Columns map by name. Use the current template, preserve text identifiers and include all columns. Maximum 1,000 rows and 2 MB. Quoted multiline values are supported. Exports neutralize spreadsheet formulas.</p>{rows.length ? <p className="text-sm font-semibold">{rows.length} rows ready for server dry run.</p> : null}{errors.length ? <div className="rounded-xl bg-destructive/10 p-4 text-sm"><p className="font-bold">{errors.length} errors found</p>{errors.slice(0, 8).map((e) => <p key={`${e.row}-${e.message}`}>Row {e.row}: {e.message}</p>)}<Button className="mt-3" size="sm" variant="outline" onClick={() => download(`${config.kind}-errors.csv`, `row,message\n${errors.map((e) => `${e.row},${safeCsvCell(e.message)}`).join("\n")}`)}>Download error CSV</Button></div> : null}{rows.length > 0 && <div className="max-h-64 overflow-auto rounded-lg border"><table className="w-full text-xs"><thead className="sticky top-0 bg-card"><tr>{config.headers.map(h => <th key={h} className="p-2 text-left">{h}</th>)}</tr></thead><tbody>{rows.slice(0, 10).map((row, index) => <tr key={index} className="border-t">{config.headers.map(h => <td key={h} className="p-2">{row[h]}</td>)}</tr>)}</tbody></table></div>}
    <div className="flex flex-wrap items-center gap-2"><Button type="button" variant="outline" disabled={busy || attempted || !rows.length} onClick={() => void validate()}>{busy ? "Working…" : "Validate on server"}</Button><Button type="button" disabled={busy || !validated || attempted} onClick={() => void importRows()}>Import validated rows</Button>{validated && <p role="status" className="text-sm text-muted-foreground">Server validation passed. Review the preview before importing all {rows.length} rows.</p>}</div></CardContent></Card>
    <Card className="rounded-2xl"><CardHeader><CardTitle>Recent import history</CardTitle></CardHeader><CardContent className="space-y-3">{historyError && <div role="alert" className="flex items-center gap-3 text-sm">Import history unavailable. <Button size="sm" variant="outline" disabled={busy} onClick={() => void loadHistory()}>Retry</Button></div>}{history.filter((h) => h.entityType === config.kind).map((h) => <div key={h.id} className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-semibold">{h.summary}</p><p className="text-xs text-muted-foreground">{h.actorName} · {new Date(h.createdAt).toLocaleString()}</p></div><Button size="sm" variant="outline" disabled={busy || !h.rollbackAvailable} onClick={() => rollback(h.id)}><RotateCcw className="mr-2 size-4" />{h.rollbackAvailable ? "Safe rollback" : "Rolled back"}</Button></div>)}{!historyError && !history.some((h) => h.entityType === config.kind) ? <p className="text-sm text-muted-foreground">No imports yet.</p> : null}</CardContent></Card>
    <Button variant="ghost" asChild><Link href={`/${school.slug}/bulk-operations`}>Back to all bulk operations</Link></Button>
  </div>;
}

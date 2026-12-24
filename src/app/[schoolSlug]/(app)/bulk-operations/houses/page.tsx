"use client";

import { useRef, useState } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

const TEMPLATE =
  "name,code,color,description,displayOrder,active\nRed House,RED,#DC2626,Red house,1,TRUE\nBlue House,BLUE,#2563EB,Blue house,2,TRUE";

function parseCsv(text: string) {
  const lines = text
    .trim()
    .split(/\r?\n/)
    .filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map((v) => v.trim());
  return lines.slice(1).map((line) => {
    const values = line.split(",").map((v) => v.trim());
    return Object.fromEntries(headers.map((h, i) => [h, values[i] ?? ""]));
  });
}

export default function BulkHousesPage() {
  const [csv, setCsv] = useState(TEMPLATE);
  const [fileName, setFileName] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function downloadTemplate() {
    const blob = new Blob([TEMPLATE + "\n"], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "houses-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsv(text);
    setFileName(file.name);
    toast.success(`Loaded ${file.name}`);
  }

  async function importRows() {
    const rows = parseCsv(csv);
    if (!rows.length) return toast.error("Add at least one house row.");
    setSaving(true);
    try {
      const res = await fetch("/api/v1/houses/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows }),
      });
      const json = await res.json();
      if (!res.ok || !json.success)
        throw new Error(json.message || "Import failed.");
      toast.success(json.message);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Import failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 p-4 pb-12 sm:p-6">
      <PageHeader
        eyebrow="Bulk Operations"
        title="Student Houses"
        description="Create new houses or update existing houses by matching house name or code."
        action={
          <Button variant="outline" size="sm" onClick={downloadTemplate}>
            <Download className="size-4" />
            Download CSV template
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileSpreadsheet className="size-4.5 text-primary" />
            Upload or edit CSV
          </CardTitle>
          <CardDescription>
            Columns: name, code, color, description, displayOrder, active. Existing name or code is updated; otherwise a new house is created.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-muted/25 p-6 text-center">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(event) => void handleFileChange(event)}
            />
            <Upload className="size-6 text-primary" />
            <p className="text-sm font-semibold">
              {fileName ? `Loaded: ${fileName}` : "Upload a CSV file or edit rows below"}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              Choose CSV file
            </Button>
          </div>

          <Textarea
            className="min-h-56 font-mono text-xs"
            value={csv}
            onChange={(e) => setCsv(e.target.value)}
            aria-label="Houses CSV data"
          />

          <div className="flex justify-stretch sm:justify-end">
            <Button
              className="w-full sm:w-auto"
              onClick={importRows}
              disabled={saving}
            >
              {saving ? "Importing..." : "Create / Update Houses"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

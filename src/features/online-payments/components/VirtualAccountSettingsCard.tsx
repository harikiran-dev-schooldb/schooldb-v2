"use client";

import { useState } from "react";
import { Landmark, Save } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export function VirtualAccountSettingsCard({
  initialEnabled,
  initialPrefix,
  initialIfsc,
  initialBankName,
  initialUpiSuffix,
}: {
  initialEnabled: boolean;
  initialPrefix: string;
  initialIfsc: string;
  initialBankName: string;
  initialUpiSuffix: string;
}) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [prefix, setPrefix] = useState(initialPrefix);
  const [ifsc, setIfsc] = useState(initialIfsc);
  const [bankName, setBankName] = useState(initialBankName);
  const [upiSuffix, setUpiSuffix] = useState(initialUpiSuffix);
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/v1/payment-settings/virtual-account", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled,
          prefix: prefix.trim(),
          ifsc: ifsc.trim(),
          bankName: bankName.trim(),
          upiSuffix: upiSuffix.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not save settings.");
      toast.success("Virtual account auto-collect settings saved.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Landmark className="size-4 text-primary" />
              Virtual Account / e-Collect (Flat-Fee Auto-Reconcile)
            </CardTitle>
            <CardDescription className="mt-1">
              Assign every student a dedicated NEFT/IMPS/UPI Virtual Account so bank transfers auto-generate fee receipts with minimal flat cost.
            </CardDescription>
          </div>
          <Switch checked={enabled} onCheckedChange={setEnabled} aria-label="Enable Virtual Account auto-collect" />
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="va-prefix">Account Prefix</Label>
            <Input
              id="va-prefix"
              value={prefix}
              onChange={(e) => setPrefix(e.target.value.toUpperCase())}
              placeholder="e.g. SCHDB"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="va-ifsc">IFSC Code</Label>
            <Input
              id="va-ifsc"
              value={ifsc}
              onChange={(e) => setIfsc(e.target.value.toUpperCase())}
              placeholder="e.g. ICIC0000104"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="va-bank">Bank Name</Label>
            <Input
              id="va-bank"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="e.g. ICICI Bank e-Collect"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="va-upi">Virtual UPI Handle (optional)</Label>
            <Input
              id="va-upi"
              value={upiSuffix}
              onChange={(e) => setUpiSuffix(e.target.value)}
              placeholder="e.g. icici"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <Button type="submit" disabled={saving}>
              <Save className="mr-1.5 size-4" />
              {saving ? "Saving..." : "Save Virtual Account Settings"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

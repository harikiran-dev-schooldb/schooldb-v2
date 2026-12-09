"use client";

import { Copy, ShieldAlert, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { privacyAssuranceSummary } from "./privacy-assurance-core";

export function PrivacyAssurancePanel({
  vaultStatus,
  verifiedRecoveryCopies,
  approvedBrowsers,
  contactMigrationStatus,
  privacyMode,
}: {
  vaultStatus: string | null;
  verifiedRecoveryCopies: number;
  approvedBrowsers: number;
  contactMigrationStatus: string;
  privacyMode: string;
}) {
  const report = privacyAssuranceSummary({
    vaultStatus,
    verifiedRecoveryCopies,
    approvedBrowsers,
    contactMigrationStatus,
    privacyMode,
  });

  async function copyStatement() {
    try {
      await navigator.clipboard.writeText(report.principalExplanation);
      toast.success("Evidence-limited privacy statement copied.");
    } catch {
      toast.error("Could not copy. Select the statement text instead.");
    }
  }

  return (
    <Card className="mb-6 border-border/70" aria-labelledby="privacy-assurance-heading">
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle id="privacy-assurance-heading" className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-primary" />
            What you can tell your school about privacy
          </CardTitle>
          <Badge variant="outline">Evidence, not a certification</Badge>
        </div>
        <CardDescription>
          This school-scoped summary uses the current Vault and migration status.
          It does not prove that every record is encrypted or that data leaks are impossible.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div className="grid gap-2 sm:grid-cols-3">
          <div className="rounded-xl border p-3">
            <p className="text-xs text-muted-foreground">Contact Vault prerequisites</p>
            <p className="mt-1 font-semibold">{report.vaultReady ? "Ready for encrypted copies" : "Not fully ready"}</p>
          </div>
          <div className="rounded-xl border p-3">
            <p className="text-xs text-muted-foreground">Contact migration</p>
            <p className="mt-1 font-semibold">{report.contactMigrationVerified ? "Marked verified" : "Not verified"}</p>
          </div>
          <div className="rounded-xl border p-3">
            <p className="text-xs text-muted-foreground">Privacy operating mode</p>
            <p className="mt-1 font-semibold">{report.encryptedMode ? "School-encrypted" : "Not school-encrypted"}</p>
          </div>
        </div>
        {report.blockers.length > 0 && (
          <div className="flex gap-3 rounded-xl border p-3">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">Why a full encryption claim is not justified</p>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-muted-foreground">
                {report.blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}
              </ul>
            </div>
          </div>
        )}
        <div className="rounded-xl border p-4">
          <p className="font-semibold">Principal-facing statement (copy only with these limitations)</p>
          <p className="mt-2 leading-6 text-muted-foreground">{report.principalExplanation}</p>
          <Button type="button" className="mt-3" variant="outline" size="sm" onClick={() => void copyStatement()}>
            <Copy className="size-4" />
            Copy accurate statement
          </Button>
        </div>
        <p className="text-xs leading-5 text-muted-foreground">
          Use the Contact Storage Inventory and Migration Readiness scans below for record counts.
          They exclude some historical backups and external services. A third-party security audit
          and a contractual data-protection review are separate work, not confirmed by this panel.
        </p>
      </CardContent>
    </Card>
  );
}

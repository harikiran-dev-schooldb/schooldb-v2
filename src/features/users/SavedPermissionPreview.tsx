"use client";

import { useMemo, useState } from "react";
import { Check, CheckCircle2, Info, RefreshCw, ShieldCheck, X, XCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { previewAuthorization } from "@/lib/authorization/preview";

type PreviewFilter = "allowed" | "denied" | "all";

type GroupedModulePermissions = {
  moduleKey: string;
  moduleLabel: string;
  items: Array<{
    permission: string;
    actionLabel: string;
    allowed: boolean;
    reason: string;
  }>;
  allowedCount: number;
  deniedCount: number;
};

const SOURCE_LABELS: Record<string, string> = {
  PERMISSION_TEMPLATE: "Permission Template",
  STAFF_OVERRIDE: "Custom Staff Override",
  BASE_ROLE: "Base Role Defaults",
  ADMIN_ROLE: "Admin Role",
  SELF_SERVICE_ROLE: "Self-Service Role",
};

function toReadableWords(raw: string): string {
  return raw
    .split("_")
    .filter(Boolean)
    .map((word) => {
      if (word === "IDS") return "IDs";
      if (word === "ID") return "ID";
      if (word === "HR") return "HR";
      if (word === "RBAC") return "RBAC";
      if (word === "CSV") return "CSV";
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}

function formatSource(source: string): string {
  return SOURCE_LABELS[source] ?? toReadableWords(source);
}

function formatPermission(permission: string): {
  moduleKey: string;
  moduleLabel: string;
  actionLabel: string;
} {
  const [rawModule = permission, rawAction = ""] = permission.split(":");
  return {
    moduleKey: rawModule,
    moduleLabel: toReadableWords(rawModule),
    actionLabel: rawAction ? toReadableWords(rawAction) : "Access",
  };
}

function formatReason(reason: string): string {
  return reason.replace(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g, (token) =>
    toReadableWords(token).toLowerCase(),
  );
}

export function SavedPermissionPreview({ membershipId }: { membershipId: string }) {
  const [result, setResult] = useState<ReturnType<typeof previewAuthorization> | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<PreviewFilter>("allowed");

  async function load() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/v1/staff-accounts/${membershipId}/authorization`, {
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Unable to preview permissions.");
      setResult(body.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to preview permissions.");
    } finally {
      setBusy(false);
    }
  }

  const { allowedChecks, deniedChecks, groupedVisible } = useMemo(() => {
    const checks = result?.checks ?? [];
    const allowed = checks.filter((check) => check.allowed);
    const denied = checks.filter((check) => !check.allowed);
    const visible =
      filter === "allowed" ? allowed : filter === "denied" ? denied : checks;

    const groupsMap = new Map<string, GroupedModulePermissions>();
    for (const check of visible) {
      const { moduleKey, moduleLabel, actionLabel } = formatPermission(check.permission);
      let group = groupsMap.get(moduleKey);
      if (!group) {
        group = {
          moduleKey,
          moduleLabel,
          items: [],
          allowedCount: 0,
          deniedCount: 0,
        };
        groupsMap.set(moduleKey, group);
      }
      group.items.push({
        permission: check.permission,
        actionLabel,
        allowed: check.allowed,
        reason: formatReason(check.reason),
      });
      if (check.allowed) {
        group.allowedCount += 1;
      } else {
        group.deniedCount += 1;
      }
    }

    return {
      allowedChecks: allowed,
      deniedChecks: denied,
      groupedVisible: Array.from(groupsMap.values()),
    };
  }, [result, filter]);

  return (
    <div className="space-y-3.5 rounded-2xl border border-border/70 bg-white p-4 dark:bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <Button type="button" size="sm" disabled={busy} onClick={load}>
          {busy ? (
            <RefreshCw className="mr-1.5 size-3.5 animate-spin" />
          ) : (
            <ShieldCheck className="mr-1.5 size-3.5" />
          )}
          {result ? "Refresh saved effective permissions" : "Verify saved effective permissions"}
        </Button>

        {result ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center rounded-full border border-primary/20 bg-primary/5 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              Source: {formatSource(result.effective.source)}
            </span>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                result.privacy.allowed
                  ? "border-emerald-200 bg-emerald-50/80 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                  : "border-amber-200 bg-amber-50/80 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
              }`}
            >
              Privacy Authority: {result.privacy.allowed ? "Eligible" : "Not Granted"}
            </span>
          </div>
        ) : null}
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
        >
          {error}
        </p>
      ) : null}

      {result ? (
        <div className="space-y-3">
          <div className="flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/50 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-700 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-slate-200">
            <Info className="mt-0.5 size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <p>{result.explanation}</p>
          </div>

          <div
            role="tablist"
            aria-label="Filter permissions by access status"
            className="grid grid-cols-3 gap-1 rounded-xl border border-border/70 bg-slate-50/80 p-1 dark:bg-muted/40"
          >
            <button
              type="button"
              role="tab"
              aria-selected={filter === "allowed"}
              onClick={() => setFilter("allowed")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                filter === "allowed"
                  ? "bg-white text-emerald-700 shadow-xs ring-1 ring-emerald-200 dark:bg-card dark:text-emerald-300 dark:ring-emerald-500/30"
                  : "text-slate-600 hover:text-foreground dark:text-slate-300"
              }`}
            >
              <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Has Permission</span>
              <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-0">
                {allowedChecks.length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={filter === "denied"}
              onClick={() => setFilter("denied")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                filter === "denied"
                  ? "bg-white text-rose-700 shadow-xs ring-1 ring-rose-200 dark:bg-card dark:text-rose-300 dark:ring-rose-500/30"
                  : "text-slate-600 hover:text-foreground dark:text-slate-300"
              }`}
            >
              <XCircle className="size-3.5 text-rose-600 dark:text-rose-400" />
              <span>Doesn&apos;t Have</span>
              <span className="rounded-full bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 ring-1 ring-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-0">
                {deniedChecks.length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={filter === "all"}
              onClick={() => setFilter("all")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                filter === "all"
                  ? "bg-white text-foreground shadow-xs ring-1 ring-border dark:bg-card"
                  : "text-slate-600 hover:text-foreground dark:text-slate-300"
              }`}
            >
              <span>All</span>
              <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-muted dark:text-slate-200">
                {result.checks.length}
              </span>
            </button>
          </div>

          <div className="overflow-hidden rounded-xl border border-border/70 bg-white dark:bg-card">
            <div className="flex items-center justify-between border-b border-border/60 bg-slate-50/70 px-3.5 py-2 text-[11px] font-semibold text-slate-600 dark:bg-muted/30 dark:text-slate-300">
              <span>Module & Actions ({groupedVisible.length})</span>
              <span>Access</span>
            </div>
            <div className="max-h-80 divide-y divide-border/60 overflow-y-auto bg-white dark:bg-card">
              {groupedVisible.length > 0 ? (
                groupedVisible.map((group) => {
                  const uniqueReasons = Array.from(new Set(group.items.map((item) => item.reason)));
                  const sharedReason = uniqueReasons.length === 1 ? uniqueReasons[0] : null;

                  return (
                    <div
                      key={group.moduleKey}
                      className="space-y-2 px-3.5 py-3 text-xs transition-colors hover:bg-slate-50/60 dark:hover:bg-muted/20"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-foreground">{group.moduleLabel}</p>
                        <div className="flex items-center gap-1.5">
                          {group.allowedCount > 0 ? (
                            <span className="rounded-full border border-emerald-200 bg-emerald-50/80 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                              {group.allowedCount} Allowed
                            </span>
                          ) : null}
                          {group.deniedCount > 0 ? (
                            <span className="rounded-full border border-rose-200 bg-rose-50/80 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                              {group.deniedCount} Denied
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {group.items.map((item) => (
                          <span
                            key={item.permission}
                            title={item.reason}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-medium ${
                              item.allowed
                                ? "border-emerald-200/90 bg-emerald-50/70 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"
                                : "border-rose-200/90 bg-rose-50/70 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
                            }`}
                          >
                            {item.allowed ? (
                              <Check className="size-3 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <X className="size-3 text-rose-600 dark:text-rose-400" />
                            )}
                            {item.actionLabel}
                          </span>
                        ))}
                      </div>

                      {sharedReason ? (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {sharedReason}
                        </p>
                      ) : null}
                    </div>
                  );
                })
              ) : (
                <p className="px-3.5 py-6 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
                  {filter === "allowed"
                    ? "This staff member does not have any allowed permissions in this preview."
                    : "No denied permissions — all checked permissions are allowed."}
                </p>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

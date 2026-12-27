"use client";

import { useMemo, useState, type ComponentType } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  History,
  KeyRound,
  Laptop,
  LockKeyhole,
  MailCheck,
  MessageSquare,
  RotateCcw,
  Search,
  ShieldCheck,
  Smartphone,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { PageContainer, PageHeader } from "@/components/common/layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { AccountSecurityPanel } from "@/features/auth/components/AccountSecurityPanel";
import { ContactChangeInbox } from "@/features/contact-access/ContactChangeInbox";
import { ContactDeliveryInbox } from "@/features/contact-access/ContactDeliveryInbox";
import { cn } from "@/lib/utils";
import { ContactInventoryPanel } from "./ContactInventoryPanel";
import { ContactMigrationPanel } from "./ContactMigrationPanel";
import { DataRetentionPanel } from "./DataRetentionPanel";
import { MigrationReadinessPanel } from "./MigrationReadinessPanel";
import { ModuleContactPreviewPanel } from "./ModuleContactPreviewPanel";
import { PrivacyAssurancePanel } from "./PrivacyAssurancePanel";
import { PrivacyRolloutPanel } from "./PrivacyRolloutPanel";
import type { PrivacyPolicyRecord } from "./privacy-policy";
import type {
  PrivacyReadiness,
  PrivacyRolloutState,
} from "./privacy-rollout-core";
import {
  VaultActivationPanel,
  type VaultSnapshot,
} from "./VaultActivationPanel";
import { VaultKeyRotationPanel } from "./VaultKeyRotationPanel";

type Policy = PrivacyPolicyRecord & {
  googleSignInAvailable: boolean;
  passkeyAvailable: boolean;
  emailOtpAvailable: boolean;
  mobileOtpAvailable: boolean;
  whatsappAvailable: boolean;
};

type Readiness = {
  activeAccountCount: number;
  mobileOnlyAccountCount: number;
  readyToDisableMobileOtp: boolean;
  emailOtpConfigured: boolean;
  affectedAccounts: Array<{
    membershipId: string;
    role: string;
    name: string;
    status: string;
  }>;
};

type IconComponent = ComponentType<{ className?: string }>;
type TabKey = "overview" | "access" | "devices" | "privacy" | "vault" | "audit";

const TABS: Array<{ key: TabKey; label: string; icon: IconComponent }> = [
  { key: "overview", label: "Overview", icon: ShieldCheck },
  { key: "access", label: "Access & Sign-in", icon: MailCheck },
  { key: "devices", label: "Trusted Devices", icon: Laptop },
  { key: "privacy", label: "Privacy & Migration", icon: LockKeyhole },
  { key: "vault", label: "Vault & Keys", icon: KeyRound },
  { key: "audit", label: "Retention & Audit", icon: History },
];

const POLICY_KEYS = [
  "googleSignInEnabled",
  "emailOtpEnabled",
  "mobileOtpEnabled",
  "parentSelfRegistrationEnabled",
  "mode",
] as const;

function csvCell(value: string) {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

function MetricCard({
  icon: Icon,
  label,
  value,
  detail,
  tone = "default",
}: {
  icon: IconComponent;
  label: string;
  value: string;
  detail: string;
  tone?: "default" | "success" | "warning";
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border bg-background/85 p-4 shadow-xs",
        tone === "success" && "border-emerald-500/20 bg-emerald-500/[0.04]",
        tone === "warning" && "border-amber-500/25 bg-amber-500/[0.05]",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <Icon
          className={cn(
            "size-4 text-muted-foreground",
            tone === "success" && "text-emerald-600 dark:text-emerald-400",
            tone === "warning" && "text-amber-600 dark:text-amber-400",
          )}
        />
      </div>
      <p className="mt-2.5 text-2xl font-black tracking-tight tabular-nums">
        {value}
      </p>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">{detail}</p>
    </div>
  );
}

function Setting({
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-4 rounded-2xl border p-4 transition-colors",
        checked && "border-primary/25 bg-primary/[0.035]",
        disabled && "opacity-60",
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold">{label}</p>
          <Badge variant={checked ? "success" : "outline"}>
            {checked ? "Enabled" : "Disabled"}
          </Badge>
        </div>
        <p className="mt-1.5 text-sm leading-5 text-muted-foreground">
          {description}
        </p>
      </div>
      <Switch
        className="mt-0.5 shrink-0"
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
        aria-label={label}
      />
    </div>
  );
}

function PrivacyMode({
  title,
  description,
  selected,
  disabled,
  badge,
  onSelect,
}: {
  title: string;
  description: string;
  selected?: boolean;
  disabled?: boolean;
  badge: string;
  onSelect?: () => void;
}) {
  return (
    <label
      className={cn(
        "relative block cursor-pointer rounded-2xl border p-4 transition-colors",
        selected
          ? "border-primary/40 bg-primary/[0.05] ring-1 ring-primary/15"
          : "hover:border-primary/20",
        disabled && "cursor-not-allowed opacity-55 hover:border-border",
      )}
    >
      <div className="flex items-start gap-3">
        <input
          className="mt-1 size-4 accent-primary"
          type="radio"
          name="privacy-mode"
          disabled={disabled}
          checked={Boolean(selected)}
          onChange={onSelect}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">{title}</span>
            <Badge variant={selected ? "default" : "outline"}>{badge}</Badge>
          </div>
          <p className="mt-1.5 text-sm leading-5 text-muted-foreground">
            {description}
          </p>
        </div>
      </div>
    </label>
  );
}

function ChannelImpactStrip({
  mode,
}: {
  mode: "STANDARD" | "SCHOOL_ENCRYPTED" | "NO_COLLECTION";
}) {
  const items = [
    {
      channel: "WhatsApp",
      status: mode === "STANDARD" ? "Allowed" : "Blocked",
      ok: mode === "STANDARD",
    },
    {
      channel: "SMS (future)",
      status: mode === "STANDARD" ? "Policy permits" : "Blocked",
      ok: mode === "STANDARD",
    },
    {
      channel: "External Email",
      status: mode === "STANDARD" ? "Standard" : "Auth link only for PII",
      ok: true,
    },
  ];

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border/70 bg-muted/20 p-3 text-xs">
      <span className="inline-flex items-center gap-1.5 font-bold text-muted-foreground">
        <MessageSquare className="size-3.5 text-primary" />
        Communication channel impact:
      </span>
      {items.map((item) => (
        <span
          key={item.channel}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold",
            item.ok
              ? "border-emerald-500/25 bg-emerald-500/[0.07] text-emerald-700 dark:text-emerald-300"
              : "border-rose-500/25 bg-rose-500/[0.07] text-rose-700 dark:text-rose-300",
          )}
        >
          {item.channel}: {item.status}
        </span>
      ))}
    </div>
  );
}

export function PrivacySecurityCenter({
  schoolSlug,
  initialPolicy,
  readiness,
  recentlyAuthenticated,
  audit,
  initialVault,
  initialRollout,
  migrationPreviewEnabled,
  modulePreviewEnabled,
  canRecordReview,
}: {
  schoolSlug: string;
  migrationPreviewEnabled: boolean;
  modulePreviewEnabled: boolean;
  canRecordReview: boolean;
  initialPolicy: Policy;
  readiness: Readiness;
  recentlyAuthenticated: boolean;
  audit: Array<{
    id: string;
    actorName: string;
    summary: string;
    createdAt: string;
  }>;
  initialVault: VaultSnapshot;
  initialRollout: {
    rollout: {
      state: PrivacyRolloutState;
      version: number;
      productionEnabled: boolean;
      lastReason: string | null;
      updatedAt: string;
    };
    readiness: PrivacyReadiness;
    events: Array<{
      id: string;
      fromState: PrivacyRolloutState;
      toState: PrivacyRolloutState;
      reason: string;
      createdAt: string;
    }>;
    productionReleaseEnabled: boolean;
  };
}) {
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [savedPolicy, setSavedPolicy] = useState<Policy>(initialPolicy);
  const [policy, setPolicy] = useState<Policy>(initialPolicy);
  const [vaultSnapshot, setVaultSnapshot] =
    useState<VaultSnapshot>(initialVault);
  const [saving, setSaving] = useState(false);
  const [auditQuery, setAuditQuery] = useState("");
  const [auditFilter, setAuditFilter] = useState<
    "ALL" | "POLICY" | "VAULT" | "DEVICE"
  >("ALL");

  const approvedDevices = vaultSnapshot.devices.filter(
    (device) => device.status === "APPROVED",
  ).length;
  const verifiedRecoveries = vaultSnapshot.recovery.filter(
    (item) => item.verifiedAt,
  ).length;
  const vaultActive = vaultSnapshot.vault?.status === "ACTIVE";
  const emailReadyAccounts = Math.max(
    0,
    readiness.activeAccountCount - readiness.mobileOnlyAccountCount,
  );
  const encryptedModeReady =
    savedPolicy.mode === "SCHOOL_ENCRYPTED" ||
    (vaultActive &&
      verifiedRecoveries >= 2 &&
      approvedDevices > 0 &&
      policy.contactMigrationStatus === "VERIFIED" &&
      readiness.readyToDisableMobileOtp);

  const dirty = POLICY_KEYS.some((key) => policy[key] !== savedPolicy[key]);
  const set = (key: keyof Policy, value: boolean) =>
    setPolicy((current) => ({ ...current, [key]: value }));

  const readinessSteps: Array<{
    key: string;
    label: string;
    done: boolean;
    tab: TabKey;
    detail: string;
  }> = [
    {
      key: "vault",
      label: "Initialize Contact Vault",
      done: vaultActive,
      tab: "vault",
      detail: vaultActive
        ? `Key version ${vaultSnapshot.vault?.activeKeyVersion ?? "—"} active`
        : "Set up from an approved Principal browser",
    },
    {
      key: "recovery",
      label: "Verify 2 offline recovery codes",
      done: verifiedRecoveries >= 2,
      tab: "vault",
      detail: `${verifiedRecoveries}/2 recovery copies verified`,
    },
    {
      key: "fallback",
      label: "Confirm email login fallback",
      done: readiness.readyToDisableMobileOtp,
      tab: "access",
      detail: `${emailReadyAccounts}/${readiness.activeAccountCount} active accounts ready`,
    },
    {
      key: "migration",
      label: "Verify encrypted contact coverage",
      done: policy.contactMigrationStatus === "VERIFIED",
      tab: "privacy",
      detail: `Current status: ${policy.contactMigrationStatus.replaceAll("_", " ").toLowerCase()}`,
    },
  ];
  const completedSteps = readinessSteps.filter((step) => step.done).length;
  const nextStep = readinessSteps.find((step) => !step.done) ?? null;

  const filteredAudit = useMemo(() => {
    const q = auditQuery.trim().toLowerCase();
    return audit.filter((event) => {
      const text = `${event.summary} ${event.actorName}`.toLowerCase();
      if (auditFilter === "VAULT" && !/(vault|key|recovery|encrypt)/.test(text)) {
        return false;
      }
      if (
        auditFilter === "POLICY" &&
        !/(policy|mode|otp|sign-in|retention|privacy)/.test(text)
      ) {
        return false;
      }
      if (auditFilter === "DEVICE" && !/(device|browser|session)/.test(text)) {
        return false;
      }
      return !q || text.includes(q);
    });
  }, [audit, auditFilter, auditQuery]);

  async function save() {
    setSaving(true);
    try {
      const response = await fetch("/api/v1/privacy-policy", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-school-slug": schoolSlug,
        },
        body: JSON.stringify({
          mode: policy.mode,
          googleSignInEnabled: policy.googleSignInEnabled,
          passkeyEnabled: false,
          emailOtpEnabled: policy.emailOtpEnabled,
          mobileOtpEnabled: policy.mobileOtpEnabled,
          parentSelfRegistrationEnabled: policy.parentSelfRegistrationEnabled,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(
          payload.message || "Could not update privacy settings.",
        );
      }
      setPolicy(payload.data);
      setSavedPolicy(payload.data);
      toast.success("Privacy settings updated.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not update privacy settings.",
      );
    } finally {
      setSaving(false);
    }
  }

  function exportAuditCsv() {
    const header = ["Timestamp", "Actor", "Event"].map(csvCell).join(",");
    const rows = filteredAudit.map((event) =>
      [
        new Date(event.createdAt).toISOString(),
        event.actorName,
        event.summary,
      ]
        .map(csvCell)
        .join(","),
    );
    const blob = new Blob([[header, ...rows].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${schoolSlug}-privacy-audit.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Principal Control Room"
        title="Privacy & Security"
        description="Control school sign-in methods, Contact Vault encryption, recovery custody, and audit evidence — all enforced server-side."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href={`/${schoolSlug}/privacy-security/vault-guide`}>
              Contact Vault guide
            </Link>
          </Button>
        }
      />

      {/* Single-line tabbed navigation */}
      <nav
        aria-label="Privacy & Security sections"
        className="mb-5 flex flex-nowrap items-center gap-1 overflow-x-auto rounded-2xl border border-border/80 bg-card p-1.5 shadow-xs [scrollbar-width:thin]"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const selected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              aria-pressed={selected}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold transition-colors",
                selected
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-3.5 shrink-0" aria-hidden="true" />
              {tab.label}
              {tab.key === "access" && readiness.mobileOnlyAccountCount > 0 ? (
                <span
                  className={cn(
                    "ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                    selected
                      ? "bg-white/20 text-white"
                      : "bg-amber-500/15 text-amber-700 dark:text-amber-300",
                  )}
                >
                  {readiness.mobileOnlyAccountCount}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {!recentlyAuthenticated ? (
        <div
          role="alert"
          className="mb-5 flex gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/[0.07] p-4 text-sm text-amber-950 dark:text-amber-100"
        >
          <AlertTriangle className="mt-0.5 size-5 shrink-0" />
          <div>
            <p className="font-semibold">Recent authentication required</p>
            <p className="mt-1 text-amber-900/80 dark:text-amber-100/75">
              Sign out and sign in again before saving sensitive policy changes.
              Elevated sessions last 15 minutes.
            </p>
          </div>
        </div>
      ) : null}

      {/* OVERVIEW */}
      {activeTab === "overview" ? (
        <div className="space-y-5">
          <section className="relative overflow-hidden rounded-[26px] border border-primary/15 bg-gradient-to-br from-primary/[0.09] via-card to-emerald-500/[0.06] p-5 shadow-xs sm:p-6">
            <div
              aria-hidden
              className="absolute -right-12 -top-16 size-52 rounded-full bg-primary/10 blur-3xl"
            />
            <div className="relative grid gap-6 lg:grid-cols-[1.15fr_1fr] lg:items-center">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={vaultActive ? "success" : "warning"}>
                    {vaultActive ? (
                      <CheckCircle2 className="size-3" />
                    ) : (
                      <AlertTriangle className="size-3" />
                    )}
                    {vaultActive ? "Vault active" : "Vault setup required"}
                  </Badge>
                  <Badge variant="outline">
                    Mode: {policy.mode.replaceAll("_", " ")}
                  </Badge>
                  <Badge variant={recentlyAuthenticated ? "info" : "warning"}>
                    {recentlyAuthenticated
                      ? "Sensitive session verified"
                      : "Re-authentication required"}
                  </Badge>
                </div>

                <div>
                  <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                    School privacy posture
                  </h2>
                  <p className="mt-1.5 max-w-xl text-sm leading-6 text-muted-foreground">
                    Encryption keys stay inside authorised Principal browsers.
                    The Contact Vault protects encrypted contact copies (not
                    medical, identity, or uploaded document records).
                  </p>
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-muted-foreground">
                      School-encrypted readiness
                    </span>
                    <span className="font-bold tabular-nums text-foreground">
                      {completedSteps} of {readinessSteps.length} complete
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${(completedSteps / readinessSteps.length) * 100}%`,
                        background:
                          "linear-gradient(90deg, #0D9488 0%, #4F46E5 100%)",
                      }}
                    />
                  </div>
                </div>

                {nextStep ? (
                  <Button
                    size="sm"
                    onClick={() => setActiveTab(nextStep.tab)}
                    className="mt-1"
                  >
                    Next: {nextStep.label}
                    <ArrowRight className="size-3.5" />
                  </Button>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <MetricCard
                  icon={ShieldCheck}
                  label="Vault"
                  value={vaultActive ? "Active" : "Not active"}
                  detail={
                    vaultActive
                      ? `Key v${vaultSnapshot.vault?.activeKeyVersion ?? "—"}`
                      : "Initialize in Vault & Keys"
                  }
                  tone={vaultActive ? "success" : "warning"}
                />
                <MetricCard
                  icon={KeyRound}
                  label="Recovery"
                  value={`${verifiedRecoveries}/2`}
                  detail="Offline recovery copies"
                  tone={verifiedRecoveries >= 2 ? "success" : "warning"}
                />
                <MetricCard
                  icon={Smartphone}
                  label="Devices"
                  value={String(approvedDevices)}
                  detail="Approved Principal browsers"
                  tone={approvedDevices > 0 ? "success" : "warning"}
                />
                <MetricCard
                  icon={MailCheck}
                  label="Email fallback"
                  value={`${emailReadyAccounts}/${readiness.activeAccountCount}`}
                  detail="Accounts with proven path"
                  tone={readiness.readyToDisableMobileOtp ? "success" : "warning"}
                />
              </div>
            </div>
          </section>

          <ChannelImpactStrip mode={policy.mode} />

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {readinessSteps.map((step) => (
              <button
                key={step.key}
                type="button"
                onClick={() => setActiveTab(step.tab)}
                className="group flex flex-col justify-between gap-2 rounded-2xl border border-border/80 bg-card p-4 text-left transition-all hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  {step.done ? (
                    <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />
                  )}
                  <ArrowRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                </div>
                <div>
                  <p className="text-sm font-bold">{step.label}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {step.detail}
                  </p>
                </div>
              </button>
            ))}
          </div>

          <PrivacyAssurancePanel
            vaultStatus={vaultSnapshot.vault?.status ?? null}
            verifiedRecoveryCopies={verifiedRecoveries}
            approvedBrowsers={approvedDevices}
            contactMigrationStatus={policy.contactMigrationStatus}
            privacyMode={policy.mode}
          />
        </div>
      ) : null}

      {/* ACCESS & SIGN-IN */}
      {activeTab === "access" ? (
        <div className="grid items-start gap-4 xl:grid-cols-2">
          <Card className="border-border/70 shadow-sm">
            <CardHeader>
              <CardTitle>Sign-in methods</CardTitle>
              <CardDescription>
                Keep at least one verified access path available for every
                active account.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Setting
                label="Google Sign-In"
                description="Available when the platform Google provider is configured."
                checked={policy.googleSignInEnabled}
                onChange={(value) => set("googleSignInEnabled", value)}
              />
              <Setting
                label="Email OTP"
                description={
                  readiness.emailOtpConfigured
                    ? "Email delivery is configured; users verify ownership through a one-time code."
                    : "Email delivery is not configured. Keep another sign-in method available."
                }
                checked={policy.emailOtpEnabled}
                onChange={(value) => set("emailOtpEnabled", value)}
              />
              <Setting
                label="Mobile OTP"
                description={
                  readiness.readyToDisableMobileOtp
                    ? "Every active staff account has a verified email fallback."
                    : `${readiness.mobileOnlyAccountCount} active account(s) still lack a proven compatible email fallback.`
                }
                checked={policy.mobileOtpEnabled}
                onChange={(value) => set("mobileOtpEnabled", value)}
              />
              <Setting
                label="Parent self-registration"
                description="Parents must use a single-use school invitation and receive staff approval."
                checked={policy.parentSelfRegistrationEnabled}
                onChange={(value) =>
                  set("parentSelfRegistrationEnabled", value)
                }
              />
            </CardContent>
          </Card>

          <Card className="border-border/70 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="size-5 text-primary" />
                Account readiness
              </CardTitle>
              <CardDescription>
                Accounts that must retain a compatible sign-in path before
                mobile access changes.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <MetricCard
                  icon={Users}
                  label="Active"
                  value={String(readiness.activeAccountCount)}
                  detail="Accounts in scope"
                />
                <MetricCard
                  icon={AlertTriangle}
                  label="Fallback gaps"
                  value={String(readiness.mobileOnlyAccountCount)}
                  detail="Need attention"
                  tone={
                    readiness.mobileOnlyAccountCount === 0
                      ? "success"
                      : "warning"
                  }
                />
              </div>

              {readiness.affectedAccounts.length > 0 ? (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-semibold">
                      Accounts needing attention
                    </p>
                    <Badge variant="warning">
                      {readiness.affectedAccounts.length}
                    </Badge>
                  </div>
                  <ul className="max-h-72 space-y-2 overflow-auto pr-1 text-sm">
                    {readiness.affectedAccounts.map((account) => (
                      <li
                        key={account.membershipId}
                        className="flex items-center justify-between gap-3 rounded-xl border bg-muted/25 p-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium">{account.name}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {account.role.replaceAll("_", " ")}
                          </p>
                        </div>
                        <Badge variant="outline">
                          {account.status.replaceAll("_", " ").toLowerCase()}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.05] p-4">
                  <CheckCircle2 className="mt-0.5 size-5 text-emerald-600" />
                  <div>
                    <p className="text-sm font-semibold">
                      All active accounts have a compatible fallback
                    </p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      No account-level migration gaps were detected.
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* TRUSTED DEVICES */}
      {activeTab === "devices" ? <AccountSecurityPanel /> : null}

      {/* PRIVACY & MIGRATION */}
      {activeTab === "privacy" ? (
        <div className="space-y-5">
          <Card className="border-border/70 shadow-sm">
            <CardHeader>
              <CardTitle>Privacy operating mode</CardTitle>
              <CardDescription>
                Restricted modes stay locked until all technical and account
                prerequisites are verified. Privacy rules automatically override
                Communication Centre automations and channel fallbacks.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 lg:grid-cols-3">
                <PrivacyMode
                  title="Standard"
                  badge={policy.mode === "STANDARD" ? "Current" : "Available"}
                  selected={policy.mode === "STANDARD"}
                  description="Access controls with optional mobile OTP and WhatsApp workflows."
                  onSelect={() =>
                    setPolicy((current) => ({ ...current, mode: "STANDARD" }))
                  }
                />
                <PrivacyMode
                  title="School-encrypted"
                  badge={encryptedModeReady ? "Ready" : "Locked"}
                  disabled={!encryptedModeReady}
                  selected={policy.mode === "SCHOOL_ENCRYPTED"}
                  description={
                    encryptedModeReady
                      ? "Vault and migration prerequisites are complete. Mobile OTP will be disabled."
                      : "Requires active vault, 2 recovery copies, verified coverage, and email fallbacks."
                  }
                  onSelect={() =>
                    setPolicy((current) => ({
                      ...current,
                      mode: "SCHOOL_ENCRYPTED",
                      mobileOtpEnabled: false,
                    }))
                  }
                />
                <PrivacyMode
                  title="No collection"
                  badge="Planned"
                  disabled
                  description="Requires every protected write and dependent communication path to reject plaintext safely."
                />
              </div>

              <ChannelImpactStrip mode={policy.mode} />
            </CardContent>
          </Card>

          <ContactInventoryPanel key={schoolSlug} schoolSlug={schoolSlug} />
          <MigrationReadinessPanel
            key={schoolSlug}
            schoolSlug={schoolSlug}
            canRecordReview={canRecordReview && recentlyAuthenticated}
          />
          {modulePreviewEnabled && vaultActive ? (
            <details className="rounded-2xl border border-dashed border-border/80 bg-muted/15 p-4">
              <summary className="cursor-pointer text-sm font-semibold text-foreground">
                Advanced: Module Contact Preview
              </summary>
              <div className="mt-4">
                <ModuleContactPreviewPanel
                  key={schoolSlug}
                  schoolSlug={schoolSlug}
                />
              </div>
            </details>
          ) : null}
        </div>
      ) : null}

      {/* VAULT & KEYS */}
      {activeTab === "vault" ? (
        <div className="space-y-5">
          {canRecordReview && vaultActive ? <ContactDeliveryInbox /> : null}
          {canRecordReview && vaultActive ? <ContactChangeInbox /> : null}
          <div className="grid min-w-0 items-start gap-4 xl:grid-cols-2">
            <div className="min-w-0">
              {canRecordReview ? (
                <VaultActivationPanel
                  key={schoolSlug}
                  schoolSlug={schoolSlug}
                  initialSnapshot={initialVault}
                  onSnapshotChange={setVaultSnapshot}
                />
              ) : (
                <Card className="border-border/70 shadow-sm">
                  <CardHeader>
                    <CardTitle>Private Data Vault</CardTitle>
                    <CardDescription>
                      Only the designated Principal can manage vault devices,
                      recovery codes, and key rotation.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Badge variant={vaultActive ? "success" : "warning"}>
                      {vaultSnapshot.vault?.status ?? "Not initialized"}
                    </Badge>
                  </CardContent>
                </Card>
              )}
            </div>
            {canRecordReview && vaultActive ? (
              <div className="grid min-w-0 content-start gap-4">
                <VaultKeyRotationPanel
                  key={schoolSlug}
                  schoolSlug={schoolSlug}
                  approvedDeviceIds={vaultSnapshot.currentUserDeviceIds}
                />
                {migrationPreviewEnabled ? (
                  <details className="rounded-2xl border border-dashed border-border/80 bg-muted/15 p-4">
                    <summary className="cursor-pointer text-sm font-semibold text-foreground">
                      Advanced: Contact Migration Preview
                    </summary>
                    <div className="mt-4">
                      <ContactMigrationPanel
                        key={schoolSlug}
                        schoolSlug={schoolSlug}
                      />
                    </div>
                  </details>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* RETENTION & AUDIT */}
      {activeTab === "audit" ? (
        <div className="space-y-5">
          {canRecordReview ? (
            <DataRetentionPanel schoolSlug={schoolSlug} />
          ) : null}
          <PrivacyRolloutPanel
            schoolSlug={schoolSlug}
            initialSnapshot={initialRollout}
          />
          <Card className="border-border/70 shadow-sm">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Privacy audit log</CardTitle>
                <CardDescription>
                  Showing {filteredAudit.length} of {audit.length} school-scoped
                  events. Protected values and raw keys are never recorded.
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={filteredAudit.length === 0}
                onClick={exportAuditCsv}
              >
                <Download className="size-3.5" /> Export CSV
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
                  <Input
                    value={auditQuery}
                    onChange={(event) => setAuditQuery(event.target.value)}
                    placeholder="Filter events by keyword or actor…"
                    className="h-9 pl-9"
                  />
                </div>
                <div className="flex flex-wrap gap-1 rounded-xl border border-border/80 bg-muted/40 p-0.5">
                  {(["ALL", "POLICY", "VAULT", "DEVICE"] as const).map(
                    (kind) => (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => setAuditFilter(kind)}
                        className={cn(
                          "rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors",
                          auditFilter === kind
                            ? "bg-card text-foreground shadow-xs"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {kind === "ALL"
                          ? "All"
                          : kind.charAt(0) + kind.slice(1).toLowerCase()}
                      </button>
                    ),
                  )}
                </div>
              </div>

              {filteredAudit.length === 0 ? (
                <div className="rounded-2xl border border-dashed p-8 text-center">
                  <History className="mx-auto size-7 text-muted-foreground" />
                  <p className="mt-3 text-sm font-semibold">
                    {audit.length === 0
                      ? "No privacy events yet"
                      : "No events match your filter"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Policy and vault activity will appear here.
                  </p>
                </div>
              ) : (
                <ol className="relative ml-2 border-l border-border pl-5">
                  {filteredAudit.map((event) => (
                    <li key={event.id} className="relative pb-5 last:pb-0">
                      <span className="absolute -left-[25px] top-1.5 size-2 rounded-full bg-primary ring-4 ring-background" />
                      <p className="text-sm font-semibold leading-5">
                        {event.summary}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {event.actorName} ·{" "}
                        {new Date(event.createdAt).toLocaleString("en-IN")}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Sticky policy save bar (only shown when dirty or saving) */}
      {dirty || saving ? (
        <div className="sticky bottom-4 z-20 mt-6 flex justify-end">
          <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-amber-500/30 bg-background/95 p-2.5 shadow-lg backdrop-blur">
            <span className="pl-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
              Unsaved policy changes
            </span>
            <Button
              variant="ghost"
              size="sm"
              disabled={saving}
              onClick={() => setPolicy(savedPolicy)}
            >
              <RotateCcw className="size-3.5" /> Discard
            </Button>
            <Button
              size="sm"
              disabled={saving || !recentlyAuthenticated}
              onClick={() => void save()}
            >
              {saving ? "Saving…" : "Save privacy settings"}
            </Button>
          </div>
        </div>
      ) : null}
    </PageContainer>
  );
}

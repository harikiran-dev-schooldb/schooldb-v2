"use client";

import { useState, type ComponentType } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, History, KeyRound, Laptop, LockKeyhole, MailCheck, ShieldCheck, Smartphone, Users } from "lucide-react";
import { toast } from "sonner";

import { PageContainer, PageHeader } from "@/components/common/layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { PrivacyPolicyRecord } from "./privacy-policy";
import { VaultActivationPanel, type VaultSnapshot } from "./VaultActivationPanel";
import { VaultKeyRotationPanel } from "./VaultKeyRotationPanel";
import { ModuleContactPreviewPanel } from "./ModuleContactPreviewPanel";
import { MigrationReadinessPanel } from "./MigrationReadinessPanel";
import { ContactInventoryPanel } from "./ContactInventoryPanel";
import { ContactMigrationPanel } from "./ContactMigrationPanel";
import { AccountSecurityPanel } from "@/features/auth/components/AccountSecurityPanel";
import { PrivacyAssurancePanel } from "./PrivacyAssurancePanel";
import { PrivacyRolloutPanel } from "./PrivacyRolloutPanel";
import type { PrivacyReadiness, PrivacyRolloutState } from "./privacy-rollout-core";
import { ContactDeliveryInbox } from "@/features/contact-access/ContactDeliveryInbox";
import { ContactChangeInbox } from "@/features/contact-access/ContactChangeInbox";
import { DataRetentionPanel } from "./DataRetentionPanel";

type Policy = PrivacyPolicyRecord & { googleSignInAvailable: boolean; passkeyAvailable: boolean; emailOtpAvailable: boolean; mobileOtpAvailable: boolean; whatsappAvailable: boolean };
type Readiness = { activeAccountCount: number; mobileOnlyAccountCount: number; readyToDisableMobileOtp: boolean; emailOtpConfigured: boolean; affectedAccounts: Array<{ membershipId: string; role: string; name: string; status: string }> };
type IconComponent = ComponentType<{ className?: string }>;

function SectionHeading({ icon: Icon, eyebrow, title, description }: { icon: IconComponent; eyebrow: string; title: string; description: string }) {
  return <div className="flex items-start gap-3">
    <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-primary/15 bg-primary/10 text-primary"><Icon className="size-5" /></span>
    <div><p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">{eyebrow}</p><h2 className="mt-0.5 text-xl font-bold tracking-tight">{title}</h2><p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">{description}</p></div>
  </div>;
}

function MetricCard({ icon: Icon, label, value, detail, tone = "default" }: { icon: IconComponent; label: string; value: string; detail: string; tone?: "default" | "success" | "warning" }) {
  return <div className={cn("rounded-2xl border bg-background/80 p-4 shadow-sm", tone === "success" && "border-emerald-500/20 bg-emerald-500/[0.04]", tone === "warning" && "border-amber-500/25 bg-amber-500/[0.05]")}>
    <div className="flex items-center justify-between gap-3"><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p><Icon className={cn("size-4 text-muted-foreground", tone === "success" && "text-emerald-600", tone === "warning" && "text-amber-600")} /></div>
    <p className="mt-3 text-2xl font-bold tracking-tight tabular-nums">{value}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{detail}</p>
  </div>;
}

function Setting({ label, description, checked, disabled, onChange }: { label: string; description: string; checked: boolean; disabled?: boolean; onChange: (value: boolean) => void }) {
  return <div className={cn("flex items-start justify-between gap-4 rounded-2xl border p-4 transition-colors", checked && "border-primary/25 bg-primary/[0.035]", disabled && "opacity-60")}>
    <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{label}</p><Badge variant={checked ? "success" : "outline"}>{checked ? "Enabled" : "Disabled"}</Badge></div><p className="mt-1.5 text-sm leading-5 text-muted-foreground">{description}</p></div>
    <Switch className="mt-0.5 shrink-0" checked={checked} disabled={disabled} onCheckedChange={onChange} aria-label={label} />
  </div>;
}

function PrivacyMode({ title, description, selected, disabled, badge, onSelect }: { title: string; description: string; selected?: boolean; disabled?: boolean; badge: string; onSelect?: () => void }) {
  return <label className={cn("relative block rounded-2xl border p-4 transition-colors", selected ? "border-primary/40 bg-primary/[0.05] ring-1 ring-primary/15" : "hover:border-primary/20", disabled && "cursor-not-allowed opacity-55 hover:border-border")}>
    <div className="flex items-start gap-3"><input className="mt-1 size-4 accent-primary" type="radio" name="privacy-mode" disabled={disabled} checked={Boolean(selected)} onChange={onSelect} /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold">{title}</span><Badge variant={selected ? "default" : "outline"}>{badge}</Badge></div><p className="mt-1.5 text-sm leading-5 text-muted-foreground">{description}</p></div></div>
  </label>;
}

export function PrivacySecurityCenter({ schoolSlug, initialPolicy, readiness, recentlyAuthenticated, audit, initialVault, initialRollout, migrationPreviewEnabled, modulePreviewEnabled, canRecordReview }: {
  schoolSlug: string; migrationPreviewEnabled: boolean; modulePreviewEnabled: boolean; canRecordReview: boolean; initialPolicy: Policy; readiness: Readiness; recentlyAuthenticated: boolean;
  audit: Array<{ id: string; actorName: string; summary: string; createdAt: string }>; initialVault: VaultSnapshot;
  initialRollout: { rollout: { state: PrivacyRolloutState; version: number; productionEnabled: boolean; lastReason: string | null; updatedAt: string }; readiness: PrivacyReadiness; events: Array<{ id: string; fromState: PrivacyRolloutState; toState: PrivacyRolloutState; reason: string; createdAt: string }>; productionReleaseEnabled: boolean };
}) {
  const [policy, setPolicy] = useState(initialPolicy);
  const [vaultSnapshot, setVaultSnapshot] = useState<VaultSnapshot>(initialVault);
  const [saving, setSaving] = useState(false);
  const approvedDevices = vaultSnapshot.devices.filter((device) => device.status === "APPROVED").length;
  const verifiedRecoveries = vaultSnapshot.recovery.filter((item) => item.verifiedAt).length;
  const vaultActive = vaultSnapshot.vault?.status === "ACTIVE";
  const emailReadyAccounts = Math.max(0, readiness.activeAccountCount - readiness.mobileOnlyAccountCount);
  const encryptedModeReady = initialPolicy.mode === "SCHOOL_ENCRYPTED" && vaultActive && verifiedRecoveries >= 2 && approvedDevices > 0 && policy.contactMigrationStatus === "VERIFIED";
  const dirty = ["googleSignInEnabled", "emailOtpEnabled", "mobileOtpEnabled", "parentSelfRegistrationEnabled", "mode"].some((key) => policy[key as keyof Policy] !== initialPolicy[key as keyof Policy]);
  const set = (key: keyof Policy, value: boolean) => setPolicy((current) => ({ ...current, [key]: value }));

  async function save() {
    setSaving(true);
    try {
      const response = await fetch("/api/v1/privacy-policy", { method: "PATCH", headers: { "Content-Type": "application/json", "x-school-slug": schoolSlug }, body: JSON.stringify({ mode: policy.mode, googleSignInEnabled: policy.googleSignInEnabled, passkeyEnabled: false, emailOtpEnabled: policy.emailOtpEnabled, mobileOtpEnabled: policy.mobileOtpEnabled, parentSelfRegistrationEnabled: policy.parentSelfRegistrationEnabled }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Could not update privacy settings.");
      setPolicy(payload.data); toast.success("Privacy settings updated.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not update privacy settings."); }
    finally { setSaving(false); }
  }

  return <PageContainer>
    <PageHeader title="Privacy & Security" description="Control school access, encryption readiness, recovery and privacy operations from one protected workspace." />
    <Card className="mb-4 border-border/70">
      <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-5 text-primary" /> Using your Contact Vault</CardTitle><CardDescription>Activation protects encrypted copies, not every existing school record.</CardDescription></CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p>1. Sign in as the designated Principal, initialize the vault and verify both offline recovery codes.</p>
        <p>2. Open Students, choose a student, and open Details → Contact Vault. Unlock using an approved browser, save encrypted contacts and lock when finished.</p>
        <p>3. Use Contact Inventory and Migration Readiness to review remaining plaintext dependencies. Keep existing login methods available until migration is verified.</p>
        <p className="text-muted-foreground">Never share recovery codes or clear the last authorized browser. Identity, medical and document records are not covered by this Contact Vault.</p>
        <div className="pt-2"><Button asChild variant="outline"><Link href={`/${schoolSlug}/privacy-security/vault-guide`}>Open Contact Vault guide</Link></Button></div>
      </CardContent>
    </Card>

    <PrivacyAssurancePanel vaultStatus={vaultSnapshot.vault?.status ?? null} verifiedRecoveryCopies={verifiedRecoveries} approvedBrowsers={approvedDevices} contactMigrationStatus={policy.contactMigrationStatus} privacyMode={policy.mode} />

    <section className="relative mb-6 overflow-hidden rounded-[28px] border border-primary/15 bg-gradient-to-br from-primary/[0.11] via-background to-emerald-500/[0.08] p-5 shadow-sm sm:p-7">
      <div aria-hidden className="absolute -right-12 -top-16 size-52 rounded-full bg-primary/10 blur-3xl" />
      <div className="relative grid gap-6 lg:grid-cols-[1.15fr_1fr] lg:items-end"><div><div className="flex flex-wrap items-center gap-2"><Badge variant={vaultActive ? "success" : "warning"}>{vaultActive ? <CheckCircle2 className="size-3" /> : <AlertTriangle className="size-3" />}{vaultActive ? "Vault active" : "Vault setup required"}</Badge><Badge variant={recentlyAuthenticated ? "info" : "warning"}>{recentlyAuthenticated ? "Sensitive session verified" : "Re-authentication required"}</Badge></div><h2 className="mt-4 max-w-2xl text-2xl font-bold tracking-tight sm:text-3xl">Your school&apos;s privacy posture, at a glance.</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">Keys stay under school control. High-risk changes require a recent sign-in, an authorized Principal browser and verified recovery arrangements.</p></div>
        <div className="grid grid-cols-2 gap-3"><MetricCard icon={ShieldCheck} label="Vault" value={vaultActive ? "Active" : "Not active"} detail={vaultActive ? `Key version ${vaultSnapshot.vault?.activeKeyVersion ?? "—"}` : "Initialize from an approved Principal browser"} tone={vaultActive ? "success" : "warning"} /><MetricCard icon={KeyRound} label="Recovery" value={`${verifiedRecoveries}/2`} detail="Verified offline recovery copies" tone={verifiedRecoveries >= 2 ? "success" : "warning"} /><MetricCard icon={Smartphone} label="Devices" value={String(approvedDevices)} detail="Authorized Principal browsers" tone={approvedDevices > 0 ? "success" : "warning"} /><MetricCard icon={MailCheck} label="Email fallback" value={`${emailReadyAccounts}/${readiness.activeAccountCount}`} detail="Active accounts with a proven path" tone={readiness.readyToDisableMobileOtp ? "success" : "warning"} /></div>
      </div>
    </section>

    {!recentlyAuthenticated ? <div role="alert" className="mb-6 flex gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/[0.07] p-4 text-sm text-amber-950 dark:text-amber-100"><AlertTriangle className="mt-0.5 size-5 shrink-0" /><div><p className="font-semibold">Recent authentication required</p><p className="mt-1 text-amber-900/80 dark:text-amber-100/75">Sign out and sign in again before saving sensitive policy changes. The elevated session lasts 15 minutes.</p></div></div> : null}

    <div className="space-y-8">
      <section className="space-y-4" aria-labelledby="access-controls-heading"><SectionHeading icon={ShieldCheck} eyebrow="Access" title="Authentication controls" description="Choose the sign-in and registration paths available to this school. Server policies enforce every setting." />
        <div className="grid items-start gap-4 xl:grid-cols-2"><Card className="border-border/70 shadow-sm"><CardHeader><CardTitle id="access-controls-heading">Sign-in methods</CardTitle><CardDescription>Keep at least one verified access path available for every active account.</CardDescription></CardHeader><CardContent className="space-y-3"><Setting label="Google Sign-In" description="Available when the platform Google provider is configured." checked={policy.googleSignInEnabled} onChange={(value) => set("googleSignInEnabled", value)} /><Setting label="Email OTP" description={readiness.emailOtpConfigured ? "Email delivery is configured; users verify ownership through a one-time code." : "Email delivery is not configured. Keep another sign-in method available."} checked={policy.emailOtpEnabled} onChange={(value) => set("emailOtpEnabled", value)} /><Setting label="Mobile OTP" description={readiness.readyToDisableMobileOtp ? "Every active staff account has a verified email fallback." : `${readiness.mobileOnlyAccountCount} active account(s) still lack a proven compatible email fallback.`} checked={policy.mobileOtpEnabled} onChange={(value) => set("mobileOtpEnabled", value)} /><Setting label="Parent self-registration" description="Parents must use a single-use school invitation and receive staff approval." checked={policy.parentSelfRegistrationEnabled} onChange={(value) => set("parentSelfRegistrationEnabled", value)} /></CardContent></Card>
          <Card className="border-border/70 shadow-sm"><CardHeader><CardTitle className="flex items-center gap-2"><Users className="size-5 text-primary" />Account readiness</CardTitle><CardDescription>Accounts that must retain a compatible sign-in path before mobile access changes.</CardDescription></CardHeader><CardContent className="space-y-4"><div className="grid grid-cols-2 gap-3"><MetricCard icon={Users} label="Active" value={String(readiness.activeAccountCount)} detail="Accounts in the readiness scope" /><MetricCard icon={AlertTriangle} label="Fallback gaps" value={String(readiness.mobileOnlyAccountCount)} detail="Accounts needing attention" tone={readiness.mobileOnlyAccountCount === 0 ? "success" : "warning"} /></div>
            {readiness.affectedAccounts.length > 0 ? <div><div className="mb-2 flex items-center justify-between"><p className="text-sm font-semibold">Accounts needing attention</p><Badge variant="warning">{readiness.affectedAccounts.length}</Badge></div><ul className="max-h-64 space-y-2 overflow-auto pr-1 text-sm">{readiness.affectedAccounts.map((account) => <li key={account.membershipId} className="flex items-center justify-between gap-3 rounded-xl border bg-muted/25 p-3"><div className="min-w-0"><p className="truncate font-medium">{account.name}</p><p className="mt-0.5 text-xs text-muted-foreground">{account.role.replaceAll("_", " ")}</p></div><Badge variant="outline">{account.status.replaceAll("_", " ").toLowerCase()}</Badge></li>)}</ul></div> : <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.05] p-4"><CheckCircle2 className="mt-0.5 size-5 text-emerald-600" /><div><p className="text-sm font-semibold">All active accounts have a compatible fallback</p><p className="mt-1 text-xs leading-5 text-muted-foreground">No account-level migration gaps were detected.</p></div></div>}
          </CardContent></Card></div>
      </section>

      <section className="space-y-4" aria-labelledby="account-security-heading"><SectionHeading icon={Laptop} eyebrow="Personal security" title="Trusted devices" description="Review active account sessions and revoke browser access you no longer recognize." /><div id="account-security-heading"><AccountSecurityPanel /></div></section>

      <section className="space-y-4" aria-labelledby="privacy-mode-heading"><SectionHeading icon={LockKeyhole} eyebrow="Protection" title="Data privacy and migration" description="Review the operating mode, locate plaintext dependencies, and verify encrypted-copy coverage before any cutover." />
        <Card className="border-border/70 shadow-sm"><CardHeader><CardTitle id="privacy-mode-heading">Privacy operating mode</CardTitle><CardDescription>Restricted modes stay locked until their technical and operational prerequisites are complete.</CardDescription></CardHeader><CardContent className="grid gap-3 lg:grid-cols-3"><PrivacyMode title="Standard" badge={policy.mode === "STANDARD" ? "Current" : "Available"} selected={policy.mode === "STANDARD"} description="Access controls with optional mobile OTP and WhatsApp workflows." onSelect={() => setPolicy((current) => ({ ...current, mode: "STANDARD" }))} /><PrivacyMode title="School-encrypted" badge={encryptedModeReady ? "Ready" : "Locked"} disabled={!encryptedModeReady} selected={policy.mode === "SCHOOL_ENCRYPTED"} description={encryptedModeReady ? "Vault and migration prerequisites are complete. Mobile OTP will be disabled." : "Requires verified recovery, encrypted migration coverage and compatible account fallbacks."} onSelect={() => setPolicy((current) => ({ ...current, mode: "SCHOOL_ENCRYPTED", mobileOtpEnabled: false }))} /><PrivacyMode title="No collection" badge="Planned" disabled description="Requires every protected write and dependent communication path to reject plaintext safely." /></CardContent></Card>
        <ContactInventoryPanel key={schoolSlug} schoolSlug={schoolSlug} /><MigrationReadinessPanel key={schoolSlug} schoolSlug={schoolSlug} canRecordReview={canRecordReview && recentlyAuthenticated} />{modulePreviewEnabled && vaultActive ? <ModuleContactPreviewPanel key={schoolSlug} schoolSlug={schoolSlug} /> : null}
      </section>

      <section className="space-y-4" aria-labelledby="vault-operations-heading"><SectionHeading icon={KeyRound} eyebrow="Key custody" title="Vault operations" description="Manage authorized browsers, offline recovery and key rotation. These operations never expose the raw school key to SchoolDB." />
        {canRecordReview && vaultActive ? <ContactDeliveryInbox /> : null}
        {canRecordReview && vaultActive ? <ContactChangeInbox /> : null}
        <div id="vault-operations-heading" className="grid min-w-0 items-start gap-4 xl:grid-cols-2"><div className="min-w-0">{canRecordReview ? <VaultActivationPanel key={schoolSlug} schoolSlug={schoolSlug} initialSnapshot={initialVault} onSnapshotChange={setVaultSnapshot} /> : <Card className="border-border/70 shadow-sm"><CardHeader><CardTitle>Private Data Vault</CardTitle><CardDescription>Only the designated Principal can manage vault devices, recovery and key rotation.</CardDescription></CardHeader><CardContent><Badge variant={vaultActive ? "success" : "warning"}>{vaultSnapshot.vault?.status ?? "Not initialized"}</Badge></CardContent></Card>}</div>{canRecordReview && vaultActive ? <div className="grid min-w-0 content-start gap-4"><VaultKeyRotationPanel key={schoolSlug} schoolSlug={schoolSlug} approvedDeviceIds={vaultSnapshot.currentUserDeviceIds} />{migrationPreviewEnabled ? <ContactMigrationPanel key={schoolSlug} schoolSlug={schoolSlug} /> : null}</div> : null}</div>
      </section>

      <section className="space-y-4" aria-labelledby="privacy-audit-heading"><SectionHeading icon={History} eyebrow="Evidence" title="Privacy audit" description="A school-scoped history of policy, vault, migration and recovery activity. Protected values and raw keys are never included." />
        {canRecordReview ? <DataRetentionPanel schoolSlug={schoolSlug} /> : null}
        <PrivacyRolloutPanel schoolSlug={schoolSlug} initialSnapshot={initialRollout} />
        <Card className="border-border/70 shadow-sm"><CardHeader className="flex flex-row items-center justify-between gap-3"><div><CardTitle id="privacy-audit-heading">Recent events</CardTitle><CardDescription>Showing the latest {audit.length} privacy and vault events.</CardDescription></div><Badge variant="outline">{audit.length} events</Badge></CardHeader><CardContent>{audit.length === 0 ? <div className="rounded-2xl border border-dashed p-8 text-center"><History className="mx-auto size-7 text-muted-foreground" /><p className="mt-3 text-sm font-semibold">No privacy events yet</p><p className="mt-1 text-xs text-muted-foreground">Policy and vault activity will appear here.</p></div> : <ol className="relative ml-2 border-l border-border pl-5">{audit.map((event) => <li key={event.id} className="relative pb-5 last:pb-0"><span className="absolute -left-[25px] top-1.5 size-2 rounded-full bg-primary ring-4 ring-background" /><p className="text-sm font-semibold leading-5">{event.summary}</p><p className="mt-1 text-xs text-muted-foreground">{event.actorName} · {new Date(event.createdAt).toLocaleString("en-IN")}</p></li>)}</ol>}</CardContent></Card>
      </section>
    </div>

    <div className="sticky bottom-4 z-20 mt-6 flex justify-end"><div className="flex items-center gap-3 rounded-2xl border bg-background/95 p-2 shadow-lg backdrop-blur">{dirty ? <span className="hidden pl-2 text-xs font-medium text-amber-700 sm:block">Unsaved policy changes</span> : null}<Button disabled={!dirty || saving || !recentlyAuthenticated} onClick={() => void save()}>{saving ? "Saving…" : "Save privacy settings"}</Button></div></div>
  </PageContainer>;
}

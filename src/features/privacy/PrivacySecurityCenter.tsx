"use client";

import { useState } from "react";
import { LockKeyhole, ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";

import { PageContainer, PageHeader } from "@/components/common/layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import type { PrivacyPolicyRecord } from "./privacy-policy";
import { VaultActivationPanel, type VaultSnapshot } from "./VaultActivationPanel";
import { VaultKeyRotationPanel } from "./VaultKeyRotationPanel";
import { ModuleContactPreviewPanel } from "./ModuleContactPreviewPanel";
import { MigrationReadinessPanel } from "./MigrationReadinessPanel";
import { ContactInventoryPanel } from "./ContactInventoryPanel";
import { ContactMigrationPanel } from "./ContactMigrationPanel";

type Policy = PrivacyPolicyRecord & {
  googleSignInAvailable: boolean;
  emailOtpAvailable: boolean;
  mobileOtpAvailable: boolean;
  whatsappAvailable: boolean;
};

type Readiness = {
  activeAccountCount: number;
  mobileOnlyAccountCount: number;
  readyToDisableMobileOtp: boolean;
  emailOtpConfigured: boolean;
  affectedAccounts: Array<{ membershipId: string; role: string; name: string; status: string }>;
};

function Setting({ label, description, checked, disabled, onChange }: {
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return <div className="flex items-start justify-between gap-3 rounded-xl border p-3">
    <div><p className="font-semibold">{label}</p><p className="mt-1 text-sm leading-5 text-muted-foreground">{description}</p></div>
    <Switch checked={checked} disabled={disabled} onCheckedChange={onChange} aria-label={label}/>
  </div>;
}

export function PrivacySecurityCenter({ schoolSlug, initialPolicy, readiness, recentlyAuthenticated, audit, initialVault, migrationPreviewEnabled, modulePreviewEnabled, canRecordReview }: {
  schoolSlug: string;
  migrationPreviewEnabled: boolean;
  modulePreviewEnabled: boolean;
  canRecordReview: boolean;
  initialPolicy: Policy;
  readiness: Readiness;
  recentlyAuthenticated: boolean;
  audit: Array<{ id: string; actorName: string; summary: string; createdAt: string }>;
  initialVault: {
    vault: null | { status: string; algorithm: string; activeKeyVersion: number; recoveryVerifiedAt: Date | null };
    devices: Array<{ id: string; name: string; platform: string; status: string; publicKeyJwk: JsonWebKey | null; publicKeyFingerprint: string }>;
    recovery: Array<{ id: string; label: string; verifiedAt: Date | null }>;
    currentUserDeviceIds: string[];
    currentUserPendingDeviceIds: string[];
  };
}) {
  const [policy, setPolicy] = useState(initialPolicy);
  const [vaultSnapshot, setVaultSnapshot] = useState<VaultSnapshot>(initialVault);
  const [saving, setSaving] = useState(false);
  const encryptedModeReady = initialPolicy.mode === "SCHOOL_ENCRYPTED" && initialVault.vault?.status === "ACTIVE"
    && initialVault.recovery.filter((item) => item.verifiedAt).length >= 2
    && initialVault.devices.some((device) => device.status === "APPROVED")
    && policy.contactMigrationStatus === "VERIFIED";
  const dirty = ["googleSignInEnabled", "emailOtpEnabled", "mobileOtpEnabled", "parentSelfRegistrationEnabled", "mode"]
    .some((key) => policy[key as keyof Policy] !== initialPolicy[key as keyof Policy]);
  const set = (key: keyof Policy, value: boolean) => setPolicy((current) => ({ ...current, [key]: value }));

  async function save() {
    setSaving(true);
    try {
      const response = await fetch("/api/v1/privacy-policy", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-school-slug": schoolSlug },
        body: JSON.stringify({
          mode: policy.mode,
          googleSignInEnabled: policy.googleSignInEnabled,
          emailOtpEnabled: policy.emailOtpEnabled,
          mobileOtpEnabled: policy.mobileOtpEnabled,
          parentSelfRegistrationEnabled: policy.parentSelfRegistrationEnabled,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Could not update privacy settings.");
      setPolicy(payload.data);
      toast.success("Privacy settings updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update privacy settings.");
    } finally { setSaving(false); }
  }

  return <PageContainer>
    <PageHeader title="Privacy & Security" description="SchoolDB Private Data Vault — Your School. Your Data. Your Key."/>
    {!recentlyAuthenticated && <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      Sign out and sign in again before saving sensitive policy changes. Recent authentication is valid for 15 minutes.
    </div>}
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-5"/>Authentication settings</CardTitle><CardDescription>Methods are enforced by the server, not only hidden from login screens.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <Setting label="Google Sign-In" description="Available when the platform Google provider is configured." checked={policy.googleSignInEnabled} onChange={(value)=>set("googleSignInEnabled",value)}/>
          <Setting label="Email OTP" description={readiness.emailOtpConfigured ? "Email provider configured. Users verify ownership through login OTP." : "Email delivery is not configured; keep an existing sign-in method available."} checked={policy.emailOtpEnabled} onChange={(value)=>set("emailOtpEnabled",value)}/>
          <Setting label="Mobile OTP" description={readiness.readyToDisableMobileOtp ? "All active accounts have a verified staff email path." : `${readiness.mobileOnlyAccountCount} active account(s) lack a proven compatible email fallback.`} checked={policy.mobileOtpEnabled} onChange={(value)=>set("mobileOtpEnabled",value)}/>
          <Setting label="Parent self-registration" description="Parents must use a single-use school invitation and receive staff approval." checked={policy.parentSelfRegistrationEnabled} onChange={(value)=>set("parentSelfRegistrationEnabled",value)}/>
        </CardContent>
      </Card>
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><LockKeyhole className="size-5"/>Data privacy mode</CardTitle><CardDescription>Existing schools remain in Standard mode until they explicitly complete migration prerequisites.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <label className="block rounded-2xl border p-4"><input type="radio" checked={policy.mode==="STANDARD"} onChange={()=>setPolicy(current=>({...current,mode:"STANDARD"}))}/> <span className="ml-2 font-semibold">Standard</span><p className="ml-6 mt-1 text-sm text-muted-foreground">Access controls plus optional mobile OTP and WhatsApp.</p></label>
          <label className={`block rounded-2xl border p-4 ${encryptedModeReady ? "" : "opacity-60"}`}><input type="radio" disabled={!encryptedModeReady} checked={policy.mode==="SCHOOL_ENCRYPTED"} onChange={()=>setPolicy(current=>({...current,mode:"SCHOOL_ENCRYPTED",mobileOtpEnabled:false}))}/> <span className="ml-2 font-semibold">School-encrypted</span><p className="ml-6 mt-1 text-sm text-muted-foreground">{encryptedModeReady ? "Contact Vault prerequisites are complete. Mobile OTP will be disabled." : "Locked until vault recovery, verified contact migration, and compatible login and communication flows are complete."}</p></label>
          <label className="block rounded-2xl border p-4 opacity-60"><input type="radio" disabled/> <span className="ml-2 font-semibold">No collection</span><p className="ml-6 mt-1 text-sm text-muted-foreground">Locked until protected contact writes and dependent communications can be safely rejected.</p></label>
        </CardContent>
      </Card>
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><Users className="size-5"/>Account migration readiness</CardTitle></CardHeader><CardContent>
        <div className="grid grid-cols-2 gap-3"><div className="rounded-2xl bg-muted p-4"><p className="text-2xl font-bold">{readiness.activeAccountCount}</p><p className="text-sm text-muted-foreground">Active accounts</p></div><div className="rounded-2xl bg-muted p-4"><p className="text-2xl font-bold">{readiness.mobileOnlyAccountCount}</p><p className="text-sm text-muted-foreground">Email fallback unproven</p></div></div>
        {readiness.affectedAccounts.length>0&&<ul className="mt-4 max-h-48 space-y-2 overflow-auto text-sm">{readiness.affectedAccounts.map(account=><li key={account.membershipId} className="rounded-xl border p-3">{account.name} · {account.role.replaceAll("_"," ")} · {account.status.replaceAll("_"," ").toLowerCase()}</li>)}</ul>}
      </CardContent></Card>
      <ContactInventoryPanel key={schoolSlug} schoolSlug={schoolSlug}/>
      <MigrationReadinessPanel key={schoolSlug} schoolSlug={schoolSlug} canRecordReview={canRecordReview && recentlyAuthenticated}/>
      {modulePreviewEnabled && initialVault.vault?.status === "ACTIVE" && <ModuleContactPreviewPanel key={schoolSlug} schoolSlug={schoolSlug}/>}
      <section aria-label="Vault management" className="grid min-w-0 items-start gap-4 xl:col-span-2 xl:grid-cols-2">
        <div className="min-w-0">
          {canRecordReview ? <VaultActivationPanel key={schoolSlug} schoolSlug={schoolSlug} initialSnapshot={initialVault} onSnapshotChange={setVaultSnapshot}/> : <Card><CardHeader><CardTitle>Private Data Vault</CardTitle><CardDescription>Only the designated Principal can manage vault devices, recovery and key rotation.</CardDescription></CardHeader><CardContent><p className="text-sm">Status: {initialVault.vault?.status ?? "Not initialized"}</p></CardContent></Card>}
        </div>
        {canRecordReview && vaultSnapshot.vault?.status === "ACTIVE" && <div className="grid min-w-0 content-start gap-4">
          <VaultKeyRotationPanel key={schoolSlug} schoolSlug={schoolSlug} approvedDeviceIds={vaultSnapshot.currentUserDeviceIds}/>
          {migrationPreviewEnabled && <ContactMigrationPanel key={schoolSlug} schoolSlug={schoolSlug}/>}
        </div>}
      </section>
    </div>
    <Card className="mt-5"><CardHeader><CardTitle>Privacy audit</CardTitle><CardDescription>Policy events never contain raw keys or protected values.</CardDescription></CardHeader><CardContent className="space-y-2">{audit.length===0?<p className="text-sm text-muted-foreground">No privacy policy changes recorded yet.</p>:audit.map(event=><div key={event.id} className="rounded-xl border p-3 text-sm"><p className="font-semibold">{event.summary}</p><p className="text-muted-foreground">{event.actorName} · {new Date(event.createdAt).toLocaleString("en-IN")}</p></div>)}</CardContent></Card>
    <div className="sticky bottom-4 mt-5 flex justify-end"><Button disabled={!dirty||saving||!recentlyAuthenticated} onClick={()=>void save()}>{saving?"Saving…":"Save privacy settings"}</Button></div>
  </PageContainer>;
}

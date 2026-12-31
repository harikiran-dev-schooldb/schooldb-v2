"use client";

import { useState } from "react";
import {
  CheckCircle2,
  FilePenLine,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ContactAccessWorkspace } from "@/features/contact-access/ContactAccessWorkspace";
import { ContactChangeInbox } from "@/features/contact-access/ContactChangeInbox";
import { ContactDeliveryInbox } from "@/features/contact-access/ContactDeliveryInbox";
import { cn } from "@/lib/utils";

type HubSection = "requests" | "permissions" | "encrypted";

export function StaffAccessHub({
  canRecordReview,
  vaultActive,
  contactAccessEnabled,
  pendingCounts,
  onOpenVaultSetup,
}: {
  canRecordReview: boolean;
  vaultActive: boolean;
  contactAccessEnabled: boolean;
  pendingCounts?: { access: number; reveals: number; changes: number };
  onOpenVaultSetup: () => void;
}) {
  const accessPending = pendingCounts?.access ?? 0;
  const encryptedPending =
    (pendingCounts?.reveals ?? 0) + (pendingCounts?.changes ?? 0);
  const [section, setSection] = useState<HubSection>(
    contactAccessEnabled || accessPending > 0 ? "requests" : "encrypted",
  );

  return (
    <div className="space-y-5">
      {/* Plain-English 3-step explanation */}
      <section className="rounded-2xl border border-primary/15 bg-gradient-to-br from-primary/[0.06] via-card to-emerald-500/[0.04] p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="gap-1">
                <Users className="size-3" />
                Teacher &amp; Staff Access
              </Badge>
              <Badge variant={contactAccessEnabled ? "success" : "secondary"}>
                {contactAccessEnabled
                  ? "Enabled for school"
                  : "Not enabled"}
              </Badge>
            </div>
            <h2 className="mt-2 text-lg font-bold tracking-tight">
              Share student contacts safely — without sharing your Vault key
            </h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
              This workflow lets eligible teachers and staff request scoped,
              audited contact reveals. You control approval, expiry and
              revocation. Visibility of ordinary contact fields also depends on
              your school&apos;s privacy policy and enforcement state.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="flex items-start gap-3 rounded-xl border bg-background/80 p-3.5">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-bold text-primary">
              1
            </span>
            <div>
              <p className="text-sm font-semibold">Staff sends a request</p>
              <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                Teachers request assigned classes; staff choose specific
                classes and give a reason.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl border bg-background/80 p-3.5">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-bold text-primary">
              2
            </span>
            <div>
              <p className="text-sm font-semibold">You approve &amp; set expiry</p>
              <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                Allow access for 1 hour, 1 day, 7 days, a custom date, or until
                you turn it off.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl border bg-background/80 p-3.5">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              3
            </span>
            <div>
              <p className="text-sm font-semibold">Audited &amp; revocable</p>
              <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                Controlled reveals expire in 30 seconds. Revoke future access
                anytime; this cannot erase information already copied.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Clean sub-section switcher */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSection("requests")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors",
            section === "requests"
              ? "border-primary bg-primary text-primary-foreground shadow-xs"
              : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          <UserCheck className="size-3.5" />
          Access Requests
          {accessPending > 0 ? (
            <span
              className={cn(
                "ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                section === "requests"
                  ? "bg-white/20 text-white"
                  : "bg-amber-500/15 text-amber-700 dark:text-amber-300",
              )}
            >
              {accessPending}
            </span>
          ) : null}
        </button>
        <button
          type="button"
          onClick={() => setSection("permissions")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors",
            section === "permissions"
              ? "border-primary bg-primary text-primary-foreground shadow-xs"
              : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          <ShieldCheck className="size-3.5" />
          Staff Permissions
        </button>
        <button
          type="button"
          onClick={() => setSection("encrypted")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors",
            section === "encrypted"
              ? "border-primary bg-primary text-primary-foreground shadow-xs"
              : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          <KeyRound className="size-3.5" />
          Encrypted Reveal &amp; Edits
          {encryptedPending > 0 ? (
            <span
              className={cn(
                "ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                section === "encrypted"
                  ? "bg-white/20 text-white"
                  : "bg-amber-500/15 text-amber-700 dark:text-amber-300",
              )}
            >
              {encryptedPending}
            </span>
          ) : null}
        </button>
      </div>

      {/* Section 1 & 2: ContactAccessWorkspace (Scoped requests & per-staff switches) */}
      {section === "requests" || section === "permissions" ? (
        contactAccessEnabled ? (
          <ContactAccessWorkspace
            embedded
            initialTab={section === "permissions" ? "grants" : "inbox"}
          />
        ) : (
          <Card className="border-border/70 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="size-5 text-primary" />
                {section === "permissions"
                  ? "Per-staff contact permissions"
                  : "Scoped teacher & staff access requests"}
              </CardTitle>
              <CardDescription>
                Scoped contact access requests let teachers and staff ask for
                temporary access to specific classes without seeing the entire
                school directory.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-xl border border-dashed bg-muted/20 p-5 text-sm">
                <p className="font-semibold">
                  Not enabled for this school workspace yet
                </p>
                <p className="mt-1.5 text-muted-foreground">
                  The scoped request workflow is currently enabled on a
                  school-by-school basis. Once enabled for your school, you will
                  be able to approve/reject requests, set class scopes and
                  expiry times, and turn access on or off for each teacher or
                  staff member right here.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1 rounded-full border bg-background px-2.5 py-1">
                    <CheckCircle2 className="size-3 text-emerald-600" />
                    Assigned-class scope for teachers
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border bg-background px-2.5 py-1">
                    <CheckCircle2 className="size-3 text-emerald-600" />
                    Instant revoke per staff member
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border bg-background px-2.5 py-1">
                    <CheckCircle2 className="size-3 text-emerald-600" />
                    Full audit trail
                  </span>
                </div>
              </div>
              {vaultActive ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSection("encrypted")}
                >
                  Open Encrypted Reveal &amp; Edits Inbox
                </Button>
              ) : null}
            </CardContent>
          </Card>
        )
      ) : null}

      {/* Section 3: Encrypted Delivery & Modification Request Inboxes */}
      {section === "encrypted" ? (
        canRecordReview && vaultActive ? (
          <div className="grid gap-4 xl:grid-cols-2">
            <div className="min-w-0 space-y-2">
              <ContactDeliveryInbox />
              <p className="px-1 text-xs text-muted-foreground">
                Decrypts only the single requested field in your approved
                browser and re-encrypts it for the requesting staff member.
              </p>
            </div>
            <div className="min-w-0 space-y-2">
              <ContactChangeInbox />
              <p className="px-1 text-xs text-muted-foreground">
                Review proposed edits side-by-side (current vs proposed). A
                reason is always required and saved in the audit log.
              </p>
            </div>
          </div>
        ) : (
          <Card className="border-border/70 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <LockKeyhole className="size-5 text-primary" />
                Encrypted reveal &amp; edit inbox
              </CardTitle>
              <CardDescription>
                {vaultActive
                  ? "Only the designated Principal can unlock encrypted staff requests."
                  : "Initialize your school Contact Vault first to receive encrypted reveal and edit requests."}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 rounded-xl border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                <FilePenLine className="size-4 text-primary" />
                Always click <strong>Lock</strong> when finished reviewing.
              </div>
              {canRecordReview && !vaultActive ? (
                <Button size="sm" onClick={onOpenVaultSetup}>
                  <KeyRound className="size-3.5" />
                  Set up Contact Vault
                </Button>
              ) : null}
            </CardContent>
          </Card>
        )
      ) : null}
    </div>
  );
}

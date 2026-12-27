"use client";

import { useState } from "react";
import { Check, Copy, Mail, MailCheck, MailWarning } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const STATUS_META = {
  VERIFIED: {
    label: "Verified",
    variant: "success" as const,
    icon: MailCheck,
    description:
      "Email OTP sign-in is active for this address. You can use it whenever signing in to this school.",
  },
  PENDING: {
    label: "Pending first sign-in",
    variant: "warning" as const,
    icon: MailWarning,
    description:
      "Ready for email OTP login. Your first successful email sign-in will confirm this address.",
  },
  EXISTING: {
    label: "Active login",
    variant: "info" as const,
    icon: MailCheck,
    description:
      "Your existing email sign-in remains active for this school workspace.",
  },
  NOT_REGISTERED: {
    label: "Not registered",
    variant: "secondary" as const,
    icon: Mail,
    description:
      "Ask your school administrator to register a login email so you can sign in with email OTP.",
  },
};

export function StaffEmailVerification({
  email,
  status,
}: {
  schoolSlug: string;
  email: string;
  status: string;
}) {
  const [copied, setCopied] = useState(false);
  const meta =
    STATUS_META[status as keyof typeof STATUS_META] ??
    STATUS_META.NOT_REGISTERED;
  const Icon = meta.icon;

  async function copyEmail() {
    if (!email) return;
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      toast.success("Login email copied.");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Unable to copy email address.");
    }
  }

  return (
    <Card className="border-border/70">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2">
              <Icon className="size-5 shrink-0 text-primary" />
              Registered login email
            </CardTitle>
            <CardDescription className="mt-1">
              The email address linked to your staff OTP sign-in for this school.
            </CardDescription>
          </div>
          <Badge variant={meta.variant}>{meta.label}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-muted/25 px-4 py-3">
          <p className="min-w-0 break-all text-sm font-semibold text-foreground">
            {email || "Not registered"}
          </p>
          {email ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void copyEmail()}
              aria-label="Copy registered login email"
            >
              {copied ? (
                <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="size-3.5" />
              )}
              {copied ? "Copied" : "Copy"}
            </Button>
          ) : null}
        </div>
        <p className="text-sm leading-5 text-muted-foreground">
          {meta.description}
        </p>
      </CardContent>
    </Card>
  );
}

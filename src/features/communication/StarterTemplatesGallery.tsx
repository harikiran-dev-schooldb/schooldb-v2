"use client";

import { useState } from "react";
import {
  CalendarCheck2,
  Check,
  Gift,
  Loader2,
  Mail,
  MessageCircle,
  ReceiptIndianRupee,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export type StarterTemplatePreset = {
  code: string;
  name: string;
  category: string;
  defaultChannel: "WHATSAPP" | "EMAIL";
  subject: string;
  bodyText: string;
  summary: string;
  icon: typeof Mail;
};

export const STARTER_TEMPLATES: StarterTemplatePreset[] = [
  {
    code: "attendance_absent_alert",
    name: "Daily Absent Alert",
    category: "ATTENDANCE",
    defaultChannel: "WHATSAPP",
    summary: "Notify parents the moment a student is marked absent.",
    subject: "Attendance update for {{studentName}} ({{attendanceDate}})",
    bodyText:
      "Dear {{parentName}},\n\n{{studentName}} (Class {{className}} - {{sectionName}}) was marked absent on {{attendanceDate}} at {{schoolName}}.\n\nIf this was planned, please submit a leave note in SchoolDB.",
    icon: CalendarCheck2,
  },
  {
    code: "fee_due_reminder",
    name: "Fee Due Reminder",
    category: "FEES",
    defaultChannel: "WHATSAPP",
    summary: "Polite reminder before an upcoming fee installment deadline.",
    subject: "Fee reminder: {{feeAmount}} due on {{dueDate}}",
    bodyText:
      "Dear {{parentName}},\n\nThis is a friendly reminder that {{feeAmount}} is due on {{dueDate}} for {{studentName}} (Class {{className}} - {{sectionName}}) for academic year {{academicYear}} at {{schoolName}}.\n\nPlease sign in to SchoolDB to pay securely.",
    icon: Wallet,
  },
  {
    code: "fee_receipt_sent",
    name: "Fee Receipt Confirmation",
    category: "FEES",
    defaultChannel: "WHATSAPP",
    summary: "Instant receipt confirmation right after payment collection.",
    subject: "Payment received — Receipt {{receiptNumber}}",
    bodyText:
      "Dear {{parentName}},\n\nThank you! We received {{feeAmount}} for {{studentName}} (Class {{className}} - {{sectionName}}). Receipt No: {{receiptNumber}}.\n\nDownload your official receipt anytime inside SchoolDB.",
    icon: ReceiptIndianRupee,
  },
  {
    code: "student_birthday_wish",
    name: "Student Birthday Wish",
    category: "ENGAGEMENT",
    defaultChannel: "WHATSAPP",
    summary: "Warm birthday greeting sent to parents on the student's day.",
    subject: "Happy Birthday {{studentName}}! 🎉",
    bodyText:
      "Warm birthday wishes to {{studentName}} (Class {{className}} - {{sectionName}}) from everyone at {{schoolName}}!\n\nWishing a joyful year ahead filled with learning and happiness.",
    icon: Gift,
  },
  {
    code: "ptm_invitation",
    name: "PTM Invitation",
    category: "GENERAL",
    defaultChannel: "EMAIL",
    summary: "Invite parents for an upcoming Parent-Teacher Meeting.",
    subject: "Parent-Teacher Meeting invitation — {{schoolName}}",
    bodyText:
      "Dear {{parentName}},\n\nYou are cordially invited to the Parent-Teacher Meeting for {{studentName}} (Class {{className}} - {{sectionName}}) at {{schoolName}} for {{academicYear}}.\n\nPlease check your assigned slot in SchoolDB.",
    icon: Users,
  },
  {
    code: "academic_year_welcome",
    name: "Academic Year Welcome",
    category: "GENERAL",
    defaultChannel: "EMAIL",
    summary: "Welcome families at the start of a new academic year.",
    subject: "Welcome to {{academicYear}} at {{schoolName}}",
    bodyText:
      "Dear {{parentName}},\n\nWelcome to academic year {{academicYear}} at {{schoolName}}! We are excited to support {{studentName}} in Class {{className}} - {{sectionName}}.\n\nUse SchoolDB to stay updated on attendance, homework, fees, and notices.",
    icon: Sparkles,
  },
];

export function StarterTemplatesGallery({
  language,
  onLoadPreset,
  onInstalled,
}: {
  language: "en" | "te" | "hi";
  onLoadPreset: (preset: StarterTemplatePreset) => void;
  onInstalled: () => Promise<void>;
}) {
  const [installingKey, setInstallingKey] = useState<string | null>(null);
  const [installedKeys, setInstalledKeys] = useState<Set<string>>(() => new Set());

  async function installPreset(preset: StarterTemplatePreset, channel: "WHATSAPP" | "EMAIL") {
    const key = `${preset.code}:${channel}`;
    setInstallingKey(key);
    try {
      const response = await fetch("/api/v1/communications/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: preset.code,
          name: preset.name,
          category: preset.category,
          channel,
          language,
          subject: preset.subject,
          bodyText: preset.bodyText,
          changeSummary: `Installed from starter gallery (${channel})`,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
      };
      if (!response.ok || !payload.success) {
        throw new Error(payload.message || "Unable to install starter template.");
      }
      setInstalledKeys((prev) => new Set(prev).add(key));
      toast.success(`${preset.name} saved for ${channel === "WHATSAPP" ? "WhatsApp" : "Email"}.`);
      await onInstalled();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to install starter template.");
    } finally {
      setInstallingKey(null);
    }
  }

  return (
    <Card className="premium-card rounded-2xl border-border/75">
      <CardHeader className="border-b border-border/70 px-5 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base font-bold">
              <Sparkles className="size-4 text-primary" /> Ready-to-Use Starter Templates
            </CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Install battle-tested school templates for WhatsApp or Email in one click, or load into the builder to customize.
            </p>
          </div>
          <Badge variant="outline" className="text-[10px] font-semibold uppercase tracking-wider">
            6 presets · {language.toUpperCase()}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
        {STARTER_TEMPLATES.map((preset) => {
          const Icon = preset.icon;
          const waKey = `${preset.code}:WHATSAPP`;
          const emKey = `${preset.code}:EMAIL`;
          const waDone = installedKeys.has(waKey);
          const emDone = installedKeys.has(emKey);

          return (
            <div
              key={preset.code}
              className="flex flex-col justify-between gap-3 rounded-xl border border-border/80 bg-card/70 p-3.5 transition-colors hover:border-primary/35"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="size-4" />
                  </div>
                  <Badge variant="secondary" className="text-[10px]">
                    {preset.category}
                  </Badge>
                </div>
                <p className="mt-2.5 text-sm font-bold text-foreground">{preset.name}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  {preset.summary}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 rounded-lg px-2 text-[11px]"
                  onClick={() => onLoadPreset(preset)}
                >
                  Load
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={waDone ? "secondary" : "outline"}
                  className="h-7 rounded-lg px-2 text-[11px]"
                  disabled={installingKey !== null}
                  onClick={() => void installPreset(preset, "WHATSAPP")}
                >
                  {installingKey === waKey ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : waDone ? (
                    <Check className="size-3 text-emerald-600" />
                  ) : (
                    <MessageCircle className="size-3" />
                  )}
                  {waDone ? "WA Saved" : "Install WA"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={emDone ? "secondary" : "outline"}
                  className="h-7 rounded-lg px-2 text-[11px]"
                  disabled={installingKey !== null}
                  onClick={() => void installPreset(preset, "EMAIL")}
                >
                  {installingKey === emKey ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : emDone ? (
                    <Check className="size-3 text-emerald-600" />
                  ) : (
                    <Mail className="size-3" />
                  )}
                  {emDone ? "Email Saved" : "Install Email"}
                </Button>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

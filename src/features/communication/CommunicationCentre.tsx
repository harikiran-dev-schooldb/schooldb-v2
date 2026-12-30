"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Clock3,
  FileText,
  Inbox,
  Loader2,
  Lock,
  Mail,
  Megaphone,
  Monitor,
  Send,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Workflow,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  COMMUNICATION_CENTRE_TABS,
  COMMUNICATION_LANGUAGES,
  TEMPLATE_VARIABLES,
} from "./constants";
import { StarterTemplatesGallery } from "./StarterTemplatesGallery";

type OverviewPayload = {
  permissions: string[];
  privacyMode: "STANDARD" | "SCHOOL_ENCRYPTED" | "NO_COLLECTION";
  featureFlags: {
    engineEnabled: boolean;
    defaultEmailProvider: string;
    googleWorkspaceEnabled: boolean;
    resendConfigured: boolean;
    awsSesConfigured: boolean;
    googleSmtpRelayConfigured: boolean;
    whatsappConfigured: boolean;
    fcmConfigured: boolean;
    smsEnabled: boolean;
    emailWebhookConfigured: boolean;
    sendingSubdomain: string;
  };
  senderIdentities: Array<{
    email: string;
    displayName: string;
    identityKind: string;
    purpose: string;
    supportsOAuth: boolean;
  }>;
  dnsRecords: Array<{
    type: string;
    host: string;
    value: string;
    note: string;
  }>;
  automationCatalog: Array<{
    domain: string;
    events: string[];
  }>;
  templatesCount: number;
  automationRulesCount: number;
  analytics: {
    periodMonth: string;
    totals: {
      messages: number;
      accepted: number;
      confirmedDelivered: number;
      failed: number;
      pending: number;
      suppressed: number;
      deadLetter: number;
      manualCheckRequired: number;
      suppressionsActive: number;
      deliverySuccessRate: number | null;
      confirmedDeliveryRate: number | null;
      costMicros: number;
    };
    channels: Array<{
      channel: string;
      accepted: number;
      confirmedDelivered: number;
      failed: number;
      pending: number;
      suppressed: number;
    }>;
    quota: {
      monthlyEmailLimit: number;
      monthlyWhatsappLimit: number;
      monthlySmsLimit: number;
      warningThresholdPct: number;
    };
    automation: {
      runsLast30Days: number;
      delivered: number;
      failed: number;
      skipped: number;
    };
    support: {
      openEmailThreads: number;
      resolvedEmailTicketsLast30Days: number;
    };
    disclaimer: string;
  };
  recentMessages: Array<{
    id: string;
    subject: string | null;
    category: string;
    status: string;
    channels: string[];
    audienceSummary: string | null;
    recipientCount: number;
    acceptedCount: number;
    deliveredCount: number;
    failedCount: number;
    suppressedCount: number;
    scheduledAt: string | null;
    isTest: boolean;
    createdAt: string;
  }>;
  recentThreads: Array<{
    id: string;
    subject: string;
    senderEmailMask: string;
    supportTicketId: string | null;
    status: string;
    spamScore: number;
    needsReview: boolean;
    messageCount: number;
    lastInboundAt: string;
  }>;
};

type PrincipalDigest = {
  schoolName: string;
  academicYear: string | null;
  asOfDate: string;
  metrics: {
    totalStudents: number;
    attendancePercentage: number | null;
    presentStudents: number;
    absentStudents: number;
    staffTotal: number;
    staffExceptions: number;
    todayFeeCollection: number;
    outstandingFees: number;
    pendingAdmissions: number;
    pendingApprovals: number;
    upcomingExamsNext7Days: number;
    upcomingEventsNext7Days: number;
    openSupportTickets: number;
  };
  privacyNote: string;
};

const TAB_ICONS = {
  overview: Activity,
  compose: Send,
  inbox: Inbox,
  announcements: Megaphone,
  scheduled: CalendarClock,
  automations: Workflow,
  templates: FileText,
  history: Clock3,
  analytics: BarChart3,
  preferences: SlidersHorizontal,
  settings: Settings2,
} as const;

type TabKey = (typeof COMMUNICATION_CENTRE_TABS)[number]["key"];

export function CommunicationCentre({ schoolSlug }: { schoolSlug: string }) {
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [digest, setDigest] = useState<PrincipalDigest | null>(null);
  const [loadingDigest, setLoadingDigest] = useState(false);

  // Compose state
  const [subject, setSubject] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [category, setCategory] = useState("GENERAL");
  const [audienceType, setAudienceType] = useState("TEST_SELF");
  const [selectedChannels, setSelectedChannels] = useState<string[]>(["IN_APP"]);
  const [senderEmail, setSenderEmail] = useState("no-reply@schooldb.co.in");
  const [scheduledFor, setScheduledFor] = useState("");
  const [containsSensitive, setContainsSensitive] = useState(false);
  const [hasAuthenticatedLinkOnly, setHasAuthenticatedLinkOnly] = useState(true);
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [sending, setSending] = useState(false);

  // Template builder state
  const [tplCode, setTplCode] = useState("fee_reminder_notice");
  const [tplName, setTplName] = useState("Fee Reminder Notice");
  const [tplLang, setTplLang] = useState<"en" | "te" | "hi">("en");
  const [tplSubject, setTplSubject] = useState(
    "Upcoming fee reminder for {{studentName}}",
  );
  const [tplBody, setTplBody] = useState(
    "Dear {{parentName}},\n\nThis is a friendly reminder regarding {{feeAmount}} due on {{dueDate}} for {{schoolName}} ({{academicYear}}).\n\nPlease sign in to SchoolDB to view your invoice securely.",
  );
  const [tplPreviewDevice, setTplPreviewDevice] = useState<"desktop" | "mobile">(
    "desktop",
  );
  const [savingTpl, setSavingTpl] = useState(false);

  // History filter
  const [historyQuery, setHistoryQuery] = useState("");

  const loadOverview = useCallback(async () => {
    setError(null);
    try {
      const response = await fetch("/api/v1/communications/overview", {
        cache: "no-store",
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) {
        throw new Error(
          payload.message || "Unable to load Communication Centre.",
        );
      }
      setOverview(payload.data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load Communication Centre.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/v1/communications/overview", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok || !payload.success) {
          throw new Error(
            payload.message || "Unable to load Communication Centre.",
          );
        }
        if (!controller.signal.aborted) {
          setError(null);
          setOverview(payload.data);
        }
      })
      .catch((err: unknown) => {
        if (
          !controller.signal.aborted &&
          !(err instanceof DOMException && err.name === "AbortError")
        ) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load Communication Centre.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  async function loadPrincipalDigest() {
    setLoadingDigest(true);
    try {
      const response = await fetch(
        "/api/v1/communications/digests/preview?kind=principal",
        { cache: "no-store" },
      );
      const payload = await response.json();
      if (!response.ok || !payload.success) {
        throw new Error(payload.message || "Unable to load briefing preview.");
      }
      setDigest(payload.data);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Unable to load briefing preview.",
      );
    } finally {
      setLoadingDigest(false);
    }
  }

  function toggleChannel(channel: string) {
    setSelectedChannels((current) =>
      current.includes(channel)
        ? current.length > 1
          ? current.filter((c) => c !== channel)
          : current
        : [...current, channel],
    );
  }

  async function submitCompose(event: React.FormEvent) {
    event.preventDefault();
    if (audienceType !== "TEST_SELF" && !confirmBulk) {
      toast.error("Please confirm bulk delivery before sending.");
      return;
    }
    setSending(true);
    try {
      const response = await fetch("/api/v1/communications/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          bodyText,
          category,
          audienceType,
          channels: selectedChannels,
          senderEmail,
          containsSensitive,
          hasAuthenticatedLinkOnly,
          scheduledAt: scheduledFor ? new Date(scheduledFor).toISOString() : undefined,
          confirmBulk,
        }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) {
        throw new Error(payload.message || "Unable to queue message.");
      }
      toast.success(payload.message || "Message queued.");
      setSubject("");
      setBodyText("");
      setConfirmBulk(false);
      await loadOverview();
      setActiveTab("history");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Unable to queue message.",
      );
    } finally {
      setSending(false);
    }
  }

  async function saveTemplate(event: React.FormEvent) {
    event.preventDefault();
    setSavingTpl(true);
    try {
      const response = await fetch("/api/v1/communications/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: tplCode,
          name: tplName,
          channel: "EMAIL",
          language: tplLang,
          subject: tplSubject,
          bodyText: tplBody,
        }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) {
        throw new Error(payload.message || "Unable to save template.");
      }
      toast.success("Template version saved for approval.");
      await loadOverview();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Unable to save template.",
      );
    } finally {
      setSavingTpl(false);
    }
  }

  const filteredMessages = useMemo(() => {
    const rows = overview?.recentMessages ?? [];
    const q = historyQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (msg) =>
        (msg.subject ?? "").toLowerCase().includes(q) ||
        msg.status.toLowerCase().includes(q) ||
        (msg.audienceSummary ?? "").toLowerCase().includes(q),
    );
  }, [historyQuery, overview?.recentMessages]);

  if (loading) {
    return (
      <Card>
        <CardContent className="flex min-h-64 items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" /> Loading Communication Centre…
        </CardContent>
      </Card>
    );
  }

  if (error || !overview) {
    return (
      <Card>
        <CardContent className="space-y-3 p-6 text-center">
          <p role="alert" className="text-sm font-medium text-destructive">
            {error || "Communication Centre could not be loaded."}
          </p>
          <p className="text-xs text-muted-foreground">
            If the new communication database migration has not been applied yet,
            apply{" "}
            <code className="rounded bg-muted px-1.5 py-0.5">
              20261227200000_unified_communication_centre
            </code>{" "}
            and reload.
          </p>
          <Button variant="outline" onClick={() => void loadOverview()}>
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { featureFlags, analytics, privacyMode } = overview;

  return (
    <div className="space-y-5">
      {/* Navigation strip */}
      <div className="flex flex-nowrap items-center gap-1 overflow-x-auto rounded-2xl border border-border/80 bg-card p-1.5 shadow-xs [scrollbar-width:thin]">
        {COMMUNICATION_CENTRE_TABS.map((tab) => {
          const Icon = TAB_ICONS[tab.key];
          const selected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              aria-pressed={selected}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors ${
                selected
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Icon className="size-3.5 shrink-0" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Privacy mode notice */}
      {privacyMode !== "STANDARD" ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300/70 bg-amber-50/70 p-4 text-sm dark:border-amber-500/30 dark:bg-amber-500/10">
          <Lock className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-300" />
          <div>
            <p className="font-bold text-amber-900 dark:text-amber-200">
              Privacy mode active: {privacyMode}
            </p>
            <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-300">
              WhatsApp and SMS are automatically blocked, and sensitive student details
              cannot be sent in plaintext over external email. Privacy overrides automation rules.
            </p>
          </div>
        </div>
      ) : null}

      {/* OVERVIEW */}
      {activeTab === "overview" ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Messages (30d)"
              value={analytics.totals.messages.toLocaleString("en-IN")}
              hint={`${analytics.totals.pending} pending in queue`}
            />
            <KpiCard
              label="Accepted"
              value={analytics.totals.accepted.toLocaleString("en-IN")}
              hint="Provider accepted"
            />
            <KpiCard
              label="Confirmed Delivered"
              value={analytics.totals.confirmedDelivered.toLocaleString("en-IN")}
              hint="Webhook / in-app verified"
            />
            <KpiCard
              label="Suppressed / DLQ"
              value={(
                analytics.totals.suppressed + analytics.totals.deadLetter
              ).toLocaleString("en-IN")}
              hint={`${analytics.totals.manualCheckRequired} ambiguous need review`}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="premium-card rounded-2xl">
              <CardHeader className="border-b border-border/70 px-5 py-3.5">
                <CardTitle className="text-base font-bold">
                  Provider &amp; channel readiness
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-2.5 p-4">
                <ProviderStatus label="Resend Email" ready={featureFlags.resendConfigured} />
                <ProviderStatus label="Amazon SES" ready={featureFlags.awsSesConfigured} />
                <ProviderStatus
                  label="Google Workspace OAuth"
                  ready={featureFlags.googleWorkspaceEnabled}
                />
                <ProviderStatus
                  label="Google SMTP Relay"
                  ready={featureFlags.googleSmtpRelayConfigured}
                />
                <ProviderStatus
                  label="Meta WhatsApp"
                  ready={featureFlags.whatsappConfigured && privacyMode === "STANDARD"}
                />
                <ProviderStatus label="Firebase Push (FCM)" ready={featureFlags.fcmConfigured} />
                <ProviderStatus
                  label="Email Webhook Signing"
                  ready={featureFlags.emailWebhookConfigured}
                />
                <ProviderStatus label="SMS (Future)" ready={featureFlags.smsEnabled} />
              </CardContent>
            </Card>

            <Card className="premium-card rounded-2xl">
              <CardHeader className="border-b border-border/70 px-5 py-3.5">
                <CardTitle className="text-base font-bold">
                  Quick operations &amp; connected modules
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2.5 p-4 sm:grid-cols-2">
                <Button variant="outline" className="justify-start" onClick={() => setActiveTab("compose")}>
                  <Send className="size-4 text-primary" /> Compose message
                </Button>
                <Button variant="outline" className="justify-start" onClick={() => setActiveTab("templates")}>
                  <FileText className="size-4 text-primary" /> Template builder
                </Button>
                <Button asChild variant="outline" className="justify-start">
                  <Link href={`/${schoolSlug}/notifications`}>
                    <Megaphone className="size-4 text-primary" /> Announcements
                  </Link>
                </Button>
                <Button asChild variant="outline" className="justify-start">
                  <Link href={`/${schoolSlug}/automations`}>
                    <Workflow className="size-4 text-primary" /> Automation rules ({overview.automationRulesCount})
                  </Link>
                </Button>
                <Button asChild variant="outline" className="justify-start">
                  <Link href={`/${schoolSlug}/whatsapp`}>
                    <Smartphone className="size-4 text-primary" /> WhatsApp hub
                  </Link>
                </Button>
                <Button asChild variant="outline" className="justify-start">
                  <Link href={`/${schoolSlug}/queries`}>
                    <Inbox className="size-4 text-primary" /> Support tickets ({analytics.support.openEmailThreads} email)
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}

      {/* COMPOSE MESSAGE */}
      {activeTab === "compose" ? (
        <Card className="premium-card rounded-2xl">
          <CardHeader className="border-b border-border/70 px-5 py-4">
            <CardTitle className="text-base font-bold">
              Compose multi-channel message
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5">
            <form className="space-y-4" onSubmit={(e) => void submitCompose(e)}>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Audience</label>
                  <select
                    value={audienceType}
                    onChange={(e) => {
                      setAudienceType(e.target.value);
                      setConfirmBulk(false);
                    }}
                    className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
                  >
                    <option value="TEST_SELF">Test message (only me)</option>
                    <option value="PARENTS">Parents &amp; guardians</option>
                    <option value="TEACHERS">Teachers</option>
                    <option value="NON_TEACHING_STAFF">Non-teaching staff</option>
                    <option value="STUDENTS">Students</option>
                    <option value="SCHOOL">Entire school</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Sender identity</label>
                  <select
                    value={senderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)}
                    className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
                  >
                    {overview.senderIdentities.map((sender) => (
                      <option key={sender.email} value={sender.email}>
                        {sender.displayName} ({sender.email})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold">Channels</label>
                <div className="flex flex-wrap gap-2">
                  {(["IN_APP", "PUSH", "EMAIL", "WHATSAPP", "SMS"] as const).map((ch) => {
                    const blocked =
                      (ch === "SMS" && !featureFlags.smsEnabled) ||
                      ((ch === "WHATSAPP" || ch === "SMS") && privacyMode !== "STANDARD");
                    const active = selectedChannels.includes(ch);
                    return (
                      <button
                        key={ch}
                        type="button"
                        disabled={blocked}
                        onClick={() => toggleChannel(ch)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          blocked
                            ? "cursor-not-allowed border-border/50 bg-muted/40 text-muted-foreground opacity-60"
                            : active
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-background hover:border-primary/40"
                        }`}
                      >
                        {ch}
                        {blocked ? " (disabled)" : ""}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
                  >
                    <option value="GENERAL">General</option>
                    <option value="ADMISSIONS">Admissions</option>
                    <option value="ATTENDANCE">Attendance</option>
                    <option value="FEES">Fees &amp; Finance</option>
                    <option value="ACADEMICS">Academics</option>
                    <option value="EMERGENCY">Emergency</option>
                    <option value="SECURITY">Security</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Schedule (optional)</label>
                  <Input
                    type="datetime-local"
                    value={scheduledFor}
                    onChange={(e) => setScheduledFor(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold">Subject</label>
                <Input
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Enter a concise subject line"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold">Message body</label>
                <Textarea
                  required
                  rows={5}
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  placeholder="Write your message. For sensitive records, reference an authenticated SchoolDB link instead of plaintext PII."
                />
              </div>

              <div className="flex flex-wrap gap-4 rounded-xl border border-border/70 bg-muted/25 p-3.5 text-xs">
                <label className="flex items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={containsSensitive}
                    onChange={(e) => setContainsSensitive(e.target.checked)}
                  />
                  Contains sensitive student data
                </label>
                <label className="flex items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={hasAuthenticatedLinkOnly}
                    onChange={(e) => setHasAuthenticatedLinkOnly(e.target.checked)}
                  />
                  Uses authenticated link only (recommended)
                </label>
              </div>

              {audienceType !== "TEST_SELF" ? (
                <label className="flex items-start gap-2.5 rounded-xl border border-amber-300/70 bg-amber-50/70 p-3.5 text-xs font-semibold text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={confirmBulk}
                    onChange={(e) => setConfirmBulk(e.target.checked)}
                  />
                  I confirm this bulk communication will be queued for asynchronous delivery
                  with duplicate removal, suppression list checks, and school privacy enforcement.
                </label>
              ) : null}

              <Button type="submit" disabled={sending}>
                {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                {scheduledFor ? "Schedule message" : "Queue for delivery"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {/* INBOX */}
      {activeTab === "inbox" ? (
        <Card className="premium-card rounded-2xl">
          <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border/70 px-5 py-3.5">
            <CardTitle className="text-base font-bold">
              Synced email threads &amp; support inbox
            </CardTitle>
            <div className="flex gap-2">
              <Button asChild size="sm" variant="outline">
                <Link href={`/${schoolSlug}/queries`}>Support Tickets</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href={`/${schoolSlug}/messages`}>Parent–Teacher Inbox</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-border/60 p-2">
            {overview.recentThreads.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">
                No email threads synced yet. Configure Google Workspace OAuth for{" "}
                <code className="rounded bg-muted px-1">support@schooldb.co.in</code> to begin
                automated Email-to-Ticket sync.
              </p>
            ) : (
              overview.recentThreads.map((thread) => (
                <div
                  key={thread.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{thread.subject}</p>
                    <p className="text-xs text-muted-foreground">
                      From {thread.senderEmailMask} · {thread.messageCount} message(s) · Spam score {thread.spamScore}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {thread.needsReview ? <Badge variant="warning">Review</Badge> : null}
                    <Badge variant="outline">{thread.status}</Badge>
                    {thread.supportTicketId ? (
                      <Button asChild size="sm" variant="ghost">
                        <Link href={`/${schoolSlug}/queries/${thread.supportTicketId}`}>
                          Open ticket
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* ANNOUNCEMENTS */}
      {activeTab === "announcements" ? (
        <Card className="premium-card rounded-2xl">
          <CardContent className="space-y-3 p-6">
            <h2 className="text-base font-bold">Existing Announcements Module</h2>
            <p className="text-sm text-muted-foreground">
              The Communication Centre reuses your existing Announcements, Push Delivery Queue, and Read Receipt workflows rather than duplicating them.
            </p>
            <Button asChild>
              <Link href={`/${schoolSlug}/notifications`}>Open Announcements</Link>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {/* SCHEDULED */}
      {activeTab === "scheduled" ? (
        <Card className="premium-card rounded-2xl">
          <CardHeader className="border-b border-border/70 px-5 py-3.5">
            <CardTitle className="text-base font-bold">
              Scheduled &amp; pending-approval messages
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border/60 p-2">
            {overview.recentMessages.filter((m) =>
              ["SCHEDULED", "PENDING_APPROVAL", "QUEUED"].includes(m.status),
            ).length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">
                No scheduled or pending-approval messages.
              </p>
            ) : (
              overview.recentMessages
                .filter((m) => ["SCHEDULED", "PENDING_APPROVAL", "QUEUED"].includes(m.status))
                .map((m) => (
                  <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 p-3.5">
                    <div>
                      <p className="text-sm font-semibold">{m.subject || "(No subject)"}</p>
                      <p className="text-xs text-muted-foreground">
                        {m.audienceSummary} · {m.channels.join(", ")}
                        {m.scheduledAt ? ` · Scheduled ${new Date(m.scheduledAt).toLocaleString("en-IN")}` : ""}
                      </p>
                    </div>
                    <Badge variant="outline">{m.status}</Badge>
                  </div>
                ))
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* AUTOMATIONS */}
      {activeTab === "automations" ? (
        <div className="space-y-4">
          <Card className="premium-card rounded-2xl">
            <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border/70 px-5 py-3.5">
              <CardTitle className="text-base font-bold">
                Event-driven automation catalog
              </CardTitle>
              <Button asChild size="sm">
                <Link href={`/${schoolSlug}/automations`}>Open Automation Studio</Link>
              </Button>
            </CardHeader>
            <CardContent className="grid gap-3 p-4 md:grid-cols-2 lg:grid-cols-3">
              {overview.automationCatalog.map((group) => (
                <div
                  key={group.domain}
                  className="rounded-xl border border-border/70 bg-muted/20 p-3.5"
                >
                  <p className="text-xs font-bold uppercase tracking-wider text-primary">
                    {group.domain}
                  </p>
                  <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                    {group.events.map((evt) => (
                      <li key={evt} className="font-mono text-[11px]">
                        {evt}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </CardContent>
          </Card>
          <p className="text-xs text-muted-foreground">
            Payment success events (`FEE_PAYMENT_CONFIRMED`) strictly require verified gateway confirmation (`SUCCESS`/`PAID`) and a posted receipt.
          </p>
        </div>
      ) : null}

      {/* TEMPLATES */}
      {activeTab === "templates" ? (
        <div className="space-y-4">
          <StarterTemplatesGallery
            language={tplLang}
            onLoadPreset={(preset) => {
              setTplCode(preset.code);
              setTplName(preset.name);
              setTplSubject(preset.subject);
              setTplBody(preset.bodyText);
              toast.success(`Loaded “${preset.name}” into the builder.`);
            }}
            onInstalled={loadOverview}
          />
          <div className="grid gap-4 lg:grid-cols-2">
          <Card className="premium-card rounded-2xl">
            <CardHeader className="border-b border-border/70 px-5 py-3.5">
              <CardTitle className="text-base font-bold">
                Multilingual template builder ({overview.templatesCount} saved)
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5">
              <form className="space-y-3.5" onSubmit={(e) => void saveTemplate(e)}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    value={tplCode}
                    onChange={(e) => setTplCode(e.target.value)}
                    placeholder="template_code"
                    required
                  />
                  <select
                    value={tplLang}
                    onChange={(e) => setTplLang(e.target.value as "en" | "te" | "hi")}
                    className="h-10 rounded-xl border border-border bg-background px-3 text-sm"
                  >
                    {COMMUNICATION_LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.label}
                      </option>
                    ))}
                  </select>
                </div>
                <Input
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="Template name"
                  required
                />
                <Input
                  value={tplSubject}
                  onChange={(e) => setTplSubject(e.target.value)}
                  placeholder="Email subject with {{variables}}"
                />
                <Textarea
                  rows={5}
                  value={tplBody}
                  onChange={(e) => setTplBody(e.target.value)}
                />
                <div className="flex flex-wrap gap-1">
                  {TEMPLATE_VARIABLES.map((variable) => (
                    <button
                      key={variable}
                      type="button"
                      onClick={() => setTplBody((curr) => `${curr} {{${variable}}}`)}
                      className="rounded-md border border-border/80 bg-muted/40 px-2 py-0.5 font-mono text-[10px] hover:border-primary/40"
                    >
                      {`{{${variable}}}`}
                    </button>
                  ))}
                </div>
                <Button type="submit" disabled={savingTpl}>
                  {savingTpl ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                  Save template version
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="premium-card rounded-2xl">
            <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border/70 px-5 py-3.5">
              <CardTitle className="text-base font-bold">Live preview</CardTitle>
              <div className="flex gap-1 rounded-lg border border-border bg-muted/40 p-0.5">
                <button
                  type="button"
                  onClick={() => setTplPreviewDevice("desktop")}
                  className={`rounded-md p-1.5 ${tplPreviewDevice === "desktop" ? "bg-card shadow-xs" : "text-muted-foreground"}`}
                  aria-label="Desktop preview"
                >
                  <Monitor className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setTplPreviewDevice("mobile")}
                  className={`rounded-md p-1.5 ${tplPreviewDevice === "mobile" ? "bg-card shadow-xs" : "text-muted-foreground"}`}
                  aria-label="Mobile preview"
                >
                  <Smartphone className="size-3.5" />
                </button>
              </div>
            </CardHeader>
            <CardContent className="flex justify-center p-5">
              <div
                className={`overflow-hidden rounded-2xl border border-border bg-white text-slate-900 shadow-sm ${
                  tplPreviewDevice === "mobile" ? "w-[320px]" : "w-full"
                }`}
              >
                <div className="bg-primary px-5 py-4 text-primary-foreground">
                  <p className="text-[10px] font-bold uppercase tracking-widest opacity-85">
                    SchoolDB Branded Email · {tplLang.toUpperCase()}
                  </p>
                  <p className="mt-1 text-base font-bold">{tplSubject || tplName}</p>
                </div>
                <div className="whitespace-pre-line p-5 text-sm leading-6">
                  {tplBody}
                </div>
              </div>
            </CardContent>
          </Card>
          </div>
        </div>
      ) : null}

      {/* DELIVERY HISTORY */}
      {activeTab === "history" ? (
        <Card className="premium-card rounded-2xl">
          <CardHeader className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-5 py-3.5 sm:flex-row">
            <CardTitle className="text-base font-bold">Delivery history</CardTitle>
            <Input
              className="h-9 max-w-xs"
              placeholder="Filter by subject or status…"
              value={historyQuery}
              onChange={(e) => setHistoryQuery(e.target.value)}
            />
          </CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border/70 bg-muted/30 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Channels</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Recipients</th>
                  <th className="px-4 py-3 text-right">Accepted</th>
                  <th className="px-4 py-3 text-right">Confirmed</th>
                  <th className="px-4 py-3 text-right">Failed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredMessages.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                      No messages recorded yet.
                    </td>
                  </tr>
                ) : (
                  filteredMessages.map((msg) => (
                    <tr key={msg.id} className="hover:bg-muted/25">
                      <td className="px-4 py-3 font-semibold">
                        {msg.subject || "(No subject)"}
                        {msg.isTest ? (
                          <span className="ml-1.5 rounded bg-muted px-1.5 py-0.5 text-[10px]">
                            TEST
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">{msg.channels.join(", ") || "Blocked"}</td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">{msg.status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{msg.recipientCount}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{msg.acceptedCount}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{msg.deliveredCount}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{msg.failedCount}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      ) : null}

      {/* ANALYTICS */}
      {activeTab === "analytics" ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Acceptance Rate"
              value={
                analytics.totals.deliverySuccessRate !== null
                  ? `${analytics.totals.deliverySuccessRate}%`
                  : "—"
              }
              hint="Provider accepted + confirmed"
            />
            <KpiCard
              label="Confirmed Rate"
              value={
                analytics.totals.confirmedDeliveryRate !== null
                  ? `${analytics.totals.confirmedDeliveryRate}%`
                  : "—"
              }
              hint="Webhook / in-app verified"
            />
            <KpiCard
              label="Automation Runs (30d)"
              value={analytics.automation.runsLast30Days.toLocaleString("en-IN")}
              hint={`${analytics.automation.delivered} delivered · ${analytics.automation.failed} failed`}
            />
            <KpiCard
              label="Monthly Quota"
              value={analytics.quota.monthlyEmailLimit.toLocaleString("en-IN")}
              hint={`Email · WhatsApp: ${analytics.quota.monthlyWhatsappLimit.toLocaleString("en-IN")}`}
            />
          </div>

          <Card className="premium-card rounded-2xl">
            <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border/70 px-5 py-3.5">
              <CardTitle className="text-base font-bold">
                Principal Daily Briefing (live preview)
              </CardTitle>
              <Button size="sm" variant="outline" disabled={loadingDigest} onClick={() => void loadPrincipalDigest()}>
                {loadingDigest ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Load live briefing
              </Button>
            </CardHeader>
            <CardContent className="p-5">
              {digest ? (
                <div className="space-y-3">
                  <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
                    <KpiCard label="Students" value={String(digest.metrics.totalStudents)} hint={digest.asOfDate} />
                    <KpiCard
                      label="Attendance"
                      value={
                        digest.metrics.attendancePercentage !== null
                          ? `${digest.metrics.attendancePercentage}%`
                          : "Unmarked"
                      }
                      hint={`${digest.metrics.absentStudents} absent`}
                    />
                    <KpiCard
                      label="Today's Fees"
                      value={`₹${digest.metrics.todayFeeCollection.toLocaleString("en-IN")}`}
                      hint={`₹${digest.metrics.outstandingFees.toLocaleString("en-IN")} due`}
                    />
                    <KpiCard
                      label="Approvals"
                      value={String(digest.metrics.pendingApprovals)}
                      hint={`${digest.metrics.pendingAdmissions} admissions`}
                    />
                    <KpiCard
                      label="Next 7 Days"
                      value={`${digest.metrics.upcomingExamsNext7Days} exams`}
                      hint={`${digest.metrics.upcomingEventsNext7Days} events`}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">{digest.privacyNote}</p>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Click &ldquo;Load live briefing&rdquo; to preview real database-derived metrics (no confidential PII included).
                </p>
              )}
            </CardContent>
          </Card>

          <p className="text-xs text-muted-foreground">{analytics.disclaimer}</p>
        </div>
      ) : null}

      {/* PREFERENCES */}
      {activeTab === "preferences" ? (
        <Card className="premium-card rounded-2xl">
          <CardContent className="space-y-3 p-6 text-sm">
            <div className="flex items-center gap-2 font-bold">
              <ShieldCheck className="size-4 text-primary" />
              Privacy &amp; consent override policy
            </div>
            <p className="text-muted-foreground">
              Current school privacy mode: <strong>{privacyMode}</strong>. Privacy rules always override automation triggers and channel fallback chains. Recipients manage personal notification categories in{" "}
              <Link className="font-semibold text-primary underline" href={`/${schoolSlug}/notification-inbox`}>
                My Inbox
              </Link>{" "}
              and school privacy modes in{" "}
              <Link className="font-semibold text-primary underline" href={`/${schoolSlug}/privacy-security`}>
                Privacy &amp; Security
              </Link>
              .
            </p>
          </CardContent>
        </Card>
      ) : null}

      {/* SETTINGS */}
      {activeTab === "settings" ? (
        <div className="space-y-4">
          <Card className="premium-card rounded-2xl">
            <CardHeader className="border-b border-border/70 px-5 py-3.5">
              <CardTitle className="text-base font-bold">
                Google Workspace sender identities (`schooldb.co.in`)
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2.5 p-4 sm:grid-cols-2 lg:grid-cols-3">
              {overview.senderIdentities.map((sender) => (
                <div
                  key={sender.email}
                  className="rounded-xl border border-border/75 bg-muted/20 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-bold">
                      <Mail className="size-3.5 text-primary" />
                      {sender.email}
                    </span>
                    <Badge variant="outline">{sender.identityKind}</Badge>
                  </div>
                  <p className="mt-1 text-muted-foreground">{sender.purpose}</p>
                  <p className="mt-1 text-[10px] font-medium text-muted-foreground">
                    {sender.supportsOAuth
                      ? "Supports Gmail API OAuth"
                      : "Alias/group — shares authorised mailbox or SMTP relay"}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="premium-card rounded-2xl">
            <CardHeader className="border-b border-border/70 px-5 py-3.5">
              <CardTitle className="text-base font-bold">
                DNS verification checklist ({featureFlags.sendingSubdomain})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 p-4">
              {overview.dnsRecords.map((rec) => (
                <div key={rec.type} className="rounded-xl border border-border/75 bg-muted/20 p-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2 font-bold">
                    <Badge variant="info">{rec.type}</Badge>
                    <span className="font-mono">{rec.host}</span>
                  </div>
                  <p className="mt-1 break-all font-mono text-[11px] text-foreground">{rec.value}</p>
                  <p className="mt-1 text-muted-foreground">{rec.note}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}

function KpiCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card className="premium-card rounded-2xl">
      <CardContent className="p-4">
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <p className="mt-1.5 text-2xl font-black tracking-tight tabular-nums text-foreground">
          {value}
        </p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

function ProviderStatus({ label, ready }: { label: string; ready: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-muted/20 px-3 py-2.5 text-xs">
      <span className="font-semibold">{label}</span>
      {ready ? (
        <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="size-3.5" /> Ready
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400">
          <AlertTriangle className="size-3.5" /> Setup
        </span>
      )}
    </div>
  );
}

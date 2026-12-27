"use client";

import { useState, useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Building2,
  Check,
  Clock3,
  Copy,
  CreditCard,
  GraduationCap,
  KeyRound,
  LayoutGrid,
  LogOut,
  Palette,
  Repeat2,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserRound,
  Users,
} from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";

import { SchoolLogo } from "@/components/branding/SchoolLogo";
import { PageContainer, PageHeader } from "@/components/common/layout";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AccountSecurityPanel } from "@/features/auth/components/AccountSecurityPanel";
import type { NotificationPreferenceValues } from "@/features/notifications/preferences";
import { cn } from "@/lib/utils";
import { AppearanceWorkspacePanel } from "./AppearanceWorkspacePanel";
import { NotificationPreferencesPanel } from "./NotificationPreferencesPanel";
import { ProfileImageUploader } from "./ProfileImageUploader";
import { SchoolSettingsHubPanel, SettingsLinkIcon } from "./SchoolSettingsHubPanel";
import {
  countEnabledNotifications,
  resolveAvailableSettingsTabs,
  type LinkedStudentSummary,
  type SettingsDetail,
  type SettingsLinkGroup,
  type SettingsLinkItem,
  type SettingsTabKey,
  type StudentAcademicSummary,
  type WorkspaceShortcutPage,
} from "./settings-types";

export type SettingsMetric = {
  label: string;
  value: string;
  detail: string;
  tone?: "default" | "success" | "warning";
};

const TAB_ICONS: Record<SettingsTabKey, ComponentType<{ className?: string }>> = {
  profile: UserRound,
  appearance: Palette,
  notifications: Bell,
  security: ShieldCheck,
  payments: CreditCard,
  approvals: UserCheck,
  school: LayoutGrid,
};

function subscribeHydration() {
  return () => undefined;
}

function getInitials(value: string) {
  return (
    value
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "U"
  );
}

function MetricTile({
  label,
  value,
  detail,
  tone = "default",
  onClick,
}: SettingsMetric & { onClick?: () => void }) {
  const className = cn(
    "min-w-0 rounded-xl border bg-background/85 px-3 py-2 text-left transition-colors",
    tone === "success" && "border-emerald-500/25 bg-emerald-500/[0.05]",
    tone === "warning" && "border-amber-500/30 bg-amber-500/[0.06]",
    onClick && "cursor-pointer hover:border-primary/40",
  );
  const content = (
    <>
      <p className="truncate text-[10px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 truncate text-sm font-extrabold tracking-tight text-foreground">
        {value}
      </p>
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} title={detail} className={className}>
        {content}
      </button>
    );
  }
  return (
    <div title={detail} className={className}>
      {content}
    </div>
  );
}

function DetailTile({ detail }: { detail: SettingsDetail }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!detail.value) return;
    try {
      await navigator.clipboard.writeText(detail.value);
      setCopied(true);
      toast.success(`${detail.label} copied.`);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error(`Unable to copy ${detail.label.toLowerCase()}.`);
    }
  }

  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-card px-3.5 py-2.5">
      <div className="min-w-0 flex-1">
        <dt className="text-[10px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
          {detail.label}
        </dt>
        <dd
          className={cn(
            "mt-0.5 break-words text-sm font-semibold",
            detail.value ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {detail.value || "Not provided"}
        </dd>
      </div>
      {detail.copyable && detail.value ? (
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          className="shrink-0 text-muted-foreground hover:text-foreground"
          onClick={() => void copy()}
          aria-label={`Copy ${detail.label}`}
        >
          {copied ? (
            <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <Copy className="size-3.5" />
          )}
        </Button>
      ) : null}
    </div>
  );
}

export function AccountSettingsPage({
  schoolSlug,
  schoolName,
  schoolLogoUrl,
  name,
  roleLabel,
  designation,
  statusBadge,
  memberSince,
  imageUrl,
  canUploadImage,
  details,
  notificationsHref,
  initialPreferences,
  initialTab = "profile",
  pageDescription = "Manage your profile, appearance, notifications, devices, and workspace access.",
  imageApprovalRequired = false,
  hasPendingImageRequest = false,
  primaryMetric,
  secondaryMetric,
  linkedStudents = [],
  studentAcademic,
  teacherProfileHref,
  quickLinks = [],
  workspaceShortcuts,
  privacySecurityHref,
  securityTopSlot,
  paymentsContent,
  paymentLinks = [],
  approvalsContent,
  pendingApprovalCount = 0,
  schoolHubGroups = [],
  children,
}: {
  schoolSlug: string;
  schoolName: string;
  schoolLogoUrl?: string | null;
  name: string;
  roleLabel: string;
  designation?: string | null;
  statusBadge?: {
    label: string;
    variant?: "default" | "secondary" | "outline" | "success" | "warning" | "info";
  } | null;
  memberSince?: string | null;
  imageUrl: string | null;
  canUploadImage: boolean;
  details: SettingsDetail[];
  notificationsHref: string;
  initialPreferences: NotificationPreferenceValues;
  initialTab?: SettingsTabKey;
  pageDescription?: string;
  imageApprovalRequired?: boolean;
  hasPendingImageRequest?: boolean;
  primaryMetric: SettingsMetric;
  secondaryMetric: SettingsMetric;
  linkedStudents?: LinkedStudentSummary[];
  studentAcademic?: StudentAcademicSummary | null;
  teacherProfileHref?: string | null;
  quickLinks?: SettingsLinkItem[];
  workspaceShortcuts?: {
    membershipId: string;
    pages: WorkspaceShortcutPage[];
  };
  privacySecurityHref?: string | null;
  securityTopSlot?: ReactNode;
  paymentsContent?: ReactNode;
  paymentLinks?: SettingsLinkItem[];
  approvalsContent?: ReactNode;
  pendingApprovalCount?: number;
  schoolHubGroups?: SettingsLinkGroup[];
  children?: ReactNode;
}) {
  const availableTabs = resolveAvailableSettingsTabs({
    hasPayments: Boolean(paymentsContent),
    hasApprovals: Boolean(approvalsContent),
    pendingApprovalCount,
    hasSchoolHub: schoolHubGroups.length > 0,
  });

  const safeInitialTab = availableTabs.some((tab) => tab.key === initialTab)
    ? initialTab
    : "profile";

  const [activeTab, setActiveTab] = useState<SettingsTabKey>(safeInitialTab);
  const [liveImageUrl, setLiveImageUrl] = useState<string | null>(imageUrl);
  const [pendingUpload, setPendingUpload] = useState(hasPendingImageRequest);
  const [preferences, setPreferences] =
    useState<NotificationPreferenceValues>(initialPreferences);

  const hydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );
  const { theme = "light", resolvedTheme } = useTheme();

  const initials = getInitials(name);
  const enabledAlerts = countEnabledNotifications(preferences);
  const themeLabel = !hydrated
    ? "Light"
    : theme === "system"
      ? "System"
      : theme === "dark"
        ? "Dark"
        : "Light";
  const themeDetail = !hydrated
    ? "Device preference"
    : theme === "system" && resolvedTheme
      ? `Following ${resolvedTheme}`
      : "Saved on this device";

  function handleTabChange(nextValue: string) {
    const next = nextValue as SettingsTabKey;
    setActiveTab(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (next === "profile") url.searchParams.delete("tab");
      else url.searchParams.set("tab", next);
      window.history.replaceState(null, "", url.toString());
    }
  }

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Account & workspace"
        title="Settings"
        description={pageDescription}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={`/${schoolSlug}/switch-account`}>
                <Repeat2 className="size-4" />
                Switch account
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/choose-school">
                <Building2 className="size-4" />
                Change school
              </Link>
            </Button>
          </div>
        }
      />

      <section className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-r from-card via-card to-primary/[0.035] px-4 py-3 shadow-xs sm:px-5 sm:py-3.5">
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-1 bg-primary"
        />
        <div className="flex flex-col gap-3 pl-1 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
          <div className="flex min-w-0 items-center gap-3.5">
            <Avatar className="size-12 shrink-0 border border-primary/20 shadow-xs">
              <AvatarImage
                src={liveImageUrl ?? undefined}
                alt={`${name} profile`}
              />
              <AvatarFallback className="bg-primary/10 text-base font-bold text-primary">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h2 className="truncate text-base font-extrabold tracking-tight text-foreground sm:text-lg">
                  {name}
                </h2>
                <Badge>{roleLabel}</Badge>
                {designation && designation !== roleLabel ? (
                  <Badge variant="secondary">{designation}</Badge>
                ) : null}
                {statusBadge ? (
                  <Badge variant={statusBadge.variant ?? "outline"}>
                    {statusBadge.label}
                  </Badge>
                ) : null}
                {pendingUpload ? (
                  <Badge variant="warning">
                    <Clock3 className="size-3" />
                    Photo pending
                  </Badge>
                ) : null}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-primary">
                  <SchoolLogo
                    src={schoolLogoUrl}
                    schoolName={schoolName}
                    sizes="20px"
                    className="size-4 rounded-sm"
                  />
                  <span className="truncate">{schoolName}</span>
                </span>
                {memberSince ? <span>· Member since {memberSince}</span> : null}
              </div>
            </div>
          </div>

          <div className="grid shrink-0 grid-cols-2 gap-2 sm:grid-cols-4 lg:w-auto lg:min-w-[440px]">
            <MetricTile
              {...primaryMetric}
              onClick={
                securityTopSlot
                  ? () => handleTabChange("security")
                  : undefined
              }
            />
            <MetricTile
              label="Alerts active"
              value={`${enabledAlerts} / 7`}
              detail={
                enabledAlerts === 7
                  ? "All categories enabled"
                  : enabledAlerts === 0
                    ? "All alerts paused"
                    : "Customized for you"
              }
              tone={
                enabledAlerts === 0
                  ? "warning"
                  : enabledAlerts === 7
                    ? "success"
                    : "default"
              }
              onClick={() => handleTabChange("notifications")}
            />
            <MetricTile
              label="Appearance"
              value={themeLabel}
              detail={themeDetail}
              onClick={() => handleTabChange("appearance")}
            />
            <MetricTile
              {...secondaryMetric}
              onClick={
                approvalsContent
                  ? () => handleTabChange("approvals")
                  : paymentsContent
                    ? () => handleTabChange("payments")
                    : undefined
              }
            />
          </div>
        </div>
      </section>

      <Tabs value={activeTab} onValueChange={handleTabChange} className="min-w-0">
        <TabsList className="flex w-full justify-start overflow-x-auto rounded-2xl p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {availableTabs.map((tab) => {
            const Icon = TAB_ICONS[tab.key];
            return (
              <TabsTrigger
                key={tab.key}
                value={tab.key}
                className="shrink-0 gap-2 rounded-xl px-3.5"
              >
                <Icon className="size-4 shrink-0" />
                <span>{tab.label}</span>
                {tab.badgeCount && tab.badgeCount > 0 ? (
                  <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold leading-none text-amber-800 dark:text-amber-200">
                    {tab.badgeCount}
                  </span>
                ) : null}
              </TabsTrigger>
            );
          })}
        </TabsList>

        <TabsContent value="profile" className="space-y-5">
          <div className="grid gap-5 xl:grid-cols-[1.28fr_0.72fr]">
            <div className="space-y-5">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <UserRound className="size-5 text-primary" />
                    Personal profile
                  </CardTitle>
                  <CardDescription>
                    Your identity details are connected to your SchoolDB login for {schoolName}.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {canUploadImage ? (
                    <ProfileImageUploader
                      schoolSlug={schoolSlug}
                      initialImageUrl={liveImageUrl}
                      initials={initials}
                      name={name}
                      approvalRequired={imageApprovalRequired}
                      hasPendingRequest={pendingUpload}
                      onImageChange={setLiveImageUrl}
                      onPendingChange={setPendingUpload}
                    />
                  ) : (
                    <div className="rounded-2xl border border-border/70 bg-muted/35 p-4 text-sm leading-6 text-muted-foreground">
                      Profile-image changes are managed by your school administrator for this account.
                    </div>
                  )}

                  <dl className="mt-4 grid gap-2.5 sm:grid-cols-2">
                    {details.map((detail) => (
                      <DetailTile key={detail.label} detail={detail} />
                    ))}
                  </dl>
                </CardContent>
              </Card>

              {linkedStudents.length > 0 ? (
                <Card>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <Users className="size-5 text-primary" />
                          Linked students
                        </CardTitle>
                        <CardDescription className="mt-1">
                          Students connected to your family account at {schoolName}.
                        </CardDescription>
                      </div>
                      <Badge variant="secondary">
                        {linkedStudents.length}{" "}
                        {linkedStudents.length === 1 ? "student" : "students"}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="grid gap-3 sm:grid-cols-2">
                    {linkedStudents.map((child) => (
                      <div
                        key={child.id}
                        className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-card p-4"
                      >
                        <div className="flex items-center gap-3">
                          <Avatar className="size-12 border border-border/70">
                            <AvatarImage
                              src={child.imageUrl ?? undefined}
                              alt={child.fullName}
                            />
                            <AvatarFallback className="bg-primary/10 font-bold text-primary">
                              {getInitials(child.fullName)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-foreground">
                              {child.fullName}
                            </p>
                            <div className="mt-1 flex flex-wrap gap-1.5">
                              <Badge variant="outline">{child.relationship}</Badge>
                              {child.className ? (
                                <Badge variant="secondary">
                                  {child.className}
                                  {child.sectionName ? ` · ${child.sectionName}` : ""}
                                </Badge>
                              ) : null}
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                          <span>
                            Adm. {child.admissionNo}
                            {child.rollNo ? ` · Roll ${child.rollNo}` : ""}
                          </span>
                          <Button asChild size="sm" variant="ghost" className="h-8 px-2.5">
                            <Link href={`/${schoolSlug}/my/${child.id}`}>
                              Open
                              <ArrowRight className="size-3.5" />
                            </Link>
                          </Button>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ) : null}

              {studentAcademic ? (
                <Card>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <GraduationCap className="size-5 text-primary" />
                          Academic snapshot
                        </CardTitle>
                        <CardDescription className="mt-1">
                          Your current enrollment record in {schoolName}.
                        </CardDescription>
                      </div>
                      <Badge
                        variant={
                          studentAcademic.status === "ACTIVE"
                            ? "success"
                            : "secondary"
                        }
                      >
                        {studentAcademic.status === "ALUMNI" ? "Alumni" : "Active"}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <dl className="grid gap-3 sm:grid-cols-2">
                      <DetailTile
                        detail={{
                          label: "Admission number",
                          value: studentAcademic.admissionNo,
                          copyable: true,
                        }}
                      />
                      <DetailTile
                        detail={{
                          label: "Academic year",
                          value: studentAcademic.academicYearName ?? "Not assigned",
                        }}
                      />
                      <DetailTile
                        detail={{
                          label: "Class & section",
                          value: studentAcademic.className
                            ? `${studentAcademic.className}${studentAcademic.sectionName ? ` · ${studentAcademic.sectionName}` : ""}`
                            : "Not currently enrolled",
                        }}
                      />
                      <DetailTile
                        detail={{
                          label: "Roll number",
                          value: studentAcademic.rollNo ?? "Not assigned",
                        }}
                      />
                    </dl>
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/${schoolSlug}/my/${studentAcademic.id}`}>
                        Go to my dashboard
                        <ArrowRight className="size-4" />
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              ) : null}

              {teacherProfileHref ? (
                <Link
                  href={teacherProfileHref}
                  className="group flex items-center justify-between gap-4 rounded-2xl border border-primary/20 bg-primary/[0.04] p-5 transition-colors hover:border-primary/40"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-foreground">
                      My teacher profile &amp; payslips
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      View your assigned classes, subjects, teaching schedule, and salary slips.
                    </p>
                  </div>
                  <ArrowUpRight className="size-5 shrink-0 text-primary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </Link>
              ) : null}
            </div>

            <div className="space-y-5">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Building2 className="size-5 text-primary" />
                    School access
                  </CardTitle>
                  <CardDescription>Your active SchoolDB workspace.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  <div className="flex items-center gap-3 rounded-xl border border-primary/15 bg-primary/[0.04] p-3">
                    <SchoolLogo
                      src={schoolLogoUrl}
                      schoolName={schoolName}
                      sizes="40px"
                      className="size-9 rounded-lg"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-foreground">
                        {schoolName}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {roleLabel} access
                        {memberSince ? ` · Since ${memberSince}` : ""}
                      </p>
                    </div>
                  </div>
                  <Button asChild variant="outline" className="w-full justify-start">
                    <Link href={`/${schoolSlug}/switch-account`}>
                      <Repeat2 className="size-4" />
                      Switch account or role
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="w-full justify-start">
                    <Link href="/choose-school">
                      <Building2 className="size-4" />
                      Change school
                    </Link>
                  </Button>
                </CardContent>
              </Card>

              {quickLinks.length > 0 ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Helpful shortcuts</CardTitle>
                    <CardDescription>
                      Jump quickly to related pages for your role.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {quickLinks.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        className="group flex items-center gap-3 rounded-xl border border-border/70 bg-card p-3 transition-colors hover:border-primary/35 hover:bg-primary/[0.025]"
                      >
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                          <SettingsLinkIcon icon={item.icon} className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-foreground">
                            {item.title}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {item.description}
                          </span>
                        </span>
                        <ArrowUpRight className="size-4 shrink-0 text-muted-foreground group-hover:text-primary" />
                      </Link>
                    ))}
                  </CardContent>
                </Card>
              ) : null}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="appearance">
          <AppearanceWorkspacePanel
            schoolSlug={schoolSlug}
            workspaceShortcuts={workspaceShortcuts}
          />
        </TabsContent>

        <TabsContent value="notifications">
          <NotificationPreferencesPanel
            schoolSlug={schoolSlug}
            notificationsHref={notificationsHref}
            preferences={preferences}
            onPreferencesChange={setPreferences}
          />
        </TabsContent>

        <TabsContent value="security" className="space-y-5">
          {privacySecurityHref ? (
            <Link
              href={privacySecurityHref}
              className="group flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-primary/25 bg-primary/[0.05] p-5 transition-colors hover:border-primary/45"
            >
              <div className="flex min-w-0 flex-1 items-start gap-3.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <ShieldCheck className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="font-bold text-foreground">
                    Privacy &amp; Security Center
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Manage authentication methods, migration readiness, retention controls, and SchoolDB Private Data Vault preparation.
                  </p>
                </div>
              </div>
              <span
                className={buttonVariants({
                  size: "sm",
                  variant: "outline",
                  className: "shrink-0",
                })}
              >
                Open center
                <ArrowRight className="size-4" />
              </span>
            </Link>
          ) : null}

          <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
            <div className="space-y-5">
              {securityTopSlot}
              <AccountSecurityPanel />
            </div>

            <div className="space-y-5">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <KeyRound className="size-5 text-primary" />
                    Account controls
                  </CardTitle>
                  <CardDescription>
                    Manage login switching, recovery, and sign-out for this session.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="rounded-2xl border border-border/70 bg-muted/25 p-4 text-sm leading-5 text-muted-foreground">
                    Passwords, verification methods, and account recovery are protected by your authentication provider.
                  </div>
                  <Button asChild variant="outline" className="w-full justify-start">
                    <Link href={`/${schoolSlug}/switch-account`}>
                      <Repeat2 className="size-4" />
                      Switch account or role
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="w-full justify-start">
                    <Link href="/choose-school">
                      <Building2 className="size-4" />
                      Change school
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="w-full justify-start">
                    <Link href="/account-deletion">
                      <Trash2 className="size-4" />
                      Account &amp; data deletion info
                    </Link>
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    className="w-full justify-start text-destructive hover:text-destructive"
                  >
                    <Link href={`/${schoolSlug}/logout`}>
                      <LogOut className="size-4" />
                      Sign out
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {paymentsContent ? (
          <TabsContent value="payments" className="space-y-5">
            <div className="rounded-2xl border border-border/70 bg-muted/25 px-4 py-3.5 text-sm leading-6 text-muted-foreground">
              Changes made here apply immediately to fee collection and family checkout for <span className="font-semibold text-foreground">{schoolName}</span>.
            </div>
            <div className="space-y-5">{paymentsContent}</div>
            {paymentLinks.length > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Related fee &amp; reconciliation pages
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {paymentLinks.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="group flex items-start gap-3 rounded-xl border border-border/70 bg-card p-3.5 transition-colors hover:border-primary/35 hover:bg-primary/[0.025]"
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <SettingsLinkIcon icon={item.icon} className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-1 text-sm font-semibold text-foreground">
                          <span className="truncate">{item.title}</span>
                          <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground group-hover:text-primary" />
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {item.description}
                        </span>
                      </span>
                    </Link>
                  ))}
                </CardContent>
              </Card>
            ) : null}
          </TabsContent>
        ) : null}

        {approvalsContent ? (
          <TabsContent value="approvals" className="space-y-5">
            {approvalsContent}
          </TabsContent>
        ) : null}

        {schoolHubGroups.length > 0 ? (
          <TabsContent value="school">
            <SchoolSettingsHubPanel groups={schoolHubGroups} />
          </TabsContent>
        ) : null}
      </Tabs>

      {children ? <div className="space-y-5">{children}</div> : null}
    </PageContainer>
  );
}

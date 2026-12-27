export type SettingsTabKey =
  | "profile"
  | "appearance"
  | "notifications"
  | "security"
  | "payments"
  | "approvals"
  | "school";

export type SettingsDetail = {
  label: string;
  value: string;
  copyable?: boolean;
};

export type SettingsIconKey =
  | "shield"
  | "users"
  | "school"
  | "calendar"
  | "graduation"
  | "file-check"
  | "award"
  | "bell"
  | "activity"
  | "scroll"
  | "credit-card"
  | "landmark"
  | "qr"
  | "user-round"
  | "book"
  | "wallet"
  | "clipboard"
  | "message"
  | "help"
  | "settings"
  | "smartphone"
  | "layers"
  | "sparkles"
  | "lock";

export type SettingsLinkItem = {
  title: string;
  description: string;
  href: string;
  icon: SettingsIconKey;
  badge?: string;
};

export type SettingsLinkGroup = {
  title: string;
  description: string;
  items: SettingsLinkItem[];
};

export type LinkedStudentSummary = {
  id: string;
  fullName: string;
  admissionNo: string;
  relationship: string;
  status: string;
  imageUrl: string | null;
  className: string | null;
  sectionName: string | null;
  rollNo: string | null;
  academicYearName: string | null;
};

export type StudentAcademicSummary = {
  id: string;
  admissionNo: string;
  status: string;
  className: string | null;
  sectionName: string | null;
  rollNo: string | null;
  academicYearName: string | null;
};

export type WorkspaceShortcutPage = {
  href: string;
  title: string;
  group: string;
};

export type SettingsTabDefinition = {
  key: SettingsTabKey;
  label: string;
  badgeCount?: number;
};

export type SettingsTabFlags = {
  hasPayments?: boolean;
  hasApprovals?: boolean;
  pendingApprovalCount?: number;
  hasSchoolHub?: boolean;
};

export function resolveAvailableSettingsTabs(
  flags: SettingsTabFlags = {},
): SettingsTabDefinition[] {
  const tabs: SettingsTabDefinition[] = [
    { key: "profile", label: "Profile" },
    { key: "appearance", label: "Appearance" },
    { key: "notifications", label: "Notifications" },
    { key: "security", label: "Security" },
  ];

  if (flags.hasPayments) {
    tabs.push({ key: "payments", label: "Payments" });
  }
  if (flags.hasApprovals) {
    tabs.push({
      key: "approvals",
      label: "Approvals",
      badgeCount: flags.pendingApprovalCount ?? 0,
    });
  }
  if (flags.hasSchoolHub) {
    tabs.push({ key: "school", label: "School" });
  }

  return tabs;
}

export function resolveInitialSettingsTab(
  requested: string | string[] | undefined,
  availableTabs: SettingsTabDefinition[],
): SettingsTabKey {
  const candidate = Array.isArray(requested) ? requested[0] : requested;
  if (
    candidate &&
    availableTabs.some((tab) => tab.key === candidate)
  ) {
    return candidate as SettingsTabKey;
  }
  return availableTabs[0]?.key ?? "profile";
}

export function countEnabledNotifications(values: {
  announcements: boolean;
  homework: boolean;
  attendance: boolean;
  fees: boolean;
  exams: boolean;
  leaveUpdates: boolean;
  urgent: boolean;
}) {
  return [
    values.announcements,
    values.homework,
    values.attendance,
    values.fees,
    values.exams,
    values.leaveUpdates,
    values.urgent,
  ].filter(Boolean).length;
}

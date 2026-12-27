import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  countEnabledNotifications,
  resolveAvailableSettingsTabs,
  resolveInitialSettingsTab,
} from "../src/features/settings/settings-types.ts";

test("baseline settings tabs are available for every role", () => {
  const tabs = resolveAvailableSettingsTabs();
  assert.deepEqual(
    tabs.map((tab) => tab.key),
    ["profile", "appearance", "notifications", "security"],
  );
});

test("admin flags unlock payments, approvals badge, and school hub tabs in order", () => {
  const tabs = resolveAvailableSettingsTabs({
    hasPayments: true,
    hasApprovals: true,
    pendingApprovalCount: 4,
    hasSchoolHub: true,
  });
  assert.deepEqual(
    tabs.map((tab) => tab.key),
    [
      "profile",
      "appearance",
      "notifications",
      "security",
      "payments",
      "approvals",
      "school",
    ],
  );
  assert.equal(
    tabs.find((tab) => tab.key === "approvals")?.badgeCount,
    4,
  );
});

test("requested tab falls back safely to profile when unavailable", () => {
  const selfServiceTabs = resolveAvailableSettingsTabs();
  assert.equal(resolveInitialSettingsTab("payments", selfServiceTabs), "profile");
  assert.equal(resolveInitialSettingsTab("approvals", selfServiceTabs), "profile");
  assert.equal(resolveInitialSettingsTab("school", selfServiceTabs), "profile");
  assert.equal(resolveInitialSettingsTab("notifications", selfServiceTabs), "notifications");
  assert.equal(resolveInitialSettingsTab(["security", "appearance"], selfServiceTabs), "security");
  assert.equal(resolveInitialSettingsTab(undefined, selfServiceTabs), "profile");
});

test("countEnabledNotifications accurately tallies all seven categories", () => {
  assert.equal(
    countEnabledNotifications({
      announcements: true,
      homework: true,
      attendance: true,
      fees: true,
      exams: true,
      leaveUpdates: true,
      urgent: true,
    }),
    7,
  );
  assert.equal(
    countEnabledNotifications({
      announcements: true,
      homework: false,
      attendance: false,
      fees: false,
      exams: false,
      leaveUpdates: false,
      urgent: true,
    }),
    2,
  );
  assert.equal(
    countEnabledNotifications({
      announcements: false,
      homework: false,
      attendance: false,
      fees: false,
      exams: false,
      leaveUpdates: false,
      urgent: false,
    }),
    0,
  );
});

test("settings UI uses semantic dark-mode-safe surfaces and wires both route entry points", () => {
  const files = [
    "src/features/settings/AccountSettingsPage.tsx",
    "src/features/settings/AppearanceWorkspacePanel.tsx",
    "src/features/settings/NotificationPreferencesPanel.tsx",
    "src/features/settings/SchoolSettingsHubPanel.tsx",
    "src/features/settings/StaffEmailVerification.tsx",
  ];
  for (const path of files) {
    const content = readFileSync(path, "utf8");
    assert.doesNotMatch(content, /\bbg-white\b/, `${path} must use semantic card/background colors`);
    assert.doesNotMatch(content, /\btext-slate-900\b/, `${path} must use semantic foreground colors`);
  }

  const appPage = readFileSync("src/app/[schoolSlug]/(app)/settings/page.tsx", "utf8");
  const selfServicePage = readFileSync(
    "src/app/[schoolSlug]/(self-service)/my/settings/page.tsx",
    "utf8",
  );
  assert.match(appPage, /NotificationPreferencesPanel|initialPreferences/);
  assert.match(appPage, /isMemberSchoolPathAllowed/);
  assert.match(selfServicePage, /student\?\.status === "ACTIVE"/);
  assert.match(selfServicePage, /linkedStudents/);
  assert.match(selfServicePage, /studentAcademic/);
});

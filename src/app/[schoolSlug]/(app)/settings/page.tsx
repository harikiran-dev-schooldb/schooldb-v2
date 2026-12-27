import { staffEmailDisplay } from "@/features/auth/staff-email-policy";
import { STAFF_EMAIL_ROLES } from "@/features/auth/staff-email.service";
import { defaultNotificationPreferences } from "@/features/notifications/preferences";
import { DirectUpiSettingsCard } from "@/features/online-payments/components/DirectUpiSettingsCard";
import { OnlinePaymentGatewaysCard } from "@/features/online-payments/components/OnlinePaymentGatewaysCard";
import { PartialPaymentSettingsCard } from "@/features/online-payments/components/PartialPaymentSettingsCard";
import { VirtualAccountSettingsCard } from "@/features/online-payments/components/VirtualAccountSettingsCard";
import { isCashfreeConfigured } from "@/features/online-payments/cashfree";
import { isEasebuzzConfigured } from "@/features/online-payments/easebuzz";
import { canManageSchoolPrivacy } from "@/features/privacy/privacy-policy";
import { AccountSettingsPage, type SettingsMetric } from "@/features/settings/AccountSettingsPage";
import { PendingProfileImageApprovals } from "@/features/settings/PendingProfileImageApprovals";
import { StaffEmailVerification } from "@/features/settings/StaffEmailVerification";
import {
  canReviewStudentProfileImages,
  canSubmitOwnProfileImage,
} from "@/features/settings/profile-image-policy";
import { listPendingStudentProfileImageRequests } from "@/features/settings/service";
import {
  resolveAvailableSettingsTabs,
  resolveInitialSettingsTab,
  type SettingsLinkGroup,
  type SettingsLinkItem,
} from "@/features/settings/settings-types";
import { requireCurrentTeacher, requireMembership } from "@/lib/auth";
import { isMemberSchoolPathAllowed } from "@/lib/navigation-access";
import { prisma } from "@/lib/prisma";
import { isRouteAllowed } from "@/lib/route-access";
import { publicSchoolLogoUrl } from "@/lib/school-branding";
import { isTeacherRouteAllowed } from "@/lib/teacher-access";
import { workspacePages } from "@/lib/workspace-navigation";

function displayRole(role: string, designation: string | null) {
  if (role === "SCHOOL_ADMIN" && /principal/i.test(designation ?? "")) {
    return designation ?? "Principal";
  }
  return role
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function formatMonthYear(value: Date) {
  return value.toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function emailStatusMetric(
  supportsStaffEmail: boolean,
  status: string,
  roleLabel: string,
): SettingsMetric {
  if (!supportsStaffEmail) {
    return {
      label: "Access role",
      value: roleLabel,
      detail: "Active workspace",
    };
  }
  switch (status) {
    case "VERIFIED":
      return {
        label: "Login email",
        value: "Verified",
        detail: "Email OTP enabled",
        tone: "success",
      };
    case "PENDING":
      return {
        label: "Login email",
        value: "Pending",
        detail: "Confirm on next OTP sign-in",
        tone: "warning",
      };
    case "EXISTING":
      return {
        label: "Login email",
        value: "Active",
        detail: "Existing email login",
        tone: "success",
      };
    default:
      return {
        label: "Login email",
        value: "Not set",
        detail: "Ask admin to register email",
        tone: "warning",
      };
  }
}

export default async function SettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ schoolSlug: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const [{ schoolSlug }, query] = await Promise.all([params, searchParams]);
  const membership = await requireMembership(schoolSlug);
  const canApproveImages =
    isRouteAllowed(membership.school, "students") &&
    canReviewStudentProfileImages(membership.role);
  const canManagePayments =
    isRouteAllowed(membership.school, "fees/plans") &&
    ["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(membership.role);
  const canManageGateways = membership.role === "SUPER_ADMIN";
  const canManagePrivacy = canManageSchoolPrivacy(membership);
  const supportsStaffEmail = STAFF_EMAIL_ROLES.some(
    (role) => role === membership.role,
  );
  const emailInfo = supportsStaffEmail ? staffEmailDisplay(membership) : null;

  const [teacher, pendingImageRequests, savedPrefs] = await Promise.all([
    membership.role === "TEACHER"
      ? requireCurrentTeacher(membership.schoolId)
      : Promise.resolve(null),
    canApproveImages
      ? listPendingStudentProfileImageRequests(membership.schoolId)
      : Promise.resolve([]),
    prisma.notificationPreference.findUnique({
      where: {
        schoolId_userId: {
          schoolId: membership.schoolId,
          userId: membership.userId,
        },
      },
      select: {
        announcements: true,
        homework: true,
        attendance: true,
        fees: true,
        exams: true,
        leaveUpdates: true,
        urgent: true,
      },
    }),
  ]);
  const teacherAccess = teacher;

  const roleLabel = displayRole(membership.role, membership.designation);
  const name =
    teacher?.fullName ||
    [membership.user.firstName, membership.user.lastName]
      .filter(Boolean)
      .join(" ") ||
    "SchoolDB user";
  const canUploadImage = canSubmitOwnProfileImage(membership.role);
  const schoolLogoUrl = publicSchoolLogoUrl(
    schoolSlug,
    membership.school.logo,
    membership.school.updatedAt,
  );
  const memberSince = formatMonthYear(membership.createdAt);

  function canOpen(route: string) {
    return (
      isMemberSchoolPathAllowed(
        membership.school,
        membership,
        `/${schoolSlug}/${route}`,
        schoolSlug,
      ) &&
      (membership.role !== "TEACHER" ||
        isTeacherRouteAllowed(teacherAccess, route))
    );
  }

  function makeLink(
    route: string,
    item: Omit<SettingsLinkItem, "href">,
  ): SettingsLinkItem | null {
    if (!canOpen(route)) return null;
    return { ...item, href: `/${schoolSlug}/${route}` };
  }

  const filterLinks = (items: Array<SettingsLinkItem | null>) =>
    items.filter((item): item is SettingsLinkItem => Boolean(item));

  const schoolHubGroups: SettingsLinkGroup[] = [
    {
      title: "School setup & structure",
      description:
        "Configure core school calendars, classes, admissions, and document templates.",
      items: filterLinks([
        makeLink("setup", {
          title: "Guided setup",
          description: "Review academic year, class, subject, and timetable readiness.",
          icon: "sparkles",
        }),
        makeLink("academic-year", {
          title: "Academic years",
          description: "Manage active and upcoming school years.",
          icon: "calendar",
        }),
        makeLink("admissions/settings", {
          title: "Admission settings",
          description: "Age cutoffs, numbering, public enquiry, and reminders.",
          icon: "clipboard",
        }),
        makeLink("setup/certificate-settings", {
          title: "Certificate settings",
          description: "Customize headers, signatures, and certificate templates.",
          icon: "file-check",
        }),
        makeLink("exams/grading-policy", {
          title: "Grading policy",
          description: "Configure grade scales, pass marks, and calculation rules.",
          icon: "award",
        }),
        makeLink("periods", {
          title: "School periods",
          description: "Set bell timings and daily period structure.",
          icon: "layers",
        }),
      ]),
    },
    {
      title: "Access, privacy & administration",
      description:
        "Manage staff accounts, school privacy policies, automation, and diagnostics.",
      items: filterLinks([
        canManagePrivacy
          ? {
              title: "Privacy & Security Center",
              description: "Sign-in methods, rollout controls, and Private Data Vault.",
              href: `/${schoolSlug}/privacy-security`,
              icon: "shield",
            }
          : null,
        makeLink("users", {
          title: "Users & permissions",
          description: "Invite staff, manage roles, and update login emails.",
          icon: "users",
        }),
        makeLink("schools", {
          title: "Schools directory",
          description: "Browse and manage schools on this platform.",
          icon: "school",
        }),
        makeLink("schools/route-access", {
          title: "Module & route access",
          description: "Control enabled modules and packages per school.",
          icon: "lock",
        }),
        makeLink("automations", {
          title: "Automation & alerts",
          description: "Schedule recurring reminders and workflow rules.",
          icon: "bell",
        }),
        makeLink("audit-logs", {
          title: "Activity & audit logs",
          description: "Review recorded actions across the school workspace.",
          icon: "scroll",
        }),
        makeLink("system", {
          title: "System health",
          description: "Inspect configuration status and platform diagnostics.",
          icon: "activity",
        }),
      ]),
    },
  ].filter((group) => group.items.length > 0);

  const showSchoolHub =
    ["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(membership.role) &&
    schoolHubGroups.length > 0;

  const paymentLinks = filterLinks([
    makeLink("fees/plans", {
      title: "Fee plans",
      description: "Term structures & amounts",
      icon: "wallet",
    }),
    makeLink("fees/upi-verification", {
      title: "UPI verification",
      description: "Verify direct UTR credits",
      icon: "qr",
    }),
    makeLink("fees/cashfree", {
      title: "Cashfree payments",
      description: "Orders & reconciliation",
      icon: "credit-card",
    }),
    makeLink("fees/easebuzz", {
      title: "Easebuzz payments",
      description: "Gateway settlements",
      icon: "landmark",
    }),
  ]);

  const roleQuickLinks = showSchoolHub
    ? filterLinks([
        {
          title: "Notification inbox",
          description: "View your school announcements and alerts.",
          href: `/${schoolSlug}/notification-inbox`,
          icon: "bell",
        },
        makeLink("user-guide", {
          title: "User guide",
          description: "Step-by-step walkthroughs for your role.",
          icon: "help",
        }),
      ])
    : filterLinks([
        makeLink("teacher/profile", {
          title: "My teacher profile",
          description: "Assigned classes, schedule, and payslips.",
          icon: "user-round",
        }),
        makeLink("fees/collection", {
          title: "Collect fees",
          description: "Record manual or online student fee payments.",
          icon: "wallet",
        }),
        makeLink("fees/plans", {
          title: "Fee plans",
          description: "Review active term fee structures.",
          icon: "credit-card",
        }),
        makeLink("visitors", {
          title: "Visitors & gate passes",
          description: "Check in visitors and manage entry logs.",
          icon: "clipboard",
        }),
        makeLink("queries", {
          title: "Support & parent queries",
          description: "Track and respond to family inquiries.",
          icon: "message",
        }),
        {
          title: "Notification inbox",
          description: "View your school announcements and alerts.",
          href: `/${schoolSlug}/notification-inbox`,
          icon: "bell",
        },
        makeLink("user-guide", {
          title: "User guide",
          description: "Step-by-step walkthroughs for your role.",
          icon: "help",
        }),
      ]).slice(0, 5);

  const hasPayments = canManageGateways || canManagePayments;
  const enabledPaymentRails = [
    membership.school.cashfreeEnabled,
    membership.school.easebuzzEnabled,
    membership.school.directUpiEnabled,
    membership.school.virtualAccountEnabled,
  ].filter(Boolean).length;

  const secondaryMetric: SettingsMetric = canApproveImages
    ? {
        label: "Photo approvals",
        value: `${pendingImageRequests.length} pending`,
        detail: pendingImageRequests.length
          ? "Review student photos"
          : "Queue is clear",
        tone: pendingImageRequests.length > 0 ? "warning" : "success",
      }
    : hasPayments
      ? {
          label: "Payment rails",
          value: `${enabledPaymentRails} enabled`,
          detail: "Gateways, UPI & e-Collect",
          tone: enabledPaymentRails > 0 ? "success" : "default",
        }
      : teacher
        ? {
            label: "Employee ID",
            value: teacher.employeeId,
            detail: "Staff directory record",
          }
        : {
            label: "Member since",
            value: memberSince,
            detail: membership.school.name,
          };

  const availableTabs = resolveAvailableSettingsTabs({
    hasPayments,
    hasApprovals: canApproveImages,
    pendingApprovalCount: pendingImageRequests.length,
    hasSchoolHub: showSchoolHub,
  });
  const initialTab = resolveInitialSettingsTab(query.tab, availableTabs);

  const shortcuts = workspacePages(
    membership.school,
    membership,
    teacherAccess,
  );

  const pageDescription =
    membership.role === "SUPER_ADMIN" || membership.role === "SCHOOL_ADMIN"
      ? "Manage your account, appearance, alerts, devices, payments, approvals, and school settings."
      : "Manage your profile, appearance, notifications, trusted devices, and workspace preferences.";

  return (
    <AccountSettingsPage
      schoolSlug={schoolSlug}
      schoolName={membership.school.name}
      schoolLogoUrl={schoolLogoUrl}
      name={name}
      roleLabel={roleLabel}
      designation={teacher?.designation ?? membership.designation}
      statusBadge={
        emailInfo?.emailStatus === "VERIFIED"
          ? { label: "OTP verified", variant: "success" }
          : emailInfo?.emailStatus === "PENDING"
            ? { label: "Email OTP pending", variant: "warning" }
            : null
      }
      memberSince={memberSince}
      imageUrl={teacher?.imageUrl ?? membership.user.imageUrl}
      canUploadImage={canUploadImage}
      notificationsHref={`/${schoolSlug}/notification-inbox`}
      initialPreferences={savedPrefs ?? defaultNotificationPreferences}
      initialTab={initialTab}
      pageDescription={pageDescription}
      primaryMetric={emailStatusMetric(
        supportsStaffEmail,
        emailInfo?.emailStatus ?? "NOT_REGISTERED",
        roleLabel,
      )}
      secondaryMetric={secondaryMetric}
      teacherProfileHref={
        membership.role === "TEACHER" ? `/${schoolSlug}/teacher/profile` : null
      }
      quickLinks={roleQuickLinks}
      workspaceShortcuts={{
        membershipId: membership.id,
        pages: shortcuts,
      }}
      privacySecurityHref={
        canManagePrivacy ? `/${schoolSlug}/privacy-security` : null
      }
      securityTopSlot={
        emailInfo ? (
          <StaffEmailVerification
            schoolSlug={schoolSlug}
            email={emailInfo.email}
            status={emailInfo.emailStatus}
          />
        ) : null
      }
      paymentsContent={
        hasPayments ? (
          <>
            {canManageGateways ? (
              <OnlinePaymentGatewaysCard
                schoolSlug={schoolSlug}
                initialCashfreeEnabled={membership.school.cashfreeEnabled}
                initialEasebuzzEnabled={membership.school.easebuzzEnabled}
                cashfreeConfigured={isCashfreeConfigured()}
                easebuzzConfigured={isEasebuzzConfigured()}
              />
            ) : null}
            {canManagePayments ? (
              <>
                <PartialPaymentSettingsCard
                  schoolSlug={schoolSlug}
                  initialAllowPartialTermPayments={
                    membership.school.allowPartialTermPayments
                  }
                />
                <DirectUpiSettingsCard
                  schoolSlug={schoolSlug}
                  schoolName={membership.school.name}
                  initialEnabled={membership.school.directUpiEnabled}
                  initialUpiId={membership.school.directUpiId ?? ""}
                  initialPayeeName={
                    membership.school.directUpiPayeeName ?? membership.school.name
                  }
                />
                <VirtualAccountSettingsCard
                  initialEnabled={membership.school.virtualAccountEnabled}
                  initialPrefix={membership.school.virtualAccountPrefix ?? ""}
                  initialIfsc={membership.school.virtualAccountIfsc ?? ""}
                  initialBankName={membership.school.virtualAccountBankName ?? ""}
                  initialUpiSuffix={membership.school.virtualUpiSuffix ?? ""}
                />
              </>
            ) : null}
          </>
        ) : null
      }
      paymentLinks={paymentLinks}
      approvalsContent={
        canApproveImages ? (
          <PendingProfileImageApprovals
            schoolSlug={schoolSlug}
            requests={pendingImageRequests.map((request) => ({
              id: request.id,
              studentName:
                request.student.fullName || request.student.admissionNo,
              admissionNo: request.student.admissionNo,
              submittedAt: request.createdAt.toLocaleString("en-IN", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Asia/Kolkata",
              }),
            }))}
          />
        ) : null
      }
      pendingApprovalCount={pendingImageRequests.length}
      schoolHubGroups={showSchoolHub ? schoolHubGroups : []}
      details={[
        ...(teacher
          ? [
              { label: "Employee ID", value: teacher.employeeId, copyable: true },
              {
                label: "Email",
                value: teacher.email ?? membership.user.email,
                copyable: true,
              },
              {
                label: "Phone",
                value: teacher.phone ?? membership.user.phone ?? "",
                copyable: true,
              },
            ]
          : [
              {
                label: "Account role",
                value: roleLabel,
              },
              {
                label: "Email",
                value: membership.user.email,
                copyable: true,
              },
              {
                label: "Phone",
                value: membership.user.phone ?? "",
                copyable: true,
              },
            ]),
        { label: "School", value: membership.school.name },
      ]}
    />
  );
}

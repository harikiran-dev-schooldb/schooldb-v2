import { defaultNotificationPreferences } from "@/features/notifications/preferences";
import { AccountSettingsPage, type SettingsMetric } from "@/features/settings/AccountSettingsPage";
import { hasPendingStudentProfileImageRequest } from "@/features/settings/service";
import {
  resolveAvailableSettingsTabs,
  resolveInitialSettingsTab,
  type LinkedStudentSummary,
  type SettingsLinkItem,
} from "@/features/settings/settings-types";
import { prisma } from "@/lib/prisma";
import { publicSchoolLogoUrl } from "@/lib/school-branding";
import { listAccessibleStudents } from "@/lib/student-access";

function formatMonthYear(value: Date) {
  return value.toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

export default async function SelfServiceSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ schoolSlug: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const [{ schoolSlug }, query] = await Promise.all([params, searchParams]);
  const { membership, students } = await listAccessibleStudents(schoolSlug);
  const isParent = membership.role === "PARENT";
  const student = !isParent ? students[0] : null;
  const enrollment = student?.enrollments[0] ?? null;

  const [hasPendingImageRequest, savedPrefs] = await Promise.all([
    student && student.status === "ACTIVE"
      ? hasPendingStudentProfileImageRequest(student.id)
      : Promise.resolve(false),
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

  const name =
    student?.fullName ||
    [membership.user.firstName, membership.user.lastName]
      .filter(Boolean)
      .join(" ") ||
    (isParent ? "Parent account" : "Student");

  const schoolLogoUrl = publicSchoolLogoUrl(
    schoolSlug,
    membership.school.logo,
    membership.school.updatedAt,
  );
  const memberSince = formatMonthYear(membership.createdAt);

  const linkedStudents: LinkedStudentSummary[] = isParent
    ? students.map((child) => {
        const activeEnrollment = child.enrollments[0] ?? null;
        return {
          id: child.id,
          fullName: child.fullName || child.admissionNo,
          admissionNo: child.admissionNo,
          relationship: child.relationship || "Guardian",
          status: child.status,
          imageUrl: child.imageUrl,
          className: activeEnrollment?.class.name ?? null,
          sectionName: activeEnrollment?.section.name ?? null,
          rollNo:
            activeEnrollment?.rollNo != null
              ? String(activeEnrollment.rollNo)
              : null,
          academicYearName: activeEnrollment?.academicYear.name ?? null,
        };
      })
    : [];

  const primaryMetric: SettingsMetric = isParent
    ? {
        label: "Linked students",
        value: `${students.length} ${students.length === 1 ? "child" : "children"}`,
        detail: "Connected to your account",
        tone: "success",
      }
    : {
        label: "Enrollment",
        value: enrollment
          ? `${enrollment.class.name} · ${enrollment.section.name}`
          : student?.status === "ALUMNI"
            ? "Alumni"
            : "Unassigned",
        detail: enrollment?.academicYear.name ?? membership.school.name,
        tone: enrollment ? "success" : "default",
      };

  const secondaryMetric: SettingsMetric = isParent
    ? {
        label: "Member since",
        value: memberSince,
        detail: membership.school.name,
      }
    : {
        label: "Admission no.",
        value: student?.admissionNo ?? "Not set",
        detail:
          student?.status === "ALUMNI"
            ? "Alumni record"
            : hasPendingImageRequest
              ? "Photo waiting approval"
              : "Student record",
        tone: hasPendingImageRequest ? "warning" : "default",
      };

  const quickLinks: SettingsLinkItem[] = [
    ...(isParent
      ? [
          {
            title: "Parent–teacher inbox",
            description: "Message teachers and review replies.",
            href: `/${schoolSlug}/my/messages`,
            icon: "message" as const,
          },
        ]
      : []),
    {
      title: "School calendar",
      description: "Upcoming holidays, exams, and events.",
      href: `/${schoolSlug}/my/calendar`,
      icon: "calendar",
    },
    {
      title: "Notifications",
      description: "Review recent updates from your school.",
      href: `/${schoolSlug}/my/notifications`,
      icon: "bell",
    },
    {
      title: "PWA & device settings",
      description: "Install the app and check push alerts.",
      href: `/${schoolSlug}/pwa`,
      icon: "smartphone",
    },
    {
      title: "User guide",
      description: "Learn how to use your SchoolDB portal.",
      href: `/${schoolSlug}/my/guide`,
      icon: "help",
    },
  ];

  const availableTabs = resolveAvailableSettingsTabs();
  const initialTab = resolveInitialSettingsTab(query.tab, availableTabs);

  return (
    <AccountSettingsPage
      schoolSlug={schoolSlug}
      schoolName={membership.school.name}
      schoolLogoUrl={schoolLogoUrl}
      name={name}
      roleLabel={isParent ? "Parent" : "Student"}
      statusBadge={
        !isParent && student?.status === "ALUMNI"
          ? { label: "Alumni", variant: "secondary" }
          : null
      }
      memberSince={memberSince}
      imageUrl={student?.imageUrl ?? membership.user.imageUrl}
      canUploadImage={!isParent && student?.status === "ACTIVE"}
      imageApprovalRequired={!isParent}
      hasPendingImageRequest={hasPendingImageRequest}
      notificationsHref={`/${schoolSlug}/my/notifications`}
      initialPreferences={savedPrefs ?? defaultNotificationPreferences}
      initialTab={initialTab}
      pageDescription={
        isParent
          ? "Manage your family profile, linked students, theme, notifications, and active devices."
          : "Manage your student profile, photo, theme, notifications, and active devices."
      }
      primaryMetric={primaryMetric}
      secondaryMetric={secondaryMetric}
      linkedStudents={linkedStudents}
      studentAcademic={
        student
          ? {
              id: student.id,
              admissionNo: student.admissionNo,
              status: student.status,
              className: enrollment?.class.name ?? null,
              sectionName: enrollment?.section.name ?? null,
              rollNo:
                enrollment?.rollNo != null ? String(enrollment.rollNo) : null,
              academicYearName: enrollment?.academicYear.name ?? null,
            }
          : null
      }
      quickLinks={quickLinks}
      details={[
        { label: "Full name", value: name },
        {
          label: "Account role",
          value: isParent
            ? "Parent / Guardian"
            : student?.status === "ALUMNI"
              ? "Alumni"
              : "Student",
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
        { label: "School", value: membership.school.name },
      ]}
    />
  );
}

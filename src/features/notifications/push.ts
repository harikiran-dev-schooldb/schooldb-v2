import type { Message } from "firebase-admin/messaging";

import { sendApnsPush } from "@/lib/apns";
import { firebaseMessaging } from "@/lib/firebase-admin";
import { prisma } from "@/lib/prisma";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { isRouteAllowed } from "@/lib/route-access";
import {
  isExpiredWebPushError,
  parseStoredWebPushSubscription,
  sendStandardWebPush,
  standardWebPushConfigured,
} from "@/lib/web-push";
import { mapWithConcurrency } from "./batch";
import { notificationAudienceIncludesAdmins } from "./audience";
import { notificationEnabled } from "./preferences";
import { schoolDbFirebaseMessage, SCHOOLDB_PUSH_APP } from "./routing";

type PushAnnouncement = {
  id: string;
  schoolId: string;
  title: string;
  body: string;
  category: string;
  priority: string;
  targetType: string;
  targetId: string | null;
  sourceType?: string | null;
  sourceId?: string | null;
  dedupeKey?: string | null;
};

export type PushDeliveryReportInput = {
  schoolId: string;
  announcementId?: string | null;
  initiatedByUserId?: string | null;
  kind?: "ANNOUNCEMENT" | "TEST";
  title: string;
  audienceUsers?: number;
  preferenceEnabledUsers?: number;
  eligibleDevices?: number;
  noDeviceUsers?: number;
  iosDevices?: number;
  standardWebDevices?: number;
  firebaseDevices?: number;
  accepted?: number;
  failed?: number;
  invalidDevices?: number;
  status: "ACCEPTED" | "PARTIAL" | "FAILED" | "NO_DEVICE" | "NO_AUDIENCE" | "PREFERENCES_DISABLED" | "ERROR";
};

export async function recordPushDeliveryReport(input: PushDeliveryReportInput) {
  try {
    await prisma.pushDeliveryReport.create({
      data: {
        schoolId: input.schoolId,
        announcementId: input.announcementId ?? null,
        initiatedByUserId: input.initiatedByUserId ?? null,
        kind: input.kind ?? "ANNOUNCEMENT",
        title: input.title,
        audienceUsers: input.audienceUsers ?? 0,
        preferenceEnabledUsers: input.preferenceEnabledUsers ?? 0,
        eligibleDevices: input.eligibleDevices ?? 0,
        noDeviceUsers: input.noDeviceUsers ?? 0,
        iosDevices: input.iosDevices ?? 0,
        standardWebDevices: input.standardWebDevices ?? 0,
        firebaseDevices: input.firebaseDevices ?? 0,
        accepted: input.accepted ?? 0,
        failed: input.failed ?? 0,
        invalidDevices: input.invalidDevices ?? 0,
        status: input.status,
      },
    });
  } catch (error) {
    console.error("Unable to save push delivery report", error);
  }
}

async function audienceUserIds(announcement: PushAnnouncement) {
  if (announcement.targetType === "MEMBERSHIP") {
    if (!announcement.targetId) return [];
    const membership = await prisma.membership.findFirst({ where: { id: announcement.targetId, schoolId: announcement.schoolId, isActive: true }, select: { userId: true } });
    return membership ? [membership.userId] : [];
  }
  if (announcement.targetType === "ADMISSION_STAFF") {
    if (!announcement.targetId || process.env.ADMISSION_STAFF_REMINDERS_ENABLED !== "true") return [];
    const member=await prisma.membership.findFirst({where:{id:announcement.targetId,schoolId:announcement.schoolId,isActive:true,role:{in:["SUPER_ADMIN","SCHOOL_ADMIN","RECEPTIONIST","TEACHER"]}},select:{userId:true,role:true,customPermissionsEnabled:true,permissions:true,school:{select:{routeAccessRestricted:true,allowedRoutes:true}}}});
    return member&&hasModuleAccess(member,"ADMISSIONS","VIEW")&&isRouteAllowed(member.school,"admissions")&&isRouteAllowed(member.school,"notification-inbox")?[member.userId]:[];
  }
  if (announcement.targetType === "ADMIN") {
    const memberships = await prisma.membership.findMany({
      where: {
        schoolId: announcement.schoolId,
        isActive: true,
        role: { in: ["SUPER_ADMIN", "SCHOOL_ADMIN"] },
      },
      select: { userId: true },
    });
    return memberships.map((membership) => membership.userId);
  }

  if (announcement.targetType === "SCHOOL") {
    const memberships = await prisma.membership.findMany({
      where: { schoolId: announcement.schoolId, isActive: true },
      select: { userId: true },
    });
    return memberships.map((membership) => membership.userId);
  }

  if (announcement.targetType === "TEACHER") {
    if (!announcement.targetId) return [];
    const teacher = await prisma.teacher.findFirst({
      where: {
        id: announcement.targetId,
        schoolId: announcement.schoolId,
        active: true,
      },
      select: { clerkId: true },
    });
    if (!teacher?.clerkId) return [];
    const user = await prisma.user.findUnique({
      where: { clerkUserId: teacher.clerkId },
      select: { id: true },
    });
    return user ? [user.id] : [];
  }

  if (!announcement.targetId || !["SYLLABUS","BRANCH","CLASS","SECTION","STUDENT"].includes(announcement.targetType)) return [];
  const enrollmentWhere = announcement.targetType === "SYLLABUS"
    ? { class: { branch: { syllabusId: announcement.targetId } } }
    : announcement.targetType === "BRANCH"
      ? { class: { branchId: announcement.targetId } }
      : announcement.targetType === "CLASS"
        ? { classId: announcement.targetId }
        : announcement.targetType === "SECTION"
          ? { sectionId: announcement.targetId }
          : undefined;
  const students = await prisma.student.findMany({
    where: {
      schoolId: announcement.schoolId,
      status: "ACTIVE",
      ...(announcement.targetType === "STUDENT"
        ? { id: announcement.targetId }
        : { enrollments: { some: { active: true, ...enrollmentWhere } } }),
    },
    select: {
      clerkId: true,
      parentLinks: {
        where: { schoolId: announcement.schoolId, active: true },
        select: { parentUserId: true },
      },
    },
  });
  const teacherClerkIds = announcement.targetType === "STUDENT"
    ? []
    : (await prisma.teacher.findMany({
        where: {
          schoolId: announcement.schoolId,
          active: true,
          allocations: { some: { active: true, ...enrollmentWhere } },
        },
        select: { clerkId: true },
      })).flatMap((teacher) => teacher.clerkId ? [teacher.clerkId] : []);
  const clerkIds = [
    ...students.flatMap((student) => student.clerkId ? [student.clerkId] : []),
    ...teacherClerkIds,
  ];
  const directUsers = clerkIds.length
    ? await prisma.user.findMany({
        where: { clerkUserId: { in: clerkIds } },
        select: { id: true },
      })
    : [];
  const includesAdmins = notificationAudienceIncludesAdmins(
    announcement.targetType,
    announcement.sourceType,
  );
  const adminMemberships = includesAdmins
    ? await prisma.membership.findMany({
        where: {
          schoolId: announcement.schoolId,
          isActive: true,
          role: { in: ["SUPER_ADMIN", "SCHOOL_ADMIN"] },
        },
        select: { userId: true },
      })
    : [];
  return Array.from(new Set([
    ...students.flatMap((student) => student.parentLinks.map((link) => link.parentUserId)),
    ...directUsers.map((user) => user.id),
    ...adminMemberships.map((membership) => membership.userId),
  ]));
}

export async function sendAnnouncementPush(announcement: PushAnnouncement) {
  try {
    const userIds = await audienceUserIds(announcement);
    if (userIds.length === 0) {
      await recordPushDeliveryReport({
        schoolId: announcement.schoolId,
        announcementId: announcement.id,
        title: announcement.title,
        status: "NO_AUDIENCE",
      });
      return { sent: 0, failed: 0, skipped: false };
    }

    const [preferences, school] = await Promise.all([
      prisma.notificationPreference.findMany({
        where: { schoolId: announcement.schoolId, userId: { in: userIds } },
        select: {
          userId: true,
          announcements: true,
          homework: true,
          attendance: true,
          fees: true,
          exams: true,
          leaveUpdates: true,
          urgent: true,
        },
      }),
      prisma.school.findUnique({
        where: { id: announcement.schoolId },
        select: { slug: true },
      }),
    ]);
    const preferencesByUser = new Map(preferences.map((item) => [item.userId, item]));
    const enabledUserIds = userIds.filter((userId) =>
      notificationEnabled(
        preferencesByUser.get(userId),
        announcement.category,
        announcement.priority,
      ),
    );
    const devices = enabledUserIds.length
      ? await prisma.pushDevice.findMany({
          where: {
            schoolId: announcement.schoolId,
            userId: { in: enabledUserIds },
            app: SCHOOLDB_PUSH_APP,
            enabled: true,
          },
          select: {
            id: true,
            userId: true,
            installationId: true,
            fcmToken: true,
            webPushSubscription: true,
            platform: true,
            user: { select: { clerkUserId: true } },
          },
        })
      : [];

    // Keep student and staff details inside the authenticated inbox.
    const notificationTitle = "SchoolDB update";
    const notificationBody = "Open SchoolDB to view your new notification.";
    const data: Record<string, string> = {
      announcementId: announcement.id,
      schoolId: announcement.schoolId,
      schoolSlug: school?.slug ?? "",
      title: notificationTitle,
      body: notificationBody,
      category: announcement.category,
      priority: announcement.priority,
      link: school ? `/${school.slug}/notifications/open?announcementId=${encodeURIComponent(announcement.id)}` : "/",
    };

    if (announcement.category === "HOMEWORK" && announcement.sourceType === "HOMEWORK" && announcement.sourceId) {
      data.destination = `HOMEWORK|${announcement.sourceId}`;
    }
    if (announcement.category === "EXAM" && announcement.sourceType === "EXAM" && announcement.sourceId) {
      const results = /^EXAM:[^:]+:RESULTS:(CLASS|SECTION):/.test(announcement.dedupeKey ?? "");
      data.destination = `${results ? "RESULTS" : "EXAM"}|${announcement.sourceId}`;
    }
    if (announcement.category === "LEAVE_REQUEST") {
      data.destination = announcement.sourceId
        ? `LEAVE_REQUEST|${announcement.sourceId}`
        : "LEAVE_REQUEST";
    }

    if (announcement.category === "SUPPORT" && announcement.sourceType === "SUPPORT_TICKET" && announcement.targetId) {
      data.ticketId = announcement.targetId;
    }

    let sent = 0;
    let failed = 0;
    const invalidDeviceIds: string[] = [];
    const firebaseFailureCodes = new Map<string, number>();
    const usersWithDevices = new Set(devices.map((device) => device.userId));
    const noDeviceUsers = enabledUserIds.filter((userId) => !usersWithDevices.has(userId)).length;

    const iosDevices = devices.filter((device) => device.platform === "IOS");
    if (iosDevices.length) {
      const apns = await sendApnsPush(
        iosDevices.map((device) => device.installationId),
        {
          title: notificationTitle,
          body: notificationBody,
          data,
          collapseId: `announcement-${announcement.id}`,
        },
      );
      sent += apns.sent;
      failed += apns.failed;
      const invalidTokens = new Set(apns.invalidTokens);
      invalidDeviceIds.push(
        ...iosDevices.filter((device) => invalidTokens.has(device.installationId)).map((device) => device.id),
      );
    }

    const standardWebDevices = devices.flatMap((device) => {
      if (device.platform !== "WEB") return [];
      const subscription = parseStoredWebPushSubscription(device.webPushSubscription);
      return subscription ? [{ ...device, subscription }] : [];
    });
    if (standardWebDevices.length && standardWebPushConfigured()) {
      const origin = process.env.NEXT_PUBLIC_BASE_URL || "https://schooldb.co.in";
      const link = new URL(data.link, origin).href;
      const results = await mapWithConcurrency(
        standardWebDevices,
        20,
        async (device) => {
          try {
            await sendStandardWebPush(device.subscription, {
              title: notificationTitle,
              body: notificationBody,
              link,
              tag: `announcement-${announcement.id}`,
              appBadge: 1,
              data: { ...data, recipientUserId: device.userId },
            });
            return { status: "fulfilled" as const };
          } catch (reason) {
            return { status: "rejected" as const, reason };
          }
        },
      );
      results.forEach((result, index) => {
        if (result.status === "fulfilled") {
          sent += 1;
          return;
        }
        failed += 1;
        if (isExpiredWebPushError(result.reason)) {
          invalidDeviceIds.push(standardWebDevices[index].id);
        } else {
          console.error("Standards-based Web Push delivery failed", result.reason);
        }
      });
    } else if (standardWebDevices.length) {
      failed += standardWebDevices.length;
      console.warn("Standards-based Web Push skipped: VAPID credentials are unavailable.");
    }

    const standardWebDeviceIds = new Set(standardWebDevices.map((device) => device.id));
    const firebaseDevices = devices.filter(
      (device) => device.platform !== "IOS"
        && !standardWebDeviceIds.has(device.id)
        && (device.platform !== "WEB" || Boolean(device.fcmToken)),
    );
    const messaging = firebaseMessaging();
    if (firebaseDevices.length && messaging) {
      for (let offset = 0; offset < firebaseDevices.length; offset += 500) {
        const chunk = firebaseDevices.slice(offset, offset + 500);
        const messages: Message[] = chunk.map((device) =>
          schoolDbFirebaseMessage(device, data.ticketId && device.platform === "ANDROID"
            ? { ...data, recipientClerkUserId: device.user.clerkUserId }
            : data),
        );
        const result = await messaging.sendEach(messages);
        sent += result.successCount;
        failed += result.failureCount;
        result.responses.forEach((response, index) => {
          if (response.success) return;
          const errorCode = response.error?.code ?? "messaging/unknown-error";
          firebaseFailureCodes.set(
            errorCode,
            (firebaseFailureCodes.get(errorCode) ?? 0) + 1,
          );
          if ([
            "messaging/registration-token-not-registered",
            "messaging/invalid-registration-token",
            "messaging/installation-id-not-registered",
          ].includes(errorCode)) {
            invalidDeviceIds.push(chunk[index].id);
          }
        });
      }
    } else if (firebaseDevices.length) {
      failed += firebaseDevices.length;
      console.warn("Firebase push skipped: provider credentials are unavailable.");
    }

    if (invalidDeviceIds.length > 0) {
      await prisma.pushDevice.updateMany({
        where: { id: { in: [...new Set(invalidDeviceIds)] } },
        data: { enabled: false },
      });
    }

    const status = sent > 0
      ? failed > 0 ? "PARTIAL" : "ACCEPTED"
      : failed > 0
        ? "FAILED"
        : noDeviceUsers > 0
          ? "NO_DEVICE"
          : enabledUserIds.length === 0
            ? "PREFERENCES_DISABLED"
            : "ERROR";
    await recordPushDeliveryReport({
      schoolId: announcement.schoolId,
      announcementId: announcement.id,
      title: announcement.title,
      audienceUsers: userIds.length,
      preferenceEnabledUsers: enabledUserIds.length,
      eligibleDevices: devices.length,
      noDeviceUsers,
      iosDevices: iosDevices.length,
      standardWebDevices: standardWebDevices.length,
      firebaseDevices: firebaseDevices.length,
      accepted: sent,
      failed,
      invalidDevices: new Set(invalidDeviceIds).size,
      status,
    });

    console.info("Announcement push delivery completed", {
      announcementId: announcement.id,
      audienceUsers: userIds.length,
      preferenceEnabledUsers: enabledUserIds.length,
      eligibleDevices: devices.length,
      noDeviceUsers,
      iosDevices: iosDevices.length,
      standardWebDevices: standardWebDevices.length,
      firebaseDevices: firebaseDevices.length,
      sent,
      failed,
      invalidDevices: new Set(invalidDeviceIds).size,
      firebaseFailureCodes: Object.fromEntries(firebaseFailureCodes),
    });
    return { sent, failed, noDeviceUsers, skipped: false };
  } catch (error) {
    console.error("Unable to deliver announcement push notifications", error);
    return { sent: 0, failed: 0, skipped: true };
  }
}

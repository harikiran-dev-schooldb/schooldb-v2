import { firebaseMessaging } from "@/lib/firebase-admin";
import { prisma } from "@/lib/prisma";
import { notificationDedupeKey } from "@/features/notifications/dedupe";
import { deliverAnnouncementPushDurably } from "@/features/notifications/push-queue";
import { schoolDbFirebaseMessage, SCHOOLDB_PUSH_APP, supportNotificationPriority } from "@/features/notifications/routing";
import { notificationEnabled } from "@/features/notifications/preferences";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { isRouteAllowed } from "@/lib/route-access";

const SUPPORT_APP = "SCHOOL_SUPPORT";

const INVALID_SUPPORT_REGISTRATION_CODES = new Set([
  "messaging/installation-id-not-registered",
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
]);

export async function sendSupportPush(input: {
  schoolId: string;
  userIds: string[];
  excludeUserId?: string;
  title: string;
  body: string;
  ticketId: string;
  ticketNo: string;
  eventKey: string;
  priority: string;
}) {
  const school = await prisma.school.findUnique({
    where: { id: input.schoolId },
    select: { slug: true, routeAccessRestricted: true, allowedRoutes: true },
  });
  if (!school) return;

  const dedupeKey = notificationDedupeKey.supportTicket(
    input.ticketId,
    input.eventKey,
  );
  let announcementId: string | undefined;
  try {
    const announcement = await prisma.announcement.create({
      data: {
        schoolId: input.schoolId,
        title: input.title,
        body: input.body,
        category: "SUPPORT",
        priority: supportNotificationPriority(input.priority),
        targetType: "ADMIN",
        targetId: input.ticketId,
        targetLabel: "School administrators",
        sourceType: "SUPPORT_TICKET",
        sourceId: input.ticketId,
        dedupeKey,
        createdBy: "SYSTEM",
        publishedAt: new Date(),
      },
    });
    announcementId = announcement.id;
    await deliverAnnouncementPushDurably(announcement);
  } catch (error) {
    const duplicate = error && typeof error === "object" && "code" in error && error.code === "P2002";
    if (!duplicate) throw error;
  }

  const userIds = [...new Set(input.userIds)].filter(
    (id) => id && id !== input.excludeUserId,
  );
  if (!userIds.length) return;

  const messaging = firebaseMessaging();
  if (!messaging) {
    console.warn("Support push skipped: Firebase messaging is unavailable.");
    return;
  }

  // Administrators already receive the durable SCHOOLDB announcement. Deliver
  // the ticket alert to other authorized staff on their main Android registration
  // without requiring them to register the standalone support app.
  if (isRouteAllowed(school, "queries")) {
    try {
      const members = await prisma.membership.findMany({
        where: { schoolId: input.schoolId, userId: { in: userIds }, isActive: true,
          role: { notIn: ["SUPER_ADMIN", "SCHOOL_ADMIN"] } },
        select: { userId: true, role: true, customPermissionsEnabled: true, permissions: true },
      });
      const authorizedIds = [...new Set(members.filter((member) =>
        hasModuleAccess(member, "SUPPORT", "VIEW")).map((member) => member.userId))];
      const preferences = await prisma.notificationPreference.findMany({
        where: { schoolId: input.schoolId, userId: { in: authorizedIds } },
      });
      const preferenceMap = new Map(preferences.map((p) => [p.userId, p]));
      const enabledIds = authorizedIds.filter((id) =>
        notificationEnabled(preferenceMap.get(id), "SUPPORT", input.priority));
      if (enabledIds.length) {
        const mainDevices = await prisma.pushDevice.findMany({
          where: { schoolId: input.schoolId, userId: { in: enabledIds },
            app: SCHOOLDB_PUSH_APP, platform: "ANDROID", enabled: true },
          select: { id: true, userId: true, installationId: true, fcmToken: true,
            platform: true, user: { select: { clerkUserId: true } } },
        });
        for (let offset = 0; offset < mainDevices.length; offset += 500) {
          const chunk = mainDevices.slice(offset, offset + 500);
          const result = await messaging.sendEach(chunk.map((device) =>
            schoolDbFirebaseMessage(device, {
              announcementId: announcementId ?? dedupeKey,
              category: "SUPPORT",
              type: "SUPPORT_TICKET",
              schoolSlug: school.slug,
              title: "SchoolDB update",
              body: "Open SchoolDB to view your new notification.",
              priority: supportNotificationPriority(input.priority),
              ticketId: input.ticketId,
              recipientClerkUserId: device.user.clerkUserId,
            })));
          const invalidIds = result.responses.flatMap((response, index) =>
            !response.success && INVALID_SUPPORT_REGISTRATION_CODES.has(response.error?.code ?? "")
              ? [chunk[index].id] : []);
          if (invalidIds.length) {
            await prisma.pushDevice.updateMany({
              where: { id: { in: invalidIds }, schoolId: input.schoolId, userId: { in: enabledIds } },
              data: { enabled: false },
            });
          }
        }
      }
    } catch (error) {
      // Keep legacy support delivery independent during the rollout.
      console.error("Main Android support push failed", error);
    }
  }

  const devices = await prisma.pushDevice.findMany({
    where: {
      schoolId: input.schoolId,
      userId: { in: userIds },
      app: SUPPORT_APP,
      enabled: true,
      fcmToken: { not: null },
    },
    select: { id: true, fcmToken: true },
  });
  const targets = devices.flatMap((device) =>
    device.fcmToken ? [{ id: device.id, fid: device.fcmToken }] : [],
  );
  if (!targets.length) {
    console.warn("Support push skipped: no registered support devices for recipients.");
    return;
  }

  const response = await messaging.sendEachForMulticast({
    fids: targets.map((target) => target.fid),
    data: {
      type: "SUPPORT_TICKET",
      schoolSlug: school.slug,
      title: "School Support",
      body: "A support ticket was updated. Open the app to view details.",
      ticketId: input.ticketId,
      priority: supportNotificationPriority(input.priority),
    },
    android: {
      priority: "high",
    },
  });

  const invalidIds: string[] = [];
  response.responses.forEach((result, index) => {
    if (result.success) return;

    const code = result.error?.code ?? "";
    const target = targets[index];

    if (target && INVALID_SUPPORT_REGISTRATION_CODES.has(code)) {
      invalidIds.push(target.id);
      console.warn("Support push registration is stale; disabling device.", {
        code,
        ticketId: input.ticketId,
        deviceId: target.id,
      });
      return;
    }

    console.error("Support push delivery failed", {
      code,
      ticketId: input.ticketId,
      deviceId: target?.id,
    });
  });

  if (invalidIds.length) {
    await prisma.pushDevice.updateMany({
      where: { id: { in: invalidIds } },
      data: {
        enabled: false,
        fcmToken: null,
      },
    });
  }
}

export async function supportAdminUserIds(schoolId: string) {
  const memberships = await prisma.membership.findMany({
    where: {
      schoolId,
      isActive: true,
      role: { in: ["SUPER_ADMIN", "SCHOOL_ADMIN"] },
    },
    select: { userId: true },
  });
  return memberships.map((membership) => membership.userId);
}

import { prisma } from "@/lib/prisma";

export async function findStaffAccounts(params: {
  schoolId: string;
  roles: readonly string[];
}) {
  return prisma.membership.findMany({
    where: {
      schoolId: params.schoolId,
      role: { in: [...params.roles] as never[] },
    },
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      role: true,
      designation: true,
      isActive: true,
      customPermissionsEnabled: true,
      permissions: true,
      userId: true,
      loginEmail: true,
      loginEmailManaged: true,
      loginEmailVerifiedAt: true,
      user: {
        select: {
          clerkUserId: true,
          firstName: true,
          lastName: true,
          phone: true,
          email: true,
        },
      },
    },
  });
}

export async function findEnabledPushDevicesForUsers(params: {
  schoolId: string;
  userIds: string[];
}) {
  if (params.userIds.length === 0) return [];
  return prisma.pushDevice.findMany({
    where: {
      schoolId: params.schoolId,
      userId: { in: params.userIds },
      enabled: true,
    },
    select: {
      userId: true,
      platform: true,
      appVersion: true,
      lastSeenAt: true,
    },
  });
}

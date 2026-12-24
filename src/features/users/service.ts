import { clerkClient } from "@clerk/nextjs/server";
import { STAFF_ACCOUNT_ROLES } from "./staff-account-policy";
import { findEnabledPushDevicesForUsers, findStaffAccounts } from "./repository";

async function loadClerkActivity(clerkUserIds: string[]) {
  const activity = new Map<
    string,
    { lastSignInAt: number | null; lastActiveAt: number | null }
  >();
  if (clerkUserIds.length === 0) return activity;

  try {
    const client = await clerkClient();
    for (let offset = 0; offset < clerkUserIds.length; offset += 100) {
      const batch = clerkUserIds.slice(offset, offset + 100);
      const response = await client.users.getUserList({
        userId: batch,
        limit: 100,
      });
      for (const user of response.data) {
        activity.set(user.id, {
          lastSignInAt: user.lastSignInAt,
          lastActiveAt: user.lastActiveAt,
        });
      }
    }
    return activity;
  } catch (error) {
    console.error("Unable to load Clerk activity for user analytics", error);
    return null;
  }
}

export async function getStaffUsersPageData(schoolId: string) {
  const accounts = await findStaffAccounts({
    schoolId,
    roles: STAFF_ACCOUNT_ROLES,
  });
  const userIds = accounts.map((account) => account.userId);
  const [clerkActivity, devices] = await Promise.all([
    loadClerkActivity(accounts.map((account) => account.user.clerkUserId)),
    findEnabledPushDevicesForUsers({ schoolId, userIds }),
  ]);
  return { accounts, clerkActivity, devices };
}

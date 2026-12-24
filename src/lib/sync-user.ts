import { cache } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";

import { prisma } from "./prisma";

export const syncUser = cache(async () => {
  const { userId } = await auth();

  if (!userId) return null;

  const existingUser = await prisma.user.findUnique({
    where: {
      clerkUserId: userId,
    },
    include: {
      memberships: {
        where: {
          isActive: true,
        },
        include: {
          school: true,
        },
      },
    },
  });

  if (existingUser) return existingUser;

  const clerkUser = await currentUser();

  if (!clerkUser) return null;

  const email = clerkUser.emailAddresses[0]?.emailAddress;

  if (!email) {
    throw new Error("Authenticated Clerk user has no email address");
  }

  return prisma.user.create({
    data: {
      clerkUserId: clerkUser.id,
      email,
      firstName: clerkUser.firstName,
      lastName: clerkUser.lastName,
      imageUrl: clerkUser.imageUrl,
    },
    include: {
      memberships: {
        where: {
          isActive: true,
        },
        include: {
          school: true,
        },
      },
    },
  });
});

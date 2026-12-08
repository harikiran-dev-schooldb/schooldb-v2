import "server-only";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { isPlatformOwner } from "@/lib/business-policy";

export async function requirePlatformOwner() {
  const { userId } = await auth();
  if(!userId || !isPlatformOwner(userId,process.env.SCHOOLDB_PLATFORM_OWNER_CLERK_IDS,true)) throw new ApiError(403,"Platform owner access required.");
  const user = await prisma.user.findUnique({where:{clerkUserId:userId},select:{id:true,memberships:{where:{role:"SUPER_ADMIN",isActive:true},select:{id:true},take:1}}});
  if(!isPlatformOwner(userId,process.env.SCHOOLDB_PLATFORM_OWNER_CLERK_IDS,Boolean(user?.memberships.length)) || !user) throw new ApiError(403,"Platform owner access required.");
  return user.id;
}

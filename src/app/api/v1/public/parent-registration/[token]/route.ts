import { auth, clerkClient } from "@clerk/nextjs/server";
import { z } from "zod";

import { isParentInvitationToken, parentInvitationTokenHash } from "@/features/privacy/parent-registration";
import { effectivePrivacyPolicy } from "@/features/privacy/privacy-policy";
import { apiHandler } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";

type Context = { params: Promise<{ token: string }> };
const requestSchema = z.object({ relationship: z.string().trim().min(2).max(80).optional() });

async function invitationFor(token: string) {
  if (!isParentInvitationToken(token)) return null;
  return prisma.parentRegistrationInvitation.findUnique({
    where: { tokenHash: parentInvitationTokenHash(token) },
    select: { id: true, schoolId: true, studentId: true, expiresAt: true, usedAt: true, revokedAt: true, school: { select: { name: true, slug: true, privacyPolicy: true } } },
  });
}

export async function GET(_request: Request, { params }: Context) {
  return apiHandler(async () => {
    const invitation = await invitationFor((await params).token);
    if (!invitation || invitation.revokedAt || invitation.usedAt || invitation.expiresAt <= new Date()) throw new ApiError(404, "This invitation is invalid or expired.");
    if (!effectivePrivacyPolicy(invitation.school.privacyPolicy).parentSelfRegistrationEnabled) throw new ApiError(403, "Parent self-registration is unavailable.");
    return ApiResponse.success({ schoolName: invitation.school.name, schoolSlug: invitation.school.slug, expiresAt: invitation.expiresAt });
  });
}

export async function POST(request: Request, { params }: Context) {
  return apiHandler(async () => {
    const { userId: clerkUserId } = await auth();
    if (!clerkUserId) throw new ApiError(401, "Sign in with Google or email before submitting this request.");
    const input = requestSchema.parse(await request.json());
    const invitation = await invitationFor((await params).token);
    if (!invitation || invitation.revokedAt || invitation.usedAt || invitation.expiresAt <= new Date()) throw new ApiError(404, "This invitation is invalid or expired.");
    if (!effectivePrivacyPolicy(invitation.school.privacyPolicy).parentSelfRegistrationEnabled) throw new ApiError(403, "Parent self-registration is unavailable.");

    const clerkUser = await (await clerkClient()).users.getUser(clerkUserId);
    const primaryEmail = clerkUser.emailAddresses.find((email) => email.id === clerkUser.primaryEmailAddressId && email.verification?.status === "verified")?.emailAddress.toLowerCase();
    if (!primaryEmail) throw new ApiError(400, "A verified Google or email identity is required.");

    const result = await prisma.$transaction(async (tx) => {
      const existingEmail = await tx.user.findUnique({ where: { email: primaryEmail }, select: { id: true, clerkUserId: true } });
      if (existingEmail && existingEmail.clerkUserId !== clerkUserId) throw new ApiError(409, "This email is already linked to another SchoolDB identity.");
      const user = await tx.user.upsert({
        where: { clerkUserId },
        create: { clerkUserId, email: primaryEmail, firstName: clerkUser.firstName, lastName: clerkUser.lastName },
        update: { email: primaryEmail, firstName: clerkUser.firstName, lastName: clerkUser.lastName },
      });
      const existingMembership = await tx.membership.findUnique({
        where: { userId_schoolId: { userId: user.id, schoolId: invitation.schoolId } },
        select: { role: true },
      });
      if (existingMembership && existingMembership.role !== "PARENT") {
        throw new ApiError(409, "This account already has a non-parent role in this school and cannot be converted via parent registration.");
      }
      await tx.membership.upsert({
        where: { userId_schoolId: { userId: user.id, schoolId: invitation.schoolId } },
        create: { userId: user.id, schoolId: invitation.schoolId, role: "PARENT", isActive: false },
        update: {},
      });
      const claimed = await tx.parentRegistrationInvitation.updateMany({
        where: { id: invitation.id, schoolId: invitation.schoolId, usedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      });
      if (claimed.count !== 1) throw new ApiError(409, "This invitation has already been used.");
      return tx.parentRegistrationRequest.create({
        data: { schoolId: invitation.schoolId, invitationId: invitation.id, studentId: invitation.studentId, parentUserId: user.id, relationship: input.relationship },
        select: { id: true, status: true, requestedAt: true },
      });
    });
    return ApiResponse.success(result, "Registration request submitted for school approval.", 201);
  });
}

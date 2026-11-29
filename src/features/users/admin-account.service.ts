import { randomUUID } from "node:crypto";
import { z } from "zod";
import { registeredEmailInput, staffEmailDisplay } from "@/features/auth/staff-email-policy";
import { assertStaffEmailAvailable, setStaffLoginEmail } from "@/features/auth/staff-email.service";
import type { AuditActor } from "@/lib/audit";

import { provisionStaffLogin } from "@/features/auth/account-provisioning";
import { normalizeIndianMobile } from "@/features/auth/otp";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

export const adminAccountInput = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: registeredEmailInput,
  phone: z
    .string()
    .trim()
    .refine(
      (value) => Boolean(normalizeIndianMobile(value)),
      "Enter a valid Indian mobile number.",
    ),
  role: z.enum(["SUPER_ADMIN", "SCHOOL_ADMIN"]),
  designation: z
    .enum(["School Administrator", "Principal", "Vice Principal"])
    .nullish(),
  isActive: z.boolean(),
});

const adminRoles = ["SUPER_ADMIN", "SCHOOL_ADMIN"] as const;
const staffRoles = [
  "SUPER_ADMIN",
  "SCHOOL_ADMIN",
  "TEACHER",
  "ACCOUNTANT",
  "RECEPTIONIST",
] as const;

export async function listAdminAccounts(schoolId: string) {
  const memberships = await prisma.membership.findMany({
    where: { schoolId, role: { in: [...adminRoles] } },
    orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
    select: {
      id: true,
      userId: true,
      role: true,
      designation: true,
      isActive: true,
      loginEmail:true, loginEmailManaged:true, loginEmailVerifiedAt:true,
      user: { select: { firstName: true, lastName: true, phone: true, email:true } },
    },
  });
  return memberships.map((membership) => ({
    id: membership.id,
    userId: membership.userId,
    fullName: [membership.user.firstName, membership.user.lastName]
      .filter(Boolean)
      .join(" "),
    phone: membership.user.phone ?? "",
    ...staffEmailDisplay(membership),
    role: membership.role,
    designation: membership.designation ?? "",
    isActive: membership.isActive,
  }));
}

async function assertPhoneAvailable(
  schoolId: string,
  phone: string,
  excludeMembershipId?: string,
) {
  const digits = normalizeIndianMobile(phone)!;
  const duplicate = await prisma.membership.findFirst({
    where: {
      schoolId,
      ...(excludeMembershipId ? { id: { not: excludeMembershipId } } : {}),
      role: { in: [...staffRoles] },
      user: { phone: { endsWith: digits } },
    },
    select: { id: true },
  });
  if (duplicate)
    throw new ApiError(
      409,
      "Another staff account already uses this mobile number in this school.",
    );
}

export async function createAdminAccount(
  schoolId: string,
  schoolSlug: string,
  value: unknown,
  auditActor?: AuditActor,
) {
  const input = adminAccountInput.parse(value);
  await assertPhoneAvailable(schoolId, input.phone);
  await assertStaffEmailAvailable(schoolId,input.email);
  const user = await provisionStaffLogin({
    schoolId,
    schoolSlug,
    displayName: input.fullName,
    phone: input.phone,
    email: input.email,
    role: input.role,
    externalId: `schooldb:${schoolId}:admin:${randomUUID()}`,
    designation:
      input.role === "SUPER_ADMIN"
        ? "Super Administrator"
        : input.designation ?? "School Administrator",
    isActive: input.isActive,
  });
  const membership = await prisma.membership.findUniqueOrThrow({
    where: { userId_schoolId: { userId: user.id, schoolId } },
    select: { id: true },
  });
  if(auditActor) await setStaffLoginEmail(auditActor,membership.id,input.email);
  return membership;
}

export async function updateAdminAccount(
  schoolId: string,
  schoolSlug: string,
  actorUserId: string,
  membershipId: string,
  value: unknown,
  auditActor?: AuditActor,
) {
  const input = adminAccountInput.parse(value);
  const current = await prisma.membership.findFirst({
    where: { id: membershipId, schoolId, role: { in: [...adminRoles] } },
    select: { id: true, userId: true, user: { select: { clerkUserId: true } } },
  });
  if (!current) throw new ApiError(404, "Administrator account not found.");
  if (current.userId === actorUserId)
    throw new ApiError(
      400,
      "You cannot edit your own administrator access here.",
    );
  await assertPhoneAvailable(schoolId, input.phone, membershipId);
  await assertStaffEmailAvailable(schoolId,input.email,membershipId);
  await provisionStaffLogin({
    schoolId,
    schoolSlug,
    displayName: input.fullName,
    phone: input.phone,
    email: input.email,
    role: input.role,
    designation:
      input.role === "SUPER_ADMIN"
        ? "Super Administrator"
        : input.designation ?? "School Administrator",
    existingClerkUserId: current.user.clerkUserId,
    isActive: input.isActive,
  });
  if(auditActor) await setStaffLoginEmail(auditActor,membershipId,input.email);
  return { id: membershipId };
}

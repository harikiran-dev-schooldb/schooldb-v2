import { z } from "zod";
import { registeredEmailInput } from "@/features/auth/staff-email-policy";
import { assertStaffEmailAvailable, setStaffLoginEmail } from "@/features/auth/staff-email.service";
import type { AuditActor } from "@/lib/audit";

import { provisionStaffLogin } from "@/features/auth/account-provisioning";
import { normalizeIndianMobile } from "@/features/auth/otp";
import { STAFF_ACCOUNT_ROLES } from "@/features/users/staff-account-policy";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { isAdmissionsSupportWorkspace } from "@/lib/route-access";
import { hasModuleAccess, normalizeStaffPermissions } from "@/lib/staff-permissions";
import { revokeStaffAuthorizations } from "@/lib/authorization/revocation";
import { isPrincipalDesignation } from "@/features/privacy/privacy-policy";

const presetSchema = z.enum([
  "SCHOOL_ADMIN",
  "PRINCIPAL",
  "VICE_PRINCIPAL",
  "ACCOUNTANT",
  "RECEPTIONIST",
  "ADMISSIONS_OFFICER",
]);

const editableRoleSchema = z.enum([
  "SCHOOL_ADMIN",
  "TEACHER",
  "ACCOUNTANT",
  "RECEPTIONIST",
]);

export const createStaffAccountSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: registeredEmailInput,
  phone: z
    .string()
    .trim()
    .refine(
      (value) => Boolean(normalizeIndianMobile(value)),
      "Enter a valid Indian mobile number.",
    ),
  preset: presetSchema,
});

export const updateStaffAccountSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: registeredEmailInput,
  phone: z
    .string()
    .trim()
    .refine(
      (value) => Boolean(normalizeIndianMobile(value)),
      "Enter a valid Indian mobile number.",
    ),
  designation: z.string().trim().min(2).max(100),
  role: editableRoleSchema,
  active: z.boolean(),
});

const presetAccess = {
  SCHOOL_ADMIN: { role: "SCHOOL_ADMIN", designation: "School Administrator" },
  PRINCIPAL: { role: "SCHOOL_ADMIN", designation: "Principal" },
  VICE_PRINCIPAL: { role: "SCHOOL_ADMIN", designation: "Vice Principal" },
  ACCOUNTANT: { role: "ACCOUNTANT", designation: "Accountant" },
  RECEPTIONIST: { role: "RECEPTIONIST", designation: "Receptionist" },
  ADMISSIONS_OFFICER: { role: "RECEPTIONIST", designation: "Admissions Officer" },
} as const;

async function assertPhoneAvailable(
  schoolId: string,
  phone: string,
  excludeMembershipId?: string,
) {
  const digits = normalizeIndianMobile(phone);
  if (!digits) throw new ApiError(400, "Enter a valid Indian mobile number.");

  const duplicate = await prisma.membership.findFirst({
    where: {
      schoolId,
      ...(excludeMembershipId ? { id: { not: excludeMembershipId } } : {}),
      role: { in: [...STAFF_ACCOUNT_ROLES] },
      user: { phone: { endsWith: digits } },
    },
    select: { id: true },
  });

  if (duplicate) {
    throw new ApiError(
      409,
      "Another staff account already uses this mobile number in this school.",
    );
  }

  return digits;
}

export async function createStaffAccount(
  schoolId: string,
  schoolSlug: string,
  actorRole: string,
  value: unknown,
  auditActor?: AuditActor,
) {
  const input = createStaffAccountSchema.parse(value);
  if (input.email && !["SUPER_ADMIN","SCHOOL_ADMIN"].includes(actorRole)) throw new ApiError(403,"Administrator required to register login email.");
  const access = presetAccess[input.preset];
  if (isPrincipalDesignation(access.designation)) {
    const administrators = await prisma.membership.findMany({
      where: { schoolId, isActive: true, role: "SCHOOL_ADMIN" },
      select: { designation: true },
    });
    if (administrators.some((membership) => isPrincipalDesignation(membership.designation))) {
      throw new ApiError(409, "This school already has a Principal. Transfer Principal ownership instead of creating another.");
    }
  }
  if(input.preset==="ADMISSIONS_OFFICER"){
    const school=await prisma.school.findUnique({where:{id:schoolId},select:{routeAccessRestricted:true,allowedRoutes:true}});
    if(!school||!isAdmissionsSupportWorkspace(school))throw new ApiError(400,"Admissions Officer preset requires the Admissions or Admissions + Support package.");
  }

  if (actorRole !== "SUPER_ADMIN" && access.role === "SCHOOL_ADMIN") {
    throw new ApiError(
      403,
      "Only a super administrator can create school administrators or principals.",
    );
  }

  const allowSharedDemoPhone = schoolSlug === "demo" && actorRole === "SUPER_ADMIN";
  if (!allowSharedDemoPhone) {
    await assertPhoneAvailable(schoolId, input.phone);
  }

  await assertStaffEmailAvailable(schoolId, input.email);
  const user = await provisionStaffLogin({
    schoolId,
    schoolSlug,
    displayName: input.fullName,
    phone: input.phone,
    email: input.email,
    role: access.role,
    designation: access.designation,
  });
  if (auditActor && input.email !== undefined) {
    const membership = await prisma.membership.findUniqueOrThrow({where:{userId_schoolId:{userId:user.id,schoolId}},select:{id:true}});
    await setStaffLoginEmail(auditActor,membership.id,input.email);
  }
  return user;
}

export async function updateStaffAccount(
  schoolId: string,
  schoolSlug: string,
  membershipId: string,
  actorUserId: string,
  actorRole: string,
  value: unknown,
  auditActor?: AuditActor,
) {
  if (actorRole !== "SUPER_ADMIN") {
    throw new ApiError(403, "Only a super administrator can edit staff users.");
  }

  const input = updateStaffAccountSchema.parse(value);
  if (isPrincipalDesignation(input.designation) && input.role !== "SCHOOL_ADMIN") {
    throw new ApiError(400, "The Principal designation requires the School Administrator role.");
  }
  const account = await prisma.membership.findFirst({
    where: {
      id: membershipId,
      schoolId,
      role: { in: [...STAFF_ACCOUNT_ROLES] },
    },
    select: {
      id: true,
      userId: true,
      role: true,
      isActive: true,
      isPrivacyAuthority: true,
      user: {
        select: {
          clerkUserId: true,
        },
      },
    },
  });

  if (!account) throw new ApiError(404, "Staff account not found.");
  if (account.isPrivacyAuthority && (!input.active || input.role !== "SCHOOL_ADMIN")) {
    throw new ApiError(
      409,
      "Transfer Privacy Authority via Principal succession or recovery governance before disabling or changing the role of this account.",
    );
  }
  if (isPrincipalDesignation(input.designation)) {
    const administrators = await prisma.membership.findMany({
      where: { schoolId, id: { not: membershipId }, isActive: true, role: "SCHOOL_ADMIN" },
      select: { designation: true },
    });
    if (administrators.some((membership) => isPrincipalDesignation(membership.designation))) {
      throw new ApiError(409, "Transfer or remove the current Principal designation before assigning a new Principal.");
    }
  }
  if (account.userId === actorUserId) {
    throw new ApiError(400, "You cannot edit your own account here.");
  }
  if (account.role === "SUPER_ADMIN") {
    throw new ApiError(403, "Super administrator accounts are protected.");
  }

  if (account.role === "TEACHER" && input.role !== "TEACHER") {
    throw new ApiError(
      400,
      "Teacher accounts must remain Teacher because they are linked to teacher records.",
    );
  }

  if (account.role !== "TEACHER" && input.role === "TEACHER") {
    throw new ApiError(
      400,
      "Create teacher accounts from the Teachers page so academic links remain intact.",
    );
  }

  const normalizedPhone = await assertPhoneAvailable(
    schoolId,
    input.phone,
    membershipId,
  );

  await assertStaffEmailAvailable(schoolId, input.email, membershipId);
  await provisionStaffLogin({
    schoolId,
    schoolSlug,
    displayName: input.fullName,
    phone: normalizedPhone,
    email: input.email,
    role: input.role,
    designation: input.designation,
    existingClerkUserId: account.user.clerkUserId,
    isActive: input.active,
  });

  if (account.role === "TEACHER") {
    await prisma.teacher.updateMany({
      where: {
        schoolId,
        clerkId: account.user.clerkUserId,
      },
      data: {
        fullName: input.fullName,
        phone: normalizedPhone,
        designation: input.designation,
      },
    });
  }

  const deactivated = account.isActive && !input.active;
  const roleChanged = account.role !== input.role;
  if (deactivated || roleChanged) {
    await prisma.$transaction(async (tx) => {
      await revokeStaffAuthorizations(tx, {
        schoolId,
        targetMembershipId: account.id,
        targetUserId: account.userId,
        reason: deactivated ? "STAFF_DEACTIVATED" : "ROLE_CHANGED",
        actor: auditActor ?? {
          schoolId,
          userId: actorUserId,
          role: actorRole,
          user: {},
        },
        revokePrivacyAuthority: false,
      });
    });
  }

  if (auditActor) await setStaffLoginEmail(auditActor, account.id, input.email);
  return { id: account.id };
}

export async function setStaffAccountActive(
  schoolId: string,
  membershipId: string,
  actorUserId: string,
  actorRole: string,
  active: boolean,
  auditActor?: AuditActor,
) {
  const account = await prisma.membership.findFirst({
    where: {
      id: membershipId,
      schoolId,
      role: { in: [...STAFF_ACCOUNT_ROLES] },
    },
    select: { id: true, userId: true, role: true, isPrivacyAuthority: true },
  });

  if (!account) throw new ApiError(404, "Staff account not found.");
  if (account.userId === actorUserId) {
    throw new ApiError(400, "You cannot disable your own account.");
  }
  if (account.role === "SUPER_ADMIN") {
    throw new ApiError(
      403,
      "Super administrator access cannot be changed here.",
    );
  }
  if (actorRole !== "SUPER_ADMIN" && account.role === "SCHOOL_ADMIN") {
    throw new ApiError(
      403,
      "Only a super administrator can manage school administrators.",
    );
  }
  if (!active && account.isPrivacyAuthority) {
    throw new ApiError(
      409,
      "Transfer Privacy Authority via Principal succession or recovery governance before disabling this account.",
    );
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.membership.update({
      where: { id: account.id },
      data: {
        isActive: active,
        authorizationVersion: { increment: 1 },
      },
    });
    if (!active) {
      await revokeStaffAuthorizations(tx, {
        schoolId,
        targetMembershipId: account.id,
        targetUserId: account.userId,
        reason: "STAFF_DEACTIVATED",
        actor: auditActor ?? {
          schoolId,
          userId: actorUserId,
          role: actorRole,
          user: {},
        },
        revokePrivacyAuthority: false,
      });
    }
    return updated;
  });
}

export async function setStaffPermissions(
  schoolId: string,
  membershipId: string,
  actorUserId: string,
  actorRole: string,
  value: unknown,
  auditActor?: AuditActor,
) {
  const input = z
    .object({
      customPermissionsEnabled: z.boolean(),
      permissions: z.array(z.string()).max(50),
    })
    .parse(value);

  const account = await prisma.membership.findFirst({
    where: { id: membershipId, schoolId, role: { in: [...STAFF_ACCOUNT_ROLES] } },
    select: {
      id: true,
      userId: true,
      role: true,
      customPermissionsEnabled: true,
      permissions: true,
    },
  });

  if (!account) throw new ApiError(404, "Staff account not found.");
  if (account.userId === actorUserId) {
    throw new ApiError(400, "You cannot change your own permissions.");
  }
  if (["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(account.role)) {
    throw new ApiError(403, "Administrator permissions are protected.");
  }
  if (!["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(actorRole)) {
    throw new ApiError(403, "Only an administrator can delegate permissions.");
  }

  const permissions = input.customPermissionsEnabled
    ? normalizeStaffPermissions(input.permissions)
    : [];

  return prisma.$transaction(async (tx) => {
    const updated = await tx.membership.update({
      where: { id: account.id },
      data: {
        customPermissionsEnabled: input.customPermissionsEnabled,
        permissions,
        authorizationVersion: { increment: 1 },
      },
      select: {
        id: true,
        customPermissionsEnabled: true,
        permissions: true,
      },
    });
    const hadStudentsView = hasModuleAccess(account, "STUDENTS", "VIEW");
    const hasStudentsView = hasModuleAccess(
      { role: account.role, customPermissionsEnabled: input.customPermissionsEnabled, permissions },
      "STUDENTS",
      "VIEW",
    );
    const reducedCustomPermissions =
      account.customPermissionsEnabled &&
      input.customPermissionsEnabled &&
      account.permissions.some((prev) => !permissions.includes(prev));
    await revokeStaffAuthorizations(tx, {
      schoolId,
      targetMembershipId: account.id,
      targetUserId: account.userId,
      reason: "PERMISSIONS_CHANGED",
      actor: auditActor ?? {
        schoolId,
        userId: actorUserId,
        role: actorRole,
        user: {},
      },
      revokeContactGrants: (hadStudentsView && !hasStudentsView) || reducedCustomPermissions,
      expireSensitiveSessions: false,
      revokeVaultDevices: false,
      revokePrivacyAuthority: false,
    });
    return updated;
  });
}

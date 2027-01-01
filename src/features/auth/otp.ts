import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

import { Prisma } from "@/generated/prisma/client";
import { normalizeIndianMobile } from "@/features/auth/otp-identifiers";
import { prisma } from "@/lib/prisma";
import { registeredPhoneSql } from "@/features/privacy/server-contact-sql";

export {
  emailHash,
  normalizeIndianMobile,
  normalizeLoginEmail,
  phoneHash,
} from "@/features/auth/otp-identifiers";

export const OTP_EXPIRY_MS = 5 * 60 * 1000;
export const OTP_RESEND_MS = 30 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

export function otpHash(schoolId: string, phone: string, code: string) {
  const secret = process.env.CLERK_SECRET_KEY;
  if (!secret) throw new Error("Authentication is not configured");
  return createHmac("sha256", secret).update(`${schoolId}:${phone}:${code}`).digest("hex");
}

export function otpMatches(expectedHash: string, actualHash: string) {
  const expected = Buffer.from(expectedHash, "hex");
  const actual = Buffer.from(actualHash, "hex");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function generateOtp() {
  return randomInt(100000, 1_000_000).toString();
}

type StudentPhoneMatch = {
  studentId: string;
  clerkId: string | null;
};

const STAFF_ROLES = [
  "SUPER_ADMIN",
  "SCHOOL_ADMIN",
  "TEACHER",
  "ACCOUNTANT",
  "RECEPTIONIST",
] as const;

export type OtpAccount = {
  id: string;
  clerkUserId: string;
  role: string;
  name: string;
  detail: string;
};

type UserIdRow = { id: string };

export async function resolveOtpAccounts(schoolId: string, phone: string) {
  const staffUserIds = await prisma.$queryRaw<UserIdRow[]>(Prisma.sql`
    SELECT DISTINCT u.id
    FROM "User" u
    INNER JOIN "Membership" m ON m."userId" = u.id
    WHERE m."schoolId" = ${schoolId}
      AND m."isActive" = true
      AND m.role::text IN (${Prisma.join(STAFF_ROLES)})
      AND ${registeredPhoneSql(Prisma.sql`u.phone`, "User", "phone", phone)}
  `);

  const matches = await prisma.$queryRaw<StudentPhoneMatch[]>(Prisma.sql`
    SELECT
      s.id AS "studentId",
      s."clerkId" AS "clerkId"
    FROM "Student" s
    WHERE s."schoolId" = ${schoolId}
      AND s.status = 'ACTIVE'
      AND (
        ${registeredPhoneSql(Prisma.sql`s.phone`, "Student", "phone", phone)}
        OR ${registeredPhoneSql(Prisma.sql`s."fatherPhone"`, "Student", "fatherPhone", phone)}
        OR ${registeredPhoneSql(Prisma.sql`s."motherPhone"`, "Student", "motherPhone", phone)}
        OR ${registeredPhoneSql(Prisma.sql`s."guardianPhone"`, "Student", "guardianPhone", phone)}
      )
  `);

  // Student login provisioning may intentionally use the student's own,
  // guardian's, father's, or mother's number. Every matched student account
  // must therefore remain selectable for the number that provisioned it.
  const studentClerkIds = [...new Set(matches.flatMap((match) => match.clerkId ? [match.clerkId] : []))];
  const studentUsers = studentClerkIds.length > 0
    ? (await prisma.user.findMany({
      where: {
        clerkUserId: { in: studentClerkIds },
        memberships: { some: { schoolId, isActive: true, role: "STUDENT" } },
      },
      select: { id: true, clerkUserId: true, phone: true },
    })).filter((user) => normalizeIndianMobile(user.phone || "") === phone)
    : [];

  const parentLinks = matches.length > 0 ? await prisma.parentStudentLink.findMany({
    where: {
      schoolId,
      studentId: { in: matches.map((match) => match.studentId) },
      active: true,
      parentUser: { memberships: { some: { schoolId, isActive: true, role: "PARENT" } } },
    },
    select: { parentUserId: true },
  }) : [];

  const candidateIds = [...new Set([
    ...staffUserIds.map((user) => user.id),
    ...studentUsers.map((user) => user.id),
    ...parentLinks.map((link) => link.parentUserId),
  ])];

  if (candidateIds.length === 0) return [];

  const users = await prisma.user.findMany({
    where: { id: { in: candidateIds } },
    select: {
      id: true,
      clerkUserId: true,
      firstName: true,
      lastName: true,
      memberships: {
        where: { schoolId, isActive: true },
        select: { role: true },
        take: 1,
      },
    },
  });

  const matchedStudentClerkIds = studentUsers.map((user) => user.clerkUserId);
  const studentProfiles = matchedStudentClerkIds.length > 0
    ? await prisma.student.findMany({
        where: { schoolId, status: "ACTIVE", clerkId: { in: matchedStudentClerkIds } },
        select: { clerkId: true, fullName: true, admissionNo: true },
      })
    : [];
  const studentsByClerkId = new Map(
    studentProfiles.filter((student) => student.clerkId).map((student) => [student.clerkId!, student]),
  );

  return users.flatMap<OtpAccount>((user) => {
    const membership = user.memberships[0];
    if (!membership) return [];
    const student = membership.role === "STUDENT" ? studentsByClerkId.get(user.clerkUserId) : undefined;
    const userName = [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
    return [{
      id: user.id,
      clerkUserId: user.clerkUserId,
      role: membership.role,
      name: student?.fullName || userName || "SchoolDB user",
      detail: student ? `Admission ${student.admissionNo}` : membership.role.replaceAll("_", " ").toLowerCase(),
    }];
  });
}

export async function resolveEmailOtpAccounts(schoolId: string, email: string) {
  const staffUsers = await prisma.user.findMany({
    where: {
      memberships: {
        some: {
          schoolId,
          isActive: true,
          role: { in: [...STAFF_ROLES] },
          OR: [
            { loginEmailManaged: true, loginEmail: email },
            { loginEmailManaged: false, user: { email: { equals: email, mode: "insensitive" } } },
          ],
        },
      },
    },
    select: { id: true },
  });

  // Managed teacher identities keep an internal Clerk email so a contact
  // shared with an administrator can still reach both roles in SchoolDB.
  const matchingTeachers = await prisma.teacher.findMany({
    where: {
      schoolId,
      active: true,
      clerkId: { not: null },
      email: { equals: email, mode: "insensitive" },
    },
    select: { clerkId: true },
  });
  const teacherClerkIds = matchingTeachers.flatMap((teacher) => teacher.clerkId ? [teacher.clerkId] : []);
  const teacherUsers = teacherClerkIds.length
    ? await prisma.user.findMany({
        where: {
          clerkUserId: { in: teacherClerkIds },
          memberships: { some: { schoolId, isActive: true, role: "TEACHER" } },
        },
        select: { id: true },
      })
    : [];

  const matchingStudents = await prisma.student.findMany({
    where: {
      schoolId,
      status: "ACTIVE",
      clerkId: { not: null },
      OR: [
        { email: { equals: email, mode: "insensitive" } },
        { fatherEmail: { equals: email, mode: "insensitive" } },
        { motherEmail: { equals: email, mode: "insensitive" } },
      ],
    },
    select: {
      id: true,
      clerkId: true,
      fullName: true,
      admissionNo: true,
    },
  });

  const studentClerkIds = matchingStudents.flatMap((student) =>
    student.clerkId ? [student.clerkId] : [],
  );
  const studentUsers = studentClerkIds.length
    ? await prisma.user.findMany({
        where: {
          clerkUserId: { in: studentClerkIds },
          memberships: {
            some: { schoolId, isActive: true, role: "STUDENT" },
          },
        },
        select: { id: true, clerkUserId: true },
      })
    : [];

  const parentLinks = matchingStudents.length
    ? await prisma.parentStudentLink.findMany({
        where: {
          schoolId,
          studentId: { in: matchingStudents.map((student) => student.id) },
          active: true,
          parentUser: {
            memberships: {
              some: { schoolId, isActive: true, role: "PARENT" },
            },
          },
        },
        select: { parentUserId: true },
      })
    : [];

  const candidateIds = [
    ...new Set([
      ...staffUsers.map((user) => user.id),
      ...teacherUsers.map((user) => user.id),
      ...studentUsers.map((user) => user.id),
      ...parentLinks.map((link) => link.parentUserId),
    ]),
  ];
  if (!candidateIds.length) return [];

  const users = await prisma.user.findMany({
    where: { id: { in: candidateIds } },
    select: {
      id: true,
      clerkUserId: true,
      firstName: true,
      lastName: true,
      memberships: {
        where: { schoolId, isActive: true },
        select: { role: true },
        take: 1,
      },
    },
  });
  const studentsByClerkId = new Map(
    matchingStudents
      .filter((student) => student.clerkId)
      .map((student) => [student.clerkId!, student]),
  );

  return users.flatMap<OtpAccount>((user) => {
    const membership = user.memberships[0];
    if (!membership) return [];
    const student =
      membership.role === "STUDENT"
        ? studentsByClerkId.get(user.clerkUserId)
        : undefined;
    const userName = [user.firstName, user.lastName]
      .filter(Boolean)
      .join(" ")
      .trim();
    return [
      {
        id: user.id,
        clerkUserId: user.clerkUserId,
        role: membership.role,
        name: student?.fullName || userName || "SchoolDB user",
        detail: student
          ? `Admission ${student.admissionNo}`
          : membership.role.replaceAll("_", " ").toLowerCase(),
      },
    ];
  });
}

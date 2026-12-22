import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { assertStaffEmailAvailable, setStaffLoginEmail } from "@/features/auth/staff-email.service";
import { staffEmailDisplay, teacherEmailNeedsRegistration } from "@/features/auth/staff-email-policy";
import type { AuditActor } from "@/lib/audit";
import { teacherRepository } from "../repositories/teacher.repository";
import {
  TeacherFormOutput,
} from "../schemas/teacher.schema";

import { ListQuery } from "@/types/query";
import { safelyProvisionTeacherLogin } from "@/features/auth/account-provisioning";

function teacherUsername(employeeId: string) {
  return `TCH_${employeeId.trim()}`;
}

export const teacherService = {
  async list(
    schoolId: string,
    query: ListQuery
  ) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 25;

    const where = {
      schoolId,

      ...(query.search && {
        OR: [
          {
            employeeId: {
              contains: query.search,
              mode: "insensitive" as const,
            },
          },
          {
            fullName: {
              contains: query.search,
              mode: "insensitive" as const,
            },
          },
          {
            phone: {
              contains: query.search,
              mode: "insensitive" as const,
            },
          },
          {
            email: {
              contains: query.search,
              mode: "insensitive" as const,
            },
          },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      teacherRepository.list(where, {
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),

      teacherRepository.count(where),
    ]);

    return {
      data,

      total,

      page,

      pageSize,

      totalPages: Math.ceil(total / pageSize),
    };
  },

  async create(
    schoolId: string,
    input: TeacherFormOutput,
    actor?: AuditActor,
    deferLogin = false,
  ) {
    const exists =
      await teacherRepository.findByEmployeeId(
        schoolId,
        input.employeeId
      );

    if (exists) {
      throw new Error(
        "Employee ID already exists."
      );
    }

    if(actor && input.email && !["SUPER_ADMIN","SCHOOL_ADMIN"].includes(actor.role)) throw new ApiError(403,"Administrator required to register login email.");
    if(actor) await assertStaffEmailAvailable(schoolId,input.email);
    const teacher = await prisma.$transaction(async (tx) => {
      const created = await teacherRepository.create({
      employeeId: input.employeeId,

      username: teacherUsername(input.employeeId),

      fullName: input.fullName,

      gender: input.gender,

      dob: input.dob
        ? new Date(input.dob)
        : null,

      joiningDate: input.joiningDate
        ? new Date(input.joiningDate)
        : null,

      phone:
        input.phone === ""
          ? null
          : input.phone,

      email:
        input.email === ""
          ? null
          : input.email,

      qualification:
        input.qualification === ""
          ? null
          : input.qualification,

      designation:
        input.designation === ""
          ? null
          : input.designation,

      active: input.active,

      studentDetailsAccess: input.studentDetailsAccess,
      feeAccess: input.feeAccess,
      resultAccess: input.resultAccess,
      timetableAccess: input.timetableAccess,
      attendanceAccess: input.attendanceAccess,
      homeworkAccess: input.homeworkAccess,
      examAccess: input.examAccess,
      marksEntryAccess: input.marksEntryAccess,

      school: {
        connect: {
          id: schoolId,
        },
      },
      }, tx);
      if (deferLogin) await tx.accountProvisionJob.create({ data: { schoolId, kind: "TEACHER", subjectId: created.id, requestedByUserId: actor?.userId } });
      return created;
    });

    if (deferLogin) return { ...teacher, loginAccess: { status: "SKIPPED" as const, accounts: [], message: "Login provisioning queued." } };
    const loginAccess = await safelyProvisionTeacherLogin(teacher.id, schoolId);
    if(actor && input.email) await registerTeacherEmail(actor,teacher.id,input.email);
    return { ...teacher, loginAccess };
  },

  async get(
    id: string,
    schoolId: string
  ) {
    const teacher =
      await teacherRepository.findById(
        id,
        schoolId
      );

    if (!teacher) {
      throw new Error(
        "Teacher not found."
      );
    }

    return teacher;
  },

  async update(
    id: string,
    schoolId: string,
    input: TeacherFormOutput,
    actor?: AuditActor,
  ) {
    const teacher =
      await teacherRepository.findById(
        id,
        schoolId
      );

    if (!teacher) {
      throw new Error(
        "Teacher not found."
      );
    }

    const duplicate =
      await teacherRepository.findByEmployeeId(
        schoolId,
        input.employeeId
      );

    if (
      duplicate &&
      duplicate.id !== id
    ) {
      throw new Error(
        "Employee ID already exists."
      );
    }

    const linked = actor && teacher.clerkId ? await prisma.membership.findFirst({where:{schoolId,role:"TEACHER",user:{clerkUserId:teacher.clerkId}},include:{user:{select:{email:true}}}}) : null;
    const emailChanged = teacherEmailNeedsRegistration(
      input.email,
      teacher.email,
      linked ? staffEmailDisplay(linked).email || teacher.email : null,
    );
    if(actor && emailChanged && (!["SUPER_ADMIN","SCHOOL_ADMIN"].includes(actor.role) || linked?.userId===actor.userId)) throw new ApiError(403,"Only another authorized administrator can change a login email.");
    if(actor && emailChanged) await assertStaffEmailAvailable(schoolId,input.email,linked?.id);
    const updated = await teacherRepository.update(
      id,
      schoolId,
      {
        employeeId: input.employeeId,

        username: teacherUsername(input.employeeId),

        fullName: input.fullName,

        gender: input.gender,

        dob: input.dob
          ? new Date(input.dob)
          : null,

        joiningDate: input.joiningDate
          ? new Date(input.joiningDate)
          : null,

        phone:
          input.phone === ""
            ? null
            : input.phone,

        email:
          input.email === ""
            ? null
            : input.email,

        qualification:
          input.qualification === ""
            ? null
            : input.qualification,

        designation:
          input.designation === ""
            ? null
            : input.designation,

        active: input.active,

        studentDetailsAccess: input.studentDetailsAccess,
        feeAccess: input.feeAccess,
        resultAccess: input.resultAccess,
        timetableAccess: input.timetableAccess,
        attendanceAccess: input.attendanceAccess,
        homeworkAccess: input.homeworkAccess,
        examAccess: input.examAccess,
        marksEntryAccess: input.marksEntryAccess,
      },
    );

    // A linked teacher may be detached during deactivation. Apply explicit email
    // changes to the known school membership before provisioning can detach it.
    if (actor && emailChanged && linked) {
      await setStaffLoginEmail(actor, linked.id, input.email);
    }
    const loginAccess = await safelyProvisionTeacherLogin(updated.id, schoolId);
    if (actor && emailChanged && !linked) {
      await registerTeacherEmail(actor, updated.id, input.email);
    }
    return { ...updated, loginAccess };
  },

  async options(
    schoolId: string
  ) {
    const teachers =
      await teacherRepository.options(
        schoolId
      );

    return teachers.map((teacher) => ({
      id: teacher.id,

      label: `${teacher.employeeId} - ${teacher.fullName}`,
    }));
  },
};

async function registerTeacherEmail(actor:AuditActor,teacherId:string,email:string|undefined) {
  const teacher=await prisma.teacher.findFirst({where:{id:teacherId,schoolId:actor.schoolId},select:{clerkId:true}});
  if(!teacher?.clerkId)return;
  const membership=await prisma.membership.findFirst({where:{schoolId:actor.schoolId,role:"TEACHER",user:{clerkUserId:teacher.clerkId}},select:{id:true}});
  if(membership)await setStaffLoginEmail(actor,membership.id,email);
}

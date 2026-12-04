"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { requireRole } from "@/lib/auth";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { isRouteAllowed } from "@/lib/route-access";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { DAYS, planTimetable } from "./engine";

const id = z.string().min(1).max(100);
const schema = z.object({
  academicYearId: id,
  classId: id,
  sectionId: id,
  days: z.array(z.enum(DAYS)).min(1).max(6),
  periodIds: z.array(id).min(1).max(24),
  targets: z.array(z.object({ allocationId: id, weekly: z.number().int().min(0).max(36) }).strict()).min(1).max(60),
  teacherDailyMax: z.number().int().min(1).max(24),
}).strict().refine(x => new Set(x.days).size === x.days.length &&
  new Set(x.periodIds).size === x.periodIds.length &&
  new Set(x.targets.map(t => t.allocationId)).size === x.targets.length, "Duplicate selections.");

type Input = z.infer<typeof schema>;
type Db = Pick<Prisma.TransactionClient, "academicYear" | "period" | "teacherAllocation" | "timetable">;

async function actorFor(slug: string) {
  const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], slug);
  if (!["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(actor.role) ||
      !hasModuleAccess(actor, "TIMETABLE", "MANAGE") ||
      !isRouteAllowed(actor.school, "timetable") || !isMemberRouteAllowed(actor, "timetable")) {
    throw new Error("Timetable management permission required.");
  }
  return actor;
}

function allocationWhere(schoolId: string, academicYearId: string) {
  return {
    schoolId, academicYearId, active: true,
    teacher: { schoolId, active: true },
    subject: { schoolId, active: true },
    class: { schoolId, active: true },
    section: { active: true, class: { schoolId, active: true } },
  };
}

const allocationSelect = {
  id: true, teacherId: true, subjectId: true, classId: true, sectionId: true,
  teacher: { select: { fullName: true } }, subject: { select: { name: true } },
  class: { select: { name: true } }, section: { select: { name: true, classId: true } },
} satisfies Prisma.TeacherAllocationSelect;

export async function timetableGeneratorOptions(slug: string) {
  const actor = await actorFor(slug);
  const academicYear = await prisma.academicYear.findFirst({
    where: { schoolId: actor.schoolId, active: true },
    orderBy: [{ startDate: "desc" }, { id: "asc" }],
    select: { id: true, name: true },
  });
  if (!academicYear) throw new Error("Activate an academic year first.");
  const [periods, allocations] = await Promise.all([
    prisma.period.findMany({ where: { schoolId: actor.schoolId, active: true }, select: { id: true, name: true, startTime: true, endTime: true }, orderBy: [{ displayOrder: "asc" }, { id: "asc" }] }),
    prisma.teacherAllocation.findMany({ where: allocationWhere(actor.schoolId, academicYear.id), select: allocationSelect, orderBy: { id: "asc" }, take: 2001 }),
  ]);
  if (allocations.length > 2000) throw new Error("This school exceeds the current generator allocation limit.");
  return { academicYear, periods, allocations: allocations.filter(a => a.classId === a.section.classId) };
}

async function makePlan(db: Db, schoolId: string, input: Input) {
  const year = await db.academicYear.findFirst({ where: { id: input.academicYearId, schoolId, active: true }, select: { id: true } });
  if (!year) throw new Error("Select an active academic year from this school.");
  const [periods, allocations] = await Promise.all([
    db.period.findMany({ where: { schoolId }, select: { id: true, name: true, startTime: true, endTime: true, active: true }, orderBy: { id: "asc" } }),
    db.teacherAllocation.findMany({
      where: { ...allocationWhere(schoolId, year.id), classId: input.classId, sectionId: input.sectionId, id: { in: input.targets.map(t => t.allocationId) } },
      select: allocationSelect, orderBy: { id: "asc" },
    }),
  ]);
  if (allocations.length !== input.targets.length || allocations.some(a => a.section.classId !== a.classId)) throw new Error("An allocation is inactive or outside the selected section.");
  if (input.periodIds.some(id => !periods.some(p => p.id === id && p.active))) throw new Error("A selected period is inactive or unavailable.");
  const rows = await db.timetable.findMany({
    where: { schoolId, academicYearId: year.id, teacherAllocation: { OR: [
      { teacherId: { in: allocations.map(a => a.teacherId) } },
      { classId: input.classId, sectionId: input.sectionId },
    ] } },
    select: { id: true, day: true, periodId: true, teacherAllocationId: true, active: true, teacherAllocation: { select: { teacherId: true, classId: true, sectionId: true, subjectId: true } } },
    orderBy: { id: "asc" }, take: 10001,
  });
  if (rows.length > 10000) throw new Error("Existing timetable exceeds the current planning limit.");
  const existing = rows.map(r => ({ allocationId: r.teacherAllocationId, day: r.day, periodId: r.periodId, active: r.active, ...r.teacherAllocation }));
  const plan = planTimetable({ ...input, allocations, periods, existing });
  const fingerprint = createHash("sha256").update(JSON.stringify({ schoolId, input, periods, allocations, rows, plan })).digest("hex");
  return { fingerprint, entries: plan.entries.map(e => {
    const a = allocations.find(a => a.id === e.allocationId)!;
    return { ...e, teacher: a.teacher.fullName, subject: a.subject.name, period: periods.find(p => p.id === e.periodId)!.name };
  }), targets: plan.targets };
}

export async function previewTimetable(slug: string, raw: unknown) {
  const actor = await actorFor(slug);
  const input = schema.parse(raw);
  return makePlan(prisma, actor.schoolId, input);
}

export async function publishTimetable(slug: string, raw: unknown, fingerprint: string) {
  const actor = await actorFor(slug);
  const input = schema.parse(raw);
  if (!/^[a-f0-9]{64}$/.test(fingerprint)) throw new Error("Generate a preview first.");
  const result = await prisma.$transaction(async tx => {
    const plan = await makePlan(tx, actor.schoolId, input);
    if (plan.fingerprint !== fingerprint) throw new Error("The timetable or configuration changed. Generate a fresh preview.");
    if (!plan.entries.length) throw new Error("No new entries to publish.");
    const data = plan.entries.map(e => ({
      schoolId: actor.schoolId, academicYearId: input.academicYearId,
      teacherAllocationId: e.allocationId, day: e.day, periodId: e.periodId, active: true,
    }));
    const created = await tx.timetable.createMany({ data });
    await writeAuditLog(tx, { actor, module: "ACADEMICS", action: "PUBLISH", entityType: "TIMETABLE_GENERATOR",
      entityId: input.sectionId, summary: `Published ${created.count} generated timetable entries.`,
      metadata: { academicYearId: input.academicYearId, classId: input.classId, sectionId: input.sectionId, created: created.count } });
    return { created: created.count };
  }, { isolationLevel: "Serializable", timeout: 30000 });
  revalidatePath(`/${slug}/timetable`);
  return result;
}

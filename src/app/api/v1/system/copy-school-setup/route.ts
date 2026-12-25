import { z } from "zod";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import { ApiResponse } from "@/lib/response";
import { validateBody } from "@/lib/validation";
import { isRouteAllowed } from "@/lib/route-access";
import { emptySetupCounts, resolveSetupRecord } from "@/features/schools/setup-copy-plan";

const optionsSchema = z.object({
  years: z.boolean(),
  structure: z.boolean(),
  subjects: z.boolean(),
  periods: z.boolean(),
}).refine(o => o.years || o.structure || o.subjects || o.periods, "Choose at least one setup category.")
  .refine(o => !o.subjects || (o.years && o.structure), "Class-subject mappings require years and academic structure.");
const selectionSchema = z.object({
  branchIds: z.array(z.string().min(1)).optional(),
  classIds: z.array(z.string().min(1)).optional(),
  sectionIds: z.array(z.string().min(1)).optional(),
}).optional();
const inputSchema = z.object({
  sourceSchoolId: z.string().min(1).max(100),
  options: optionsSchema,
  selection: selectionSchema,
  mode: z.enum(["preview", "apply"]),
});

async function actor() {
  const member = await requireRole(["SUPER_ADMIN"]);
  // requireRole also supports custom permissions; this operation does not.
  if (member.role !== "SUPER_ADMIN") throw new ApiError(403, "Super administrator required.");
  if (!isRouteAllowed(member.school, "bulk-operations/copy-school-setup")) {
    throw new ApiError(403, "Copy School Setup is not enabled for this school.");
  }
  return member;
}

export async function GET(request: Request) {
  return apiHandler(async () => {
    const member = await actor();
    const { searchParams } = new URL(request.url);
    const sourceSchoolId = searchParams.get("sourceSchoolId")?.trim();

    if (sourceSchoolId) {
      if (sourceSchoolId === member.schoolId) {
        throw new ApiError(400, "Choose a different source school.");
      }
      const sourceMembership = await prisma.membership.findFirst({
        where: { userId: member.userId, schoolId: sourceSchoolId, role: "SUPER_ADMIN", isActive: true },
        select: { schoolId: true },
      });
      if (!sourceMembership) {
        throw new ApiError(403, "Active Super Admin access to the source school is required.");
      }
      const syllabi = await prisma.syllabus.findMany({
        where: { schoolId: sourceSchoolId },
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          code: true,
          branches: {
            where: { schoolId: sourceSchoolId },
            orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
            select: {
              id: true,
              name: true,
              code: true,
              classes: {
                where: { schoolId: sourceSchoolId },
                orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
                select: {
                  id: true,
                  name: true,
                  code: true,
                  sections: {
                    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
                    select: { id: true, name: true },
                  },
                },
              },
            },
          },
        },
      });
      return ApiResponse.success({ structure: syllabi });
    }

    const memberships = await prisma.membership.findMany({
      where: { userId: member.userId, role: "SUPER_ADMIN", isActive: true, schoolId: { not: member.schoolId } },
      select: { school: { select: { id: true, name: true, slug: true } } },
      orderBy: { school: { name: "asc" } },
    });
    return ApiResponse.success({ schools: memberships.map(m => m.school) });
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => {
    const member = await actor();
    const input = await validateBody(request, inputSchema);
    const { options, selection } = input;
    if (input.sourceSchoolId === member.schoolId) throw new ApiError(400, "Choose a different source school.");
    const requiredRoutes = [
      ...(options.years ? ["academic-year"] : []),
      ...(options.structure ? ["setup/academic-structure", "classes", "sections"] : []),
      ...(options.subjects ? ["subjects", "setup/class-subjects"] : []),
      ...(options.periods ? ["periods"] : []),
    ];
    const apply = input.mode === "apply";
    const branchSet = selection?.branchIds ? new Set(selection.branchIds) : null;
    const classSet = selection?.classIds ? new Set(selection.classIds) : null;
    const sectionSet = selection?.sectionIds ? new Set(selection.sectionIds) : null;
    const hasSelectiveStructure = Boolean(branchSet || classSet || sectionSet);

    const result = await runSerializableTransaction(async tx => {
      // Recheck both memberships and target entitlements inside the transaction.
      const [source, target] = await Promise.all([
        tx.membership.findFirst({
          where: { userId: member.userId, schoolId: input.sourceSchoolId, role: "SUPER_ADMIN", isActive: true },
          select: { school: { select: { id: true, name: true, slug: true } } },
        }),
        tx.membership.findFirst({
          where: { userId: member.userId, schoolId: member.schoolId, role: "SUPER_ADMIN", isActive: true },
          include: { school: true },
        }),
      ]);
      if (!source || !target) throw new ApiError(403, "Active Super Admin access to both schools is required.");
      if (!["bulk-operations/copy-school-setup", ...requiredRoutes].every(r => isRouteAllowed(target.school, r))) {
        throw new ApiError(403, "Enable the selected academic modules in the destination school first.");
      }
      const sourceId = source.school.id;
      const schoolId = target.school.id;
      const counts = { created: emptySetupCounts(), reused: emptySetupCounts() };
      const yearMap = new Map<string, string | null>();
      const classMap = new Map<string, string | null>();
      const subjectMap = new Map<string, string | null>();
      const resolve = resolveSetupRecord.bind(null, counts, apply);

      if (options.years) {
        const years = await tx.academicYear.findMany({ where: { schoolId: sourceId }, orderBy: [{ startDate: "desc" }, { id: "asc" }] });
        let hasActive = Boolean(await tx.academicYear.findFirst({ where: { schoolId, active: true }, select: { id: true } }));
        for (const y of years) {
          const existing = await tx.academicYear.findUnique({ where: { schoolId_name: { schoolId, name: y.name } }, select: { id: true } });
          const active = !hasActive && y.active && !existing;
          const id = await resolve("years", existing, () => tx.academicYear.create({ data: { schoolId, name: y.name, startDate: y.startDate, endDate: y.endDate, active }, select: { id: true } }));
          if (active) hasActive = true;
          yearMap.set(y.id, id);
        }
      }

      if (options.structure) {
        const syllabi = await tx.syllabus.findMany({
          where: { schoolId: sourceId },
          include: { branches: { where: { schoolId: sourceId }, include: { classes: { where: { schoolId: sourceId }, include: { sections: true } } } } },
        });
        let matchedAnyBranch = false;
        for (const s of syllabi) {
          const selectedBranches = s.branches.filter(b => !branchSet || branchSet.has(b.id));
          if (hasSelectiveStructure && selectedBranches.length === 0) continue;
          matchedAnyBranch = true;
          const existing = await tx.syllabus.findUnique({ where: { schoolId_name: { schoolId, name: s.name } }, select: { id: true } });
          const syllabusId = await resolve("syllabi", existing, () => tx.syllabus.create({ data: { schoolId, name: s.name, code: s.code, description: s.description, displayOrder: s.displayOrder, active: s.active }, select: { id: true } }));
          for (const b of selectedBranches) {
            const oldBranch = syllabusId ? await tx.academicBranch.findUnique({ where: { syllabusId_name: { syllabusId, name: b.name } }, select: { id: true, schoolId: true } }) : null;
            if (oldBranch && oldBranch.schoolId !== schoolId) throw new ApiError(409, "Destination branch has an invalid school reference.");
            const branchId = await resolve("branches", oldBranch, () => tx.academicBranch.create({ data: { schoolId, syllabusId: syllabusId!, name: b.name, code: b.code, description: b.description, displayOrder: b.displayOrder, active: b.active }, select: { id: true } }));
            const selectedClasses = b.classes.filter(c => !classSet || classSet.has(c.id));
            for (const c of selectedClasses) {
              const oldClass = branchId ? await tx.class.findUnique({ where: { branchId_name: { branchId, name: c.name } }, select: { id: true, schoolId: true } }) : null;
              if (oldClass && oldClass.schoolId !== schoolId) throw new ApiError(409, "Destination class has an invalid school reference.");
              const classId = await resolve("classes", oldClass, () => tx.class.create({ data: { schoolId, branchId: branchId!, name: c.name, code: c.code, description: c.description, displayOrder: c.displayOrder, active: c.active }, select: { id: true } }));
              classMap.set(c.id, classId);
              const selectedSections = c.sections.filter(sec => !sectionSet || sectionSet.has(sec.id));
              for (const section of selectedSections) {
                const old = classId ? await tx.section.findUnique({ where: { classId_name: { classId, name: section.name } }, select: { id: true } }) : null;
                await resolve("sections", old, () => tx.section.create({ data: { classId: classId!, name: section.name, displayOrder: section.displayOrder, active: section.active }, select: { id: true } }));
              }
            }
          }
        }
        if (hasSelectiveStructure && syllabi.some(s => s.branches.length > 0) && !matchedAnyBranch) {
          throw new ApiError(400, "Select at least one branch to copy.");
        }
      }

      if (options.subjects) {
        const subjects = await tx.subject.findMany({ where: { schoolId: sourceId } });
        for (const s of subjects) {
          const old = await tx.subject.findUnique({ where: { schoolId_name: { schoolId, name: s.name } }, select: { id: true } });
          subjectMap.set(s.id, await resolve("subjects", old, () => tx.subject.create({ data: { schoolId, name: s.name, code: s.code, type: s.type, displayOrder: s.displayOrder, active: s.active }, select: { id: true } })));
        }
        const mappings = await tx.classSubject.findMany({ where: { schoolId: sourceId }, select: { academicYearId: true, classId: true, subjectId: true, active: true } });
        for (const m of mappings) {
          if (hasSelectiveStructure && !classMap.has(m.classId)) continue;
          if (!yearMap.has(m.academicYearId) || !classMap.has(m.classId) || !subjectMap.has(m.subjectId)) {
            throw new ApiError(409, "A source subject mapping references missing or invalid academic setup.");
          }
          const academicYearId = yearMap.get(m.academicYearId);
          const classId = classMap.get(m.classId);
          const subjectId = subjectMap.get(m.subjectId);
          const old = academicYearId && classId && subjectId ? await tx.classSubject.findUnique({ where: { academicYearId_classId_subjectId: { academicYearId, classId, subjectId } }, select: { id: true, schoolId: true } }) : null;
          if (old && old.schoolId !== schoolId) throw new ApiError(409, "Destination subject mapping has an invalid school reference.");
          await resolve("classSubjects", old, () => tx.classSubject.create({ data: { schoolId, academicYearId: academicYearId!, classId: classId!, subjectId: subjectId!, active: m.active }, select: { id: true } }));
        }
      }

      if (options.periods) {
        const periods = await tx.period.findMany({ where: { schoolId: sourceId } });
        for (const p of periods) {
          const old = await tx.period.findUnique({ where: { schoolId_name: { schoolId, name: p.name } }, select: { id: true } });
          await resolve("periods", old, () => tx.period.create({ data: { schoolId, name: p.name, startTime: p.startTime, endTime: p.endTime, displayOrder: p.displayOrder, active: p.active }, select: { id: true } }));
        }
      }

      if (apply) {
        await tx.auditLog.create({ data: {
          schoolId, actorUserId: member.userId, actorName: [member.user.firstName, member.user.lastName].filter(Boolean).join(" ") || "Super Admin",
          actorRole: "SUPER_ADMIN", module: "ACADEMIC_SETUP", action: "COPY_SCHOOL_SETUP",
          entityType: "School", entityId: schoolId, summary: "Copied reusable academic setup from another authorized school.",
          metadata: { sourceSchoolId: sourceId, targetSchoolId: schoolId, options, created: counts.created, reused: counts.reused },
        } });
      }
      return { sourceSchool: source.school, targetSchool: { id: schoolId, slug: target.school.slug, name: target.school.name }, ...counts };
    });
    return ApiResponse.success(result, apply ? "School setup copied successfully." : "Preview ready. No records changed.");
  });
}

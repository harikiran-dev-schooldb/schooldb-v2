import { z } from "zod";

import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { prisma } from "@/lib/prisma";

const rowSchema = z.object({
  syllabusName: z.string().trim().min(1),
  branchName: z.string().trim().min(1),
  name: z.string().trim().min(1),
  code: z.string().trim().optional().default(""),
  sectionName: z.string().trim().min(1),
  displayOrder: z.coerce.number().int().min(0).default(0),
  sectionDisplayOrder: z.coerce.number().int().min(0).default(0),
});

const bodySchema = z.object({
  rows: z.array(rowSchema).min(1).max(500),
});

export async function POST(req: Request) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const body = bodySchema.parse(await req.json());

    const result = await prisma.$transaction(async (tx) => {
      let classesCreated = 0;
      let sectionsCreated = 0;
      let skipped = 0;
      const errors: Array<{ row: number; message: string }> = [];

      const [existingSyllabi, existingBranches, existingClasses, existingSections] =
        await Promise.all([
          tx.syllabus.findMany({
            where: { schoolId: tenant.schoolId },
            select: { id: true, name: true },
          }),
          tx.academicBranch.findMany({
            where: { schoolId: tenant.schoolId },
            select: { id: true, syllabusId: true, name: true },
          }),
          tx.class.findMany({
            where: { schoolId: tenant.schoolId },
            select: { id: true, branchId: true, name: true },
          }),
          tx.section.findMany({
            where: { class: { schoolId: tenant.schoolId } },
            select: { classId: true, name: true },
          }),
        ]);

      const syllabusByName = new Map(
        existingSyllabi.map((s) => [s.name.toLowerCase(), s]),
      );
      const branchByKey = new Map(
        existingBranches.map((b) => [`${b.syllabusId}::${b.name.toLowerCase()}`, b]),
      );
      const classByKey = new Map(
        existingClasses.map((c) => [`${c.branchId}::${c.name}`, c]),
      );
      const sectionKeySet = new Set(
        existingSections.map((s) => `${s.classId}::${s.name}`),
      );
      const sectionsToCreate: Array<{
        classId: string;
        name: string;
        displayOrder: number;
        active: boolean;
      }> = [];

      const seen = new Set<string>();

      for (const [index, row] of body.rows.entries()) {
        const rowNumber = index + 2;
        const key = `${row.syllabusName.toLowerCase()}::${row.branchName.toLowerCase()}::${row.name.toLowerCase()}::${row.sectionName.toLowerCase()}`;

        if (seen.has(key)) {
          skipped += 1;
          continue;
        }
        seen.add(key);

        try {
          const syllabusKey = row.syllabusName.toLowerCase();
          let syllabus = syllabusByName.get(syllabusKey);
          if (!syllabus) {
            syllabus = await tx.syllabus.create({
              data: { schoolId: tenant.schoolId, name: row.syllabusName, active: true },
              select: { id: true, name: true },
            });
            syllabusByName.set(syllabusKey, syllabus);
          }

          const branchKey = `${syllabus.id}::${row.branchName.toLowerCase()}`;
          let branch = branchByKey.get(branchKey);
          if (!branch) {
            branch = await tx.academicBranch.create({
              data: {
                schoolId: tenant.schoolId,
                syllabusId: syllabus.id,
                name: row.branchName,
                active: true,
              },
              select: { id: true, syllabusId: true, name: true },
            });
            branchByKey.set(branchKey, branch);
          }

          const classKey = `${branch.id}::${row.name}`;
          let schoolClass = classByKey.get(classKey);
          if (!schoolClass) {
            schoolClass = await tx.class.create({
              data: {
                schoolId: tenant.schoolId,
                branchId: branch.id,
                name: row.name,
                code: row.code || null,
                displayOrder: row.displayOrder,
                active: true,
              },
              select: { id: true, branchId: true, name: true },
            });
            classByKey.set(classKey, schoolClass);
            classesCreated += 1;
          }

          const sectionKey = `${schoolClass.id}::${row.sectionName}`;
          if (sectionKeySet.has(sectionKey)) {
            skipped += 1;
            continue;
          }

          sectionKeySet.add(sectionKey);
          sectionsToCreate.push({
            classId: schoolClass.id,
            name: row.sectionName,
            displayOrder: row.sectionDisplayOrder,
            active: true,
          });
          sectionsCreated += 1;
        } catch (error) {
          errors.push({
            row: rowNumber,
            message:
              error instanceof Error ? error.message : "Unable to import row.",
          });
        }
      }

      if (sectionsToCreate.length > 0) {
        await tx.section.createMany({
          data: sectionsToCreate,
          skipDuplicates: true,
        });
      }

      return { classesCreated, sectionsCreated, skipped, errors };
    });

    return ApiResponse.success(
      result,
      "Bulk class and section import completed.",
    );
  });
}

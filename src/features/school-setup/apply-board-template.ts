import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { getBoardStarterTemplate, type BoardTemplateKey } from "./board-templates";

export type ApplyBoardTemplateResult = {
  templateKey: BoardTemplateKey;
  templateName: string;
  academicYearCreated: boolean;
  syllabusCreated: boolean;
  branchesCreated: number;
  classesCreated: number;
  sectionsCreated: number;
  subjectsCreated: number;
  periodsCreated: number;
  feeCategoriesCreated: number;
};

function currentIndianSchoolYear() {
  const now = new Date();
  const istYear = Number(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
    }).format(now),
  );
  const istMonth = Number(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      month: "2-digit",
    }).format(now),
  );
  const startYear = istMonth >= 4 ? istYear : istYear - 1;
  const endYear = startYear + 1;
  return {
    name: `${startYear}-${String(endYear).slice(-2)}`,
    startDate: new Date(`${startYear}-04-01T00:00:00.000Z`),
    endDate: new Date(`${endYear}-03-31T23:59:59.999Z`),
  };
}

export async function applyBoardTemplate(
  schoolId: string,
  templateKey: BoardTemplateKey,
): Promise<ApplyBoardTemplateResult> {
  const template = getBoardStarterTemplate(templateKey);
  if (!template) {
    throw new ApiError(400, "Unknown board starter template.");
  }

  return prisma.$transaction(
    async (tx) => {
      let academicYearCreated = false;
      const existingActiveYear = await tx.academicYear.findFirst({
        where: { schoolId, active: true },
        select: { id: true },
      });
      if (!existingActiveYear) {
        const yearInfo = currentIndianSchoolYear();
        const existingByName = await tx.academicYear.findFirst({
          where: { schoolId, name: yearInfo.name },
          select: { id: true },
        });
        if (existingByName) {
          await tx.academicYear.update({
            where: { id: existingByName.id },
            data: { active: true },
          });
        } else {
          await tx.academicYear.create({
            data: {
              schoolId,
              name: yearInfo.name,
              startDate: yearInfo.startDate,
              endDate: yearInfo.endDate,
              active: true,
            },
          });
          academicYearCreated = true;
        }
      }

      let syllabusCreated = false;
      let syllabus = await tx.syllabus.findUnique({
        where: { schoolId_name: { schoolId, name: template.name } },
        select: { id: true },
      });
      if (!syllabus) {
        syllabus = await tx.syllabus.create({
          data: {
            schoolId,
            name: template.name,
            code: template.code,
            description: `${template.name} starter curriculum structure`,
            displayOrder: 1,
            active: true,
          },
          select: { id: true },
        });
        syllabusCreated = true;
      }

      const branchIdByCode = new Map<string, string>();
      let branchesCreated = 0;
      for (const branchSpec of template.branches) {
        let branch = await tx.academicBranch.findUnique({
          where: {
            syllabusId_name: { syllabusId: syllabus.id, name: branchSpec.name },
          },
          select: { id: true },
        });
        if (!branch) {
          branch = await tx.academicBranch.create({
            data: {
              schoolId,
              syllabusId: syllabus.id,
              name: branchSpec.name,
              code: branchSpec.code,
              displayOrder: branchSpec.displayOrder,
              active: true,
            },
            select: { id: true },
          });
          branchesCreated += 1;
        }
        branchIdByCode.set(branchSpec.code, branch.id);
      }

      let classesCreated = 0;
      let sectionsCreated = 0;
      for (const classSpec of template.classes) {
        const branchId = branchIdByCode.get(classSpec.branchCode);
        if (!branchId) continue;

        let classRecord = await tx.class.findFirst({
          where: { schoolId, name: classSpec.name, branchId },
          select: { id: true },
        });
        if (!classRecord) {
          classRecord = await tx.class.create({
            data: {
              schoolId,
              branchId,
              name: classSpec.name,
              code: classSpec.code,
              displayOrder: classSpec.displayOrder,
              active: true,
            },
            select: { id: true },
          });
          classesCreated += 1;
        }

        for (let i = 0; i < template.sections.length; i += 1) {
          const sectionName = template.sections[i];
          const existingSection = await tx.section.findUnique({
            where: { classId_name: { classId: classRecord.id, name: sectionName } },
            select: { id: true },
          });
          if (!existingSection) {
            await tx.section.create({
              data: {
                classId: classRecord.id,
                name: sectionName,
                displayOrder: i + 1,
                active: true,
              },
            });
            sectionsCreated += 1;
          }
        }
      }

      let subjectsCreated = 0;
      for (const subjectSpec of template.subjects) {
        const existingSubject = await tx.subject.findUnique({
          where: { schoolId_name: { schoolId, name: subjectSpec.name } },
          select: { id: true },
        });
        if (!existingSubject) {
          await tx.subject.create({
            data: {
              schoolId,
              name: subjectSpec.name,
              code: subjectSpec.code,
              type: subjectSpec.type,
              displayOrder: subjectSpec.displayOrder,
              active: true,
            },
          });
          subjectsCreated += 1;
        }
      }

      let periodsCreated = 0;
      for (const periodSpec of template.periods) {
        const existingPeriod = await tx.period.findUnique({
          where: { schoolId_name: { schoolId, name: periodSpec.name } },
          select: { id: true },
        });
        if (!existingPeriod) {
          await tx.period.create({
            data: {
              schoolId,
              name: periodSpec.name,
              startTime: periodSpec.startTime,
              endTime: periodSpec.endTime,
              displayOrder: periodSpec.displayOrder,
              active: true,
            },
          });
          periodsCreated += 1;
        }
      }

      let feeCategoriesCreated = 0;
      for (const categorySpec of template.feeCategories) {
        const existingCategory = await tx.feeCategory.findUnique({
          where: { schoolId_name: { schoolId, name: categorySpec.name } },
          select: { id: true },
        });
        if (!existingCategory) {
          await tx.feeCategory.create({
            data: {
              schoolId,
              name: categorySpec.name,
              code: categorySpec.code,
              description: categorySpec.description,
              active: true,
            },
          });
          feeCategoriesCreated += 1;
        }
      }

      return {
        templateKey: template.key,
        templateName: template.name,
        academicYearCreated,
        syllabusCreated,
        branchesCreated,
        classesCreated,
        sectionsCreated,
        subjectsCreated,
        periodsCreated,
        feeCategoriesCreated,
      };
    },
    { timeout: 30_000 },
  );
}

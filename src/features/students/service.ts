import type { Prisma } from "@/generated/prisma/client";
import { sortRoster } from "@/lib/roster-order";
import { idCardBackImageUrl, publicSchoolLogoUrl } from "@/lib/school-branding";
import { DEFAULT_ID_CARD_SETTING } from "./services/id-card-setting.service";
import type { StudentIdCardData } from "./components/id-cards/StudentIdCard";
import {
  countCertificateRegisterStats,
  findActiveStudentAcademicYear,
  findCertificateIssuesPage,
  findIdCardEnrollments,
  findSchoolIdCardSettings,
} from "./repository";

export async function getIdCardsPageData(params: {
  schoolId: string;
  schoolSlug: string;
  academicYearId?: string;
  classId?: string;
  sectionId?: string;
  studentId?: string;
}) {
  const activeYear = await findActiveStudentAcademicYear(params.schoolId);
  const academicYearId = params.academicYearId || activeYear?.id || "";
  const shouldLoad = Boolean(academicYearId && (params.studentId || params.classId));

  const [school, enrollments] = await Promise.all([
    findSchoolIdCardSettings(params.schoolId),
    shouldLoad
      ? findIdCardEnrollments({
          schoolId: params.schoolId,
          academicYearId,
          studentId: params.studentId,
          classId: params.classId,
          sectionId: params.sectionId,
        }).then(sortRoster)
      : Promise.resolve([]),
  ]);

  const cards: StudentIdCardData[] = enrollments.map((enrollment) => ({
    ...enrollment.student,
    enrollment: {
      academicYear: enrollment.academicYear.name,
      className: enrollment.class.name,
      sectionName: enrollment.section.name,
      rollNo: enrollment.rollNo,
    },
  }));

  const setting = school.idCardSetting
    ? {
        orientation: school.idCardSetting.orientation,
        widthMm: Number(school.idCardSetting.widthMm),
        heightMm: Number(school.idCardSetting.heightMm),
        showBack: school.idCardSetting.showBack,
        backImageUrl: idCardBackImageUrl(
          params.schoolSlug,
          school.idCardSetting.backImageUrl,
          school.idCardSetting.updatedAt,
        ),
        backContent: school.idCardSetting.backContent,
      }
    : DEFAULT_ID_CARD_SETTING;

  const brandedSchool = {
    ...school,
    logo: publicSchoolLogoUrl(params.schoolSlug, school.logo),
  };

  return { academicYearId, shouldLoad, cards, setting, brandedSchool };
}

export async function getCertificateRegisterPageData(params: {
  schoolId: string;
  q: string;
  status?: "ISSUED" | "CANCELLED";
  type?: "BONAFIDE" | "STUDY" | "TRANSFER";
  syllabusId?: string;
  branchId?: string;
  classId: string;
  sectionId: string;
  requestedPage: number;
  pageSize: number;
}) {
  const where: Prisma.CertificateIssueWhereInput = {
    schoolId: params.schoolId,
    ...(params.status ? { status: params.status } : {}),
    ...(params.type ? { type: params.type } : {}),
    ...((params.syllabusId || params.branchId || params.classId || params.sectionId) && {
      student: {
        enrollments: {
          some: {
            active: true,
            ...((params.syllabusId || params.branchId) && {
              class: {
                ...(params.branchId ? { branchId: params.branchId } : {}),
                ...(params.syllabusId ? { branch: { syllabusId: params.syllabusId } } : {}),
              },
            }),
            ...(params.classId && { classId: params.classId }),
            ...(params.sectionId && { sectionId: params.sectionId }),
          },
        },
      },
    }),
    ...(params.q
      ? {
          OR: [
            { certificateNo: { contains: params.q, mode: "insensitive" } },
            { student: { fullName: { contains: params.q, mode: "insensitive" } } },
            { student: { admissionNo: { contains: params.q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [filteredCount, total, active, cancelled] =
    await countCertificateRegisterStats({
      schoolId: params.schoolId,
      where,
    });

  const totalPages = Math.max(1, Math.ceil(filteredCount / params.pageSize));
  const page = Math.min(params.requestedPage, totalPages);

  const issues = await findCertificateIssuesPage({
    where,
    skip: (page - 1) * params.pageSize,
    take: params.pageSize,
  });

  return { filteredCount, total, active, cancelled, page, issues };
}

export async function getCertificateSettingsPageData(schoolId: string) {
  const { findSchoolCertificateSetting } = await import("./repository");
  return findSchoolCertificateSetting(schoolId);
}

export async function getStudentCertificatePageData(params: {
  schoolId: string;
  studentId: string;
  issueId?: string;
  issueType: "BONAFIDE" | "STUDY" | "TRANSFER" | null;
}) {
  const { findStudentCertificateIssue, findStudentForCertificate } = await import(
    "./repository"
  );
  const [student, issue] = await Promise.all([
    findStudentForCertificate({ id: params.studentId, schoolId: params.schoolId }),
    params.issueId && params.issueType
      ? findStudentCertificateIssue({
          id: params.issueId,
          schoolId: params.schoolId,
          studentId: params.studentId,
          type: params.issueType,
        })
      : Promise.resolve(null),
  ]);
  return { student, issue };
}

export async function getConfidentialCareQueuePageData(params: {
  schoolId: string;
  actorUserId: string;
  actorName: string;
  actorRole: string;
  today: Date;
  page: number;
}) {
  const { loadConfidentialCareQueue } = await import("./repository");
  return loadConfidentialCareQueue(params);
}

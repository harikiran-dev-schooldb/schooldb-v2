import { apiHandler } from "@/lib/api";
import {
  parseFeeColumnSort,
  OUTSTANDING_SORT_COLUMNS,
  OUTSTANDING_TERM_SORT_COLUMNS,
} from "@/features/fees/fee-table-sort";
import { resolveDefaultAcademicYearId } from "@/lib/academic-year";
import { requireRole, requireTeacherFeatureAccess, teacherClassScope } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

import {
  outstandingFeesService,
  type OutstandingStatusFilter,
} from "@/features/fees/services/outstanding-fees.service";

const VALID_STATUS_FILTERS = new Set<OutstandingStatusFilter>([
  "ALL",
  "OVERDUE",
  "PARTIAL",
  "PENDING",
]);

export async function GET(req: Request) {
  return apiHandler(async () => {
    const tenant = await requireRole([
      "SUPER_ADMIN",
      "SCHOOL_ADMIN",
      "ACCOUNTANT",
      "TEACHER",
    ]);
    const allowedClassSections =
      tenant.role === "TEACHER"
        ? await requireTeacherFeatureAccess("FEES").then(() => teacherClassScope(tenant.schoolId))
        : undefined;

    const { searchParams } = new URL(req.url);

    const search = searchParams.get("search")?.trim() || undefined;
    const syllabusId = searchParams.get("syllabusId") || undefined;
    const branchId = searchParams.get("branchId") || undefined;
    const classId = searchParams.get("classId") || undefined;
    const sectionId = searchParams.get("sectionId") || undefined;
    const academicYearId = await resolveDefaultAcademicYearId(
      tenant.schoolId,
      searchParams.get("academicYearId"),
    );
    const installmentName =
      searchParams.get("installmentName")?.trim() || undefined;
    const summaryOnly = searchParams.get("summary") === "1";
    const view = searchParams.get("view")?.toLowerCase();
    const rawStatus = (searchParams.get("status") ?? "ALL").toUpperCase() as OutstandingStatusFilter;
    const statusFilter: OutstandingStatusFilter = VALID_STATUS_FILTERS.has(rawStatus)
      ? rawStatus
      : "ALL";

    const pageParam = Number(searchParams.get("page") || "1");
    const pageSizeParam = Number(searchParams.get("pageSize") || "25");

    const page =
      Number.isFinite(pageParam) && pageParam > 0 ? Math.floor(pageParam) : 1;

    const pageSize =
      Number.isFinite(pageSizeParam) && pageSizeParam > 0
        ? Math.min(Math.floor(pageSizeParam), 100)
        : 25;

    const result = summaryOnly
      ? await outstandingFeesService.summary({
          schoolId: tenant.schoolId,
          search,
          syllabusId,
          branchId,
          classId,
          sectionId,
          academicYearId,
          installmentName,
          allowedClassSections,
        })
      : view === "term"
        ? await outstandingFeesService.listTerms({
            sort: parseFeeColumnSort(searchParams, OUTSTANDING_TERM_SORT_COLUMNS),
            schoolId: tenant.schoolId,
            search,
            syllabusId,
            branchId,
            classId,
            sectionId,
            academicYearId,
            installmentName,
            statusFilter,
            page,
            pageSize,
            allowedClassSections,
          })
        : await outstandingFeesService.list({
            sort: parseFeeColumnSort(searchParams, OUTSTANDING_SORT_COLUMNS),
            schoolId: tenant.schoolId,
            search,
            syllabusId,
            branchId,
            classId,
            sectionId,
            academicYearId,
            installmentName,
            page,
            pageSize,
            allowedClassSections,
          });

    return ApiResponse.success(result);
  });
}

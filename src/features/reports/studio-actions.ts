"use server";

import { z } from "zod";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { recordAuditLog, writeAuditLog } from "@/lib/audit";
import { safeApiError } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { consumeRateLimit } from "@/lib/rate-limit";
import type { Prisma } from "@/generated/prisma/client";
import { assertStudioAccess, assertStudioReviewAccess, canUseStudio, requireStudioActor } from "./studio-access";
import { STUDIO_CATALOG, defaultStudioColumns, matchesRequestedClass, nextStudioRun, parseReportRequest, safeStudioCsvCell, schoolDate, studioConfigSchema, type StudioConfig, type StudioKind } from "./studio-core";
import { generateStudioReport } from "./studio.service";
import { processReportExportJob } from "./report-export.service";
import { requireStudioSchema } from "./studio-readiness";

async function result<T>(fn: () => Promise<T>) {
  try { return { ok: true as const, data: await fn() }; }
  catch (error) { return { ok: false as const, error: safeApiError(error).message }; }
}
async function preview(slug: string, raw: unknown) {
  const config = studioConfigSchema.parse(raw);
  const actor = await requireStudioActor(slug, config.kind);
  const limit = await consumeRateLimit("report-studio", actor.schoolId + ":" + actor.userId, 20, 60000);
  if (!limit.allowed) throw new ApiError(429, "Please wait a minute before generating another report.");
  return { actor, report: await generateStudioReport(actor.schoolId, config) };
}

export async function previewStudioReport(slug: string, raw: unknown) {
  return result(async () => (await preview(slug, raw)).report);
}

export async function loadStudioWorkspace(slug: string) {
  return result(async () => {
    const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], slug);
    const kinds = (Object.keys(STUDIO_CATALOG) as StudioKind[]).filter(kind => canUseStudio(actor, kind));
    if (!kinds.length) throw new ApiError(403, "Reporting is not enabled for this account.");
    await requireStudioSchema();
    let canReview = true;
    try { assertStudioReviewAccess(actor); } catch { canReview = false; }
    const [saved, staff, workflows] = await Promise.all([
      prisma.savedSchoolReport.findMany({ where: { schoolId: actor.schoolId, userId: actor.userId }, orderBy: { createdAt: "desc" }, take: 50 }),
      canReview ? prisma.membership.findMany({ where: { schoolId: actor.schoolId, isActive: true, role: { in: ["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER", "ACCOUNTANT", "RECEPTIONIST"] } }, select: { userId: true, user: { select: { firstName: true, lastName: true } } }, orderBy: { createdAt: "asc" }, take: 500 }) : [],
      canReview ? prisma.strategicWorkflow.findMany({ where: { schoolId: actor.schoolId, type: "REPORT_REVIEW", createdByUserId: actor.userId }, select: {
        id: true, title: true, status: true, dueAt: true, metadata: true, owner: { select: { firstName: true, lastName: true } },
        events: { where: { type: "COMMENT" }, orderBy: { createdAt: "desc" }, take: 1, select: { message: true, createdAt: true, metadata: true } },
      }, orderBy: { createdAt: "desc" }, take: 20 }) : [],
    ]);
    const permitted = (value: unknown) => { const parsed = studioConfigSchema.safeParse(value); return parsed.success && kinds.includes(parsed.data.kind); };
    return {
      kinds, canReview,
      saved: saved.filter(s => permitted(s.config)).map(s => ({ id: s.id, name: s.name, config: studioConfigSchema.parse(s.config), schedule: s.schedule, nextRunAt: s.nextRunAt?.toISOString() ?? null, lastJobId: s.lastJobId })),
      staff: staff.map(s => ({ id: s.userId, name: [s.user.firstName, s.user.lastName].filter(Boolean).join(" ") || "School staff" })),
      reviews: workflows.flatMap(w => {
        const meta = w.metadata as { config?: unknown; baseline?: unknown } | null;
        if (!permitted(meta?.config)) return [];
        return [{ id: w.id, title: w.title, status: w.status, dueAt: w.dueAt?.toISOString() ?? null, config: studioConfigSchema.parse(meta?.config), owner: [w.owner?.firstName, w.owner?.lastName].filter(Boolean).join(" ") || "Unassigned", baseline: meta?.baseline as Prisma.JsonValue, note: w.events[0]?.message ?? "", evidence: w.events[0]?.metadata ?? null }];
      }),
    };
  });
}

export async function saveStudioReport(slug: string, raw: unknown) {
  return result(async () => {
    const input = z.strictObject({ id: z.string().min(1).max(100).optional(), name: z.string().trim().min(3).max(100), config: studioConfigSchema, schedule: z.enum(["NONE", "WEEKLY", "MONTHLY"]) }).parse(raw);
    // Revalidate scope and apply the same generation rate limit as preview/export.
    const { actor } = await preview(slug, input.config);
    await requireStudioSchema();
    const saved = await prisma.$transaction(async tx => {
      let created: { id: string };
      const data = { name: input.name, config: input.config, schedule: input.schedule, nextRunAt: nextStudioRun(input.schedule) };
      if (input.id) {
        const existing = await tx.savedSchoolReport.findFirst({ where: { id: input.id, schoolId: actor.schoolId, userId: actor.userId }, select: { id: true } });
        if (!existing) throw new ApiError(404, "Saved report not found.");
        created = await tx.savedSchoolReport.update({ where: { id: existing.id }, data, select: { id: true } });
      } else {
        const existing = await tx.savedSchoolReport.count({ where: { schoolId: actor.schoolId, userId: actor.userId } });
        if (existing >= 50) throw new ApiError(400, "You can save up to 50 reports. Remove a format before adding another.");
        created = await tx.savedSchoolReport.create({ data: { schoolId: actor.schoolId, userId: actor.userId, ...data }, select: { id: true } });
      }
      await writeAuditLog(tx, { actor, module: "SYSTEM", action: input.id ? "UPDATE" : "CREATE", entityType: "SAVED_SCHOOL_REPORT", entityId: created.id, summary: "Saved a private report format.", metadata: { kind: input.config.kind, schedule: input.schedule } });
      return created.id;
    }, { isolationLevel: "Serializable" });
    revalidatePath(`/${slug}/reports`);
    return saved;
  });
}

export async function deleteStudioReport(slug: string, id: string) {
  return result(async () => {
    const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], slug);
    if (!["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(actor.role)) throw new ApiError(403, "Administrator access required.");
    await requireStudioSchema();
    const removed = await prisma.savedSchoolReport.deleteMany({ where: { id: z.string().max(100).parse(id), schoolId: actor.schoolId, userId: actor.userId } });
    if (!removed.count) throw new ApiError(404, "Saved report not found.");
    await recordAuditLog({ actor, module: "SYSTEM", action: "DELETE", entityType: "SAVED_SCHOOL_REPORT", entityId: id, summary: "Removed a private report format and its schedule." });
    return id;
  });
}

export async function exportStudioReport(slug: string, raw: unknown) {
  return result(async () => {
    const { actor, report } = await preview(slug, raw);
    const job = await prisma.reportExportJob.create({ data: { schoolId: actor.schoolId, requestedByUserId: actor.userId, filters: { studio: report.config } } });
    await recordAuditLog({ actor, module: "SYSTEM", action: "EXPORT", entityType: "REPORT_EXPORT_JOB", entityId: job.id, summary: "Queued a private Report Studio workbook.", metadata: { kind: report.config.kind } });
    after(() => processReportExportJob(job.id));
    return { id: job.id };
  });
}

export async function downloadStudioCsv(slug: string, raw: unknown) {
  return result(async () => {
    const { actor, report } = await preview(slug, raw);
    const labels: Record<string, string> = STUDIO_CATALOG[report.config.kind].columns;
    const line = (cells: (string | number | null)[]) => cells.map(safeStudioCsvCell).join(",");
    const contents = "\uFEFF" + [line([report.school, report.title]), line([report.academicYear, report.className, report.sectionName, report.config.from, report.config.to]), line(["Generated", report.generatedAt]),
      ...report.notes.map(note => line(["Note", note])), line(report.config.columns.map(key => labels[key])),
      ...report.rows.map(row => line(report.config.columns.map(key => row[key] ?? null))),
      ...Object.entries(report.totals).map(([key, value]) => line(["Total " + labels[key], value])),
    ].join("\r\n");
    await recordAuditLog({ actor, module: "SYSTEM", action: "EXPORT", entityType: "REPORT_DOWNLOAD", entityId: report.config.kind, summary: "Downloaded a Report Studio CSV.", metadata: { reportTitle: report.title, format: "CSV", rowCount: report.rows.length } });
    return { contents, filename: `schooldb-${report.config.kind}-${report.config.from}-${report.config.to}.csv` };
  });
}

export async function auditStudioPrint(slug: string, raw: unknown) {
  return result(async () => {
    const { actor, report } = await preview(slug, raw);
    await recordAuditLog({ actor, module: "SYSTEM", action: "EXPORT", entityType: "REPORT_DOWNLOAD", entityId: report.config.kind, summary: "Prepared a Report Studio print or PDF view.", metadata: { reportTitle: report.title, format: "PDF", rowCount: report.rows.length } });
    return report;
  });
}

export async function interpretStudioRequest(
  slug: string,
  question: string,
  current: unknown,
  scope?: unknown,
) {
  return result(async () => {
    const base = studioConfigSchema.parse(current);
    const parsedScope = z
      .strictObject({
        syllabusId: z.string().trim().max(100).optional(),
        branchId: z.string().trim().max(100).optional(),
      })
      .optional()
      .parse(scope);
    const request = parseReportRequest(z.string().trim().max(300).parse(question));
    if (!request) throw new ApiError(400, "Try a supported report, class, attendance threshold and period. For other criteria, choose the filters below.");
    const actor = await requireStudioActor(slug, request.kind);
    const proposal: StudioConfig = { ...base, kind: request.kind, columns: defaultStudioColumns(request.kind), groupBy: "", sortBy: "", term: "" };
    if (request.className) {
      const effectiveBranchId = parsedScope?.branchId || base.branchId;
      const effectiveSyllabusId = parsedScope?.syllabusId || base.syllabusId;
      const hasScope = Boolean(effectiveBranchId || effectiveSyllabusId);
      const classWhere: Prisma.ClassWhereInput = {
        schoolId: actor.schoolId,
        ...(effectiveBranchId
          ? { branchId: effectiveBranchId }
          : effectiveSyllabusId
            ? { branch: { syllabusId: effectiveSyllabusId } }
            : {}),
      };
      const classes = await prisma.class.findMany({ where: classWhere, select: { id: true, name: true } });
      const matches = classes.filter(c => matchesRequestedClass(c.name, request.className!));
      if (matches.length === 0) {
        throw new ApiError(
          400,
          hasScope
            ? "No matching class was found in the selected syllabus or branch. Clear those filters or pick the class directly."
            : "Class not found. Choose the class using the class filter.",
        );
      }
      if (matches.length > 1) {
        throw new ApiError(
          400,
          hasScope
            ? "Choose the class using the class filter; more than one class matched in this scope."
            : "More than one class matches that name. Narrow by syllabus or branch, or choose the class filter.",
        );
      }
      proposal.classId = matches[0].id; proposal.sectionId = "";
      if (request.sectionName) {
        const section = await prisma.section.findFirst({ where: { classId: proposal.classId, name: { equals: request.sectionName, mode: "insensitive" } }, select: { id: true } });
        if (!section) throw new ApiError(400, "Section not found in the requested class.");
        proposal.sectionId = section.id;
      }
    }
    if (request.threshold !== undefined) proposal.threshold = request.threshold;
    if (request.from && request.to) { proposal.from = request.from; proposal.to = request.to; }
    else if (request.period) {
      const now = schoolDate(), day = new Date(`${now}T00:00:00Z`);
      if (request.period === "TODAY") proposal.from = proposal.to = now;
      if (request.period === "MONTH") { proposal.from = now.slice(0, 8) + "01"; proposal.to = now; }
      if (request.period === "LAST_MONTH") { day.setUTCDate(0); proposal.to = day.toISOString().slice(0, 10); proposal.from = proposal.to.slice(0, 8) + "01"; }
      if (request.period === "YEAR") {
        const year = await prisma.academicYear.findFirst({ where: { id: base.academicYearId, schoolId: actor.schoolId }, select: { startDate: true, endDate: true } });
        if (!year) throw new ApiError(400, "Choose an academic year.");
        proposal.from = year.startDate.toISOString().slice(0, 10); proposal.to = year.endDate.toISOString().slice(0, 10);
      }
    }
    return studioConfigSchema.parse(proposal);
  });
}

export async function createStudioReview(slug: string, raw: unknown) {
  return result(async () => {
    const input = z.strictObject({ config: studioConfigSchema, ownerUserId: z.string().min(1).max(100), title: z.string().trim().min(3).max(180), objective: z.string().trim().min(10).max(2000), due: z.iso.date() }).parse(raw);
    const { actor, report } = await preview(slug, input.config);
    assertStudioReviewAccess(actor);
    await requireStudioSchema();
    if (input.due < schoolDate()) throw new ApiError(400, "Choose a review date today or later.");
    const owner = await prisma.membership.findFirst({ where: { schoolId: actor.schoolId, userId: input.ownerUserId, isActive: true, role: { in: ["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER", "ACCOUNTANT", "RECEPTIONIST"] } }, select: { id: true } });
    if (!owner) throw new ApiError(400, "Choose an active staff owner from this school.");
    const workflow = await prisma.$transaction(async tx => {
      const created = await tx.strategicWorkflow.create({ data: {
        schoolId: actor.schoolId, createdByUserId: actor.userId, ownerUserId: input.ownerUserId, type: "REPORT_REVIEW", title: input.title,
        description: `${input.objective}\n\nSource: ${report.title}. ${report.academicYear}; ${report.className}; ${report.sectionName}; ${report.config.from} to ${report.config.to}. Baseline: ${report.rows.length} report rows. Review evidence in Report Studio before drawing conclusions.`, confidential: true, dueAt: new Date(`${input.due}T17:00:00+05:30`),
        metadata: { source: "REPORT_STUDIO", config: report.config, baseline: { generatedAt: report.generatedAt, rows: report.rows.length, totals: report.totals } },
        events: { create: { schoolId: actor.schoolId, actorUserId: actor.userId, type: "CREATED", message: "Report review assigned with a verified baseline and objective. Open Report Studio to review the evidence." } },
      } });
      await writeAuditLog(tx, { actor, module: "SYSTEM", action: "CREATE", entityType: "STRATEGIC_WORKFLOW", entityId: created.id, summary: "Assigned a report review with baseline evidence.", metadata: { kind: input.config.kind } });
      return created.id;
    });
    revalidatePath(`/${slug}/strategic-workflows`);
    return workflow;
  });
}

export async function recordStudioOutcome(slug: string, raw: unknown) {
  return result(async () => {
    const input = z.strictObject({ id: z.string().max(100), from: z.iso.date(), to: z.iso.date(), note: z.string().trim().min(10).max(1500) }).parse(raw);
    const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], slug);
    assertStudioReviewAccess(actor);
    await requireStudioSchema();
    const workflow = await prisma.strategicWorkflow.findFirst({ where: { id: input.id, schoolId: actor.schoolId, type: "REPORT_REVIEW", createdByUserId: actor.userId } });
    if (!workflow) throw new ApiError(404, "Report review not found.");
    const meta = workflow.metadata as { config?: unknown } | null;
    const config = studioConfigSchema.parse(meta?.config);
    assertStudioAccess(actor, config.kind);
    const { report } = await preview(slug, { ...config, from: input.from, to: input.to });
    await prisma.$transaction(async tx => {
      await tx.strategicWorkflowEvent.create({ data: { schoolId: actor.schoolId, workflowId: workflow.id, actorUserId: actor.userId, type: "COMMENT", message: input.note,
        metadata: { source: "REPORT_STUDIO_OUTCOME", from: report.config.from, to: report.config.to, generatedAt: report.generatedAt, rows: report.rows.length, totals: report.totals } } });
      await writeAuditLog(tx, { actor, module: "SYSTEM", action: "UPDATE", entityType: "STRATEGIC_WORKFLOW", entityId: workflow.id, summary: "Recorded a report review observation and refreshed evidence." });
    });
    revalidatePath(`/${slug}/strategic-workflows`);
    return workflow.id;
  });
}

import { Prisma } from "../generated/prisma/client.ts";
import { sanitizeAuditMetadata, sanitizeAuditText } from "./audit-sanitization.ts";
import { auditCorrelationId } from "./audit-context.ts";
function safeData(data: Prisma.AuditLogCreateManyInput) {
  return { ...data, summary: sanitizeAuditText(data.summary), actorName: sanitizeAuditText(data.actorName), correlationId: data.correlationId ?? auditCorrelationId(),
    ...(data.metadata === undefined ? {} : { metadata: sanitizeAuditMetadata(data.metadata) as Prisma.InputJsonValue }) };
}
export const auditExtension = Prisma.defineExtension({ name: "schooldb-audit-safety", query: { auditLog: {
  create({ args, query }) { args.data = safeData(args.data as Prisma.AuditLogCreateManyInput); return query(args); },
  createMany({ args, query }) { args.data = Array.isArray(args.data) ? args.data.map(safeData) : safeData(args.data); return query(args); },
} } });

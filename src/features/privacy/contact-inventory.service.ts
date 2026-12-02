import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { CONTACT_INVENTORY, contactInventorySummary, type ContactInventoryRow } from "./contact-inventory-core";

export async function schoolContactInventory(schoolId: string) {
  // Identifiers are exclusively from the static inventory, never user input.
  // The school ID is parameterized. Only aggregate counts leave PostgreSQL.
  const rows = await prisma.$transaction(async tx => {
    const result: ContactInventoryRow[] = [];
    for (const module of CONTACT_INVENTORY) {
      const table = Prisma.raw('"' + module.table + '"');
      const present = Prisma.join(module.fields.map(field => Prisma.sql`t.${Prisma.raw('"' + field + '"')} IS NOT NULL`), " OR ");
      const tenant = module.table === "User"
        ? Prisma.sql`EXISTS (SELECT 1 FROM "Membership" m WHERE m."userId" = t."id" AND m."schoolId" = ${schoolId})`
        : Prisma.sql`t."schoolId" = ${schoolId}`;
      const [counts] = await tx.$queryRaw<Array<{ total: number; present: number }>>(Prisma.sql`
        SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE ${present})::int AS present
        FROM ${table} t WHERE ${tenant}
      `);
      result.push({ table: module.table, label: module.label, totalRecords: counts.total, plaintextRecords: counts.present, requiredFields: [...module.required], identityDependency: "scope" in module });
    }
    return result;
  }, { isolationLevel: "RepeatableRead" });
  return { rows, ...contactInventorySummary(rows) };
}

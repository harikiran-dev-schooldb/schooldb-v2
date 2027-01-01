import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { CONTACT_INVENTORY, contactInventorySummary, type ContactInventoryRow } from "./contact-inventory-core";

export async function schoolContactInventory(schoolId: string) {
  // Identifiers are exclusively from the static inventory, never user input.
  // The school ID is parameterized. Only aggregate counts leave PostgreSQL.
  const rows = await prisma.$transaction(async tx => {
    const result: ContactInventoryRow[] = [];
    for (const entry of CONTACT_INVENTORY) {
      const table = Prisma.raw('"' + entry.table + '"');
      const present = Prisma.join(entry.fields.map(field => Prisma.sql`(t.${Prisma.raw('"' + field + '"')} IS NOT NULL AND t.${Prisma.raw('"' + field + '"')} NOT LIKE 'sdbc1:%')`), " OR ");
      const tenant = entry.table === "User"
        ? Prisma.sql`EXISTS (SELECT 1 FROM "Membership" m WHERE m."userId" = t."id" AND m."schoolId" = ${schoolId})`
        : Prisma.sql`t."schoolId" = ${schoolId}`;
      const [counts] = await tx.$queryRaw<Array<{ total: number; present: number }>>(Prisma.sql`
        SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE ${present})::int AS present
        FROM ${table} t WHERE ${tenant}
      `);
      result.push({ table: entry.table, label: entry.label, totalRecords: counts.total, plaintextRecords: counts.present, requiredFields: [...entry.required], identityDependency: "scope" in entry });
    }
    return result;
  }, { isolationLevel: "RepeatableRead" });
  return { rows, ...contactInventorySummary(rows) };
}

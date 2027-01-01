import { Prisma } from "@/generated/prisma/client";
import { contactLookupPrefixes } from "./server-contact-crypto";

/** Column identifiers are supplied as static Prisma.sql fragments by the caller. */
export function registeredPhoneSql(column: Prisma.Sql, model: "User" | "Student", field: string, phone: string) {
  const legacy = Prisma.sql`(${column} NOT LIKE 'sdbc1:%' AND RIGHT(regexp_replace(COALESCE(${column}, ''), '[^0-9]', '', 'g'), 10) = ${phone})`;
  if (!process.env.SCHOOLDB_SERVER_CONTACT_KEYS) return legacy;
  const encrypted = contactLookupPrefixes(model, field, phone).map(prefix => Prisma.sql`${column} LIKE ${prefix + "%"}`);
  return Prisma.sql`(${legacy} OR ${Prisma.join(encrypted, " OR ")})`;
}

export function contactValuePresentSql(column: Prisma.Sql, model: string, field: string) {
  const present = Prisma.sql`NULLIF(btrim(COALESCE(${column},'')),'') IS NOT NULL`;
  if (!process.env.SCHOOLDB_SERVER_CONTACT_KEYS) return present;
  const blank = contactLookupPrefixes(model, field, "").map(prefix => Prisma.sql`${column} LIKE ${prefix + "%"}`);
  return Prisma.sql`(${present} AND NOT (${Prisma.join(blank, " OR ")}))`;
}

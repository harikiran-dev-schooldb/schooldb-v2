export function schoolNameSearchTerm(value: string) {
  const term = value.trim().replace(/\s+/g, " ");
  const characters = term.match(/[\p{L}\p{N}]/gu)?.length ?? 0;
  if (term.length > 100 || characters === 0) return null;
  // Keep punctuation literal in PostgreSQL's case-insensitive pattern match.
  const literal = term.replace(/[\\%_]/g, "\\$&");
  if (characters < 3) return { equals: literal, mode: "insensitive" as const };
  return { contains: literal, mode: "insensitive" as const };
}

/** Exact school codes are also accepted; do not broaden into slug enumeration. */
export function schoolDirectorySearchFilters(value: string) {
  const name = schoolNameSearchTerm(value);
  if (!name) return null;
  const code = value.trim().toLowerCase();
  const filters: Array<{ name: NonNullable<ReturnType<typeof schoolNameSearchTerm>> } | { slug: { equals: string } }> = [{ name }];
  if (/^[a-z0-9][a-z0-9-]{0,99}$/.test(code)) filters.push({ slug: { equals: code } });
  return filters;
}

export function selectWorkspaceOption(allowed: readonly string[], requested: unknown, preferred?: string | null): string {
  if (typeof requested === "string" && allowed.includes(requested)) return requested;
  if (preferred && allowed.includes(preferred)) return preferred;
  return allowed[0] ?? "";
}
export function workspacePage(value: unknown, total: number, pageSize: number) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const requested = typeof value === "string" && /^\d{1,8}$/.test(value) ? Number(value) : 1;
  const page = Math.min(pages, Math.max(1, requested));
  return { page, pages, skip: (page - 1) * pageSize, take: pageSize };
}
export function workspaceFilterQuery(search: string, name: string, value: string, reset: readonly string[] = []) {
  const params = new URLSearchParams(search);
  for (const key of ["page", ...reset]) params.delete(key);
  params.set(name, value);
  return "?" + params.toString();
}

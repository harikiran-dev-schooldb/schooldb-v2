import type { DataScopeLevel } from "./scopes.ts";
/** Reaching a resource-aware service does not authorize its target. That service
 * must still apply the central scope predicate. Legacy school-wide handlers fail
 * closed for newly narrowed staff scopes rather than ignoring the restriction. */
export function mayEnterScopedOperation(role: string, level: DataScopeLevel, pathname: string | null, method: string | null, schoolSlug: string) {
  if (["SUPER_ADMIN", "SCHOOL_ADMIN", "PARENT", "STUDENT"].includes(role) || level === "SCHOOL") return true;
  // Existing teacher assignments remain the teacher service's independent ceiling.
  if (role === "TEACHER" && level === "ASSIGNED") return true;
  if (!pathname || !method) return false;
  if (pathname === "/api/v1/mobile/context" && method === "GET") return true;
  if (pathname === "/api/v1/finance-governance" && method === "GET") return true;
  if (/^\/api\/v1\/finance-governance\/[^/]+(?:\/execute)?$/.test(pathname) && method === "POST") return true;
  if (/^\/api\/v1\/fee-payments\/[^/]+\/void$/.test(pathname) && method === "POST") return true;
  if (/^\/api\/v1\/student-fee-installments\/[^/]+\/concession$/.test(pathname) && method === "PATCH") return true;
  return method === "GET" && ["fees/approvals", "settings", "notification-inbox", "user-guide", "teacher/profile"].some(route => pathname === `/${schoolSlug}/${route}`);
}

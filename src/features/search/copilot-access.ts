import { hasPermission, isOperationalRole, PERMISSIONS } from "../../lib/access-control.ts";
import { isMemberRouteAllowed } from "../../lib/navigation-access.ts";
import { isRouteAllowed, type RouteAccessConfig } from "../../lib/route-access.ts";
import { hasModuleAccess, type StaffPermissionMembership } from "../../lib/staff-permissions.ts";

export function copilotSnapshotAccess(actor: StaffPermissionMembership & { school: RouteAccessConfig }) {
  const operational = isOperationalRole(actor.role);
  const canOpen = (route: string) => operational &&
    isRouteAllowed(actor.school, route) && isMemberRouteAllowed(actor, route);
  return {
    operational,
    canOpen,
    canStudents: hasPermission(actor.role, PERMISSIONS.STUDENT_DIRECTORY_READ) &&
      hasModuleAccess(actor, "STUDENTS", "VIEW") && canOpen("students"),
    canAttendance: hasPermission(actor.role, PERMISSIONS.ATTENDANCE_READ) &&
      hasModuleAccess(actor, "ATTENDANCE", "VIEW") &&
      (canOpen("attendance") || canOpen("attendance/dashboard")),
    canFees: hasPermission(actor.role, PERMISSIONS.FEE_READ) &&
      hasModuleAccess(actor, "FEES", "VIEW") &&
      (canOpen("fees/dashboard") || canOpen("fees/collection") || canOpen("fees/outstanding")),
    canStaff: hasPermission(actor.role, PERMISSIONS.STAFF_READ) &&
      hasModuleAccess(actor, "STAFF", "VIEW") &&
      (canOpen("teachers") || canOpen("staff-operations")),
  };
}

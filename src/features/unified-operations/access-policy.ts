import { isRouteAllowed, type RouteAccessConfig } from "../../lib/route-access.ts";
import { isMemberRouteAllowed } from "../../lib/navigation-access.ts";
import { hasModuleAccess, type StaffPermissionModule } from "../../lib/staff-permissions.ts";

export type UnifiedActor={schoolId:string;role:string;customPermissionsEnabled:boolean;permissions:readonly string[];school:RouteAccessConfig & {slug:string}};
export function unifiedPermissions(actor:UnifiedActor) {
  const read=(route:string,module:StaffPermissionModule)=>isRouteAllowed(actor.school,route)&&isMemberRouteAllowed(actor,route)&&hasModuleAccess(actor,module,"VIEW");
  const admin=["SUPER_ADMIN","SCHOOL_ADMIN"].includes(actor.role);
  const staff=admin||["ACCOUNTANT","RECEPTIONIST"].includes(actor.role);
  return {
    academic:admin&&read("student-follow-ups","LEARNING")&&read("exams","LEARNING"),
    attendance:admin&&read("student-follow-ups","LEARNING")&&read("attendance/reports/low","ATTENDANCE"),
    enrollmentIntegrity:admin&&read("students","STUDENTS")&&read("setup","ACADEMICS"),
    examIntegrity:admin&&read("exams","LEARNING"),
    finance:staff&&read("fees/payments","FEES")&&read("fees/collection","FEES"),
    upi:staff&&read("fees/upi-verification","FEES"),
    admissions:staff&&read("admissions","ADMISSIONS")&&read("admissions/reviews","ADMISSIONS"),
    automation:admin&&read("automations","COMMUNICATION"),
  };
}

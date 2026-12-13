import {isRouteAllowed,type RouteAccessConfig} from "../../lib/route-access.ts";
import {isMemberRouteAllowed} from "../../lib/navigation-access.ts";
import {hasModuleAccess,type StaffPermissionMembership,type StaffPermissionModule} from "../../lib/staff-permissions.ts";
const modules:Record<string,StaffPermissionModule>={inventory:"INVENTORY",expenses:"FEES",calendar:"CALENDAR","parent-links":"STUDENTS","salary-structures":"STAFF"};
export function canAccessAdminImport(member:StaffPermissionMembership&{school:RouteAccessConfig},kind:string,manage:boolean){
 const permissionModule=Object.hasOwn(modules,kind)?modules[kind]:undefined;
 const route="bulk-operations/admin/"+kind;
 return Boolean(permissionModule&&["SUPER_ADMIN","SCHOOL_ADMIN"].includes(member.role)&&isRouteAllowed(member.school,route)&&isMemberRouteAllowed(member,route)&&hasModuleAccess(member,permissionModule,manage?"MANAGE":"VIEW"));
}

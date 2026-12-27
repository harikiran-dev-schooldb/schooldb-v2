import test from "node:test";
import assert from "node:assert/strict";
import { ADMISSIONS_SUPPORT_DEMO_ROUTES, isAdmissionsPackageApiAllowed, toggleSchoolModule,usesStrictModuleAccess } from "../src/lib/route-access.ts";
import { resolveWorkspaceLanding,isMemberSchoolPathAllowed } from "../src/lib/navigation-access.ts";
const admin={role:"SCHOOL_ADMIN",customPermissionsEnabled:false,permissions:[]};
const config={routeAccessRestricted:true,moduleAccessRestricted:true,allowedRoutes:[...ADMISSIONS_SUPPORT_DEMO_ROUTES],defaultLandingRoute:"admissions/dashboard"};
test("demo package contains all four modules and defaults to admissions",()=>{assert.equal(resolveWorkspaceLanding(config,admin),"admissions/dashboard");for(const r of ["admissions","queries","academic-year","classes","sections","users"])assert.equal(isMemberSchoolPathAllowed(config,admin,"/demo/"+r,"demo"),true,r);assert.equal(isMemberSchoolPathAllowed(config,admin,"/demo/attendance","demo"),false);});
test("adding support never removes admissions API restrictions",()=>{for(const r of ["admissions/intake","support/tickets","support/staff","support/analytics","staff-accounts","classes","academic-years"])assert.equal(isAdmissionsPackageApiAllowed(config,"/api/v1/"+r,"SCHOOL_ADMIN","GET"),true,r);for(const r of ["attendance","fees","students","students/options","teachers","subjects","teacher-allocations","system","bulk-admin/students","support/admin-accounts"])assert.equal(isAdmissionsPackageApiAllowed(config,"/api/v1/"+r,"SCHOOL_ADMIN","GET"),false,r);});
test("modules can be independently added and removed, legacy schools unchanged",()=>{const routes=toggleSchoolModule(["admissions","classes"],"SUPPORT",true);assert.ok(routes.includes("queries"));assert.ok(routes.includes("admissions"));assert.deepEqual(toggleSchoolModule(routes,"SUPPORT",false),["admissions","classes"]);assert.equal(usesStrictModuleAccess({routeAccessRestricted:false,allowedRoutes:[]}),false);assert.equal(usesStrictModuleAccess({routeAccessRestricted:true,allowedRoutes:["attendance"]}),false);assert.equal(isAdmissionsPackageApiAllowed({...config,allowedRoutes:["admissions","classes"]},"/api/v1/support/tickets","SCHOOL_ADMIN","GET"),false);});

test("restricted packages allow only the exact Principal privacy preview route without unlocking student operations",()=>{
 const path="/api/v1/vault/contact-migration";
 for(const method of ["GET","POST"])assert.equal(isAdmissionsPackageApiAllowed(config,path,"SCHOOL_ADMIN",method),true);
 for(const role of ["SUPER_ADMIN","TEACHER","RECEPTIONIST","ACCOUNTANT","STUDENT","PARENT"])assert.equal(isAdmissionsPackageApiAllowed(config,path,role,"POST"),false,role);
 for(const method of ["PUT","PATCH","DELETE",null])assert.equal(isAdmissionsPackageApiAllowed(config,path,"SCHOOL_ADMIN",method),false);
 assert.equal(isAdmissionsPackageApiAllowed({...config,allowedRoutes:config.allowedRoutes.filter(route=>route!=="settings")},path,"SCHOOL_ADMIN","GET"),false);
 for(const other of [path+"/extra","/api/v1/vault/students/test/contact","/api/v1/students","/api/v1/teachers","/api/v1/bulk-admin/students"])assert.equal(isAdmissionsPackageApiAllowed(config,other,"SCHOOL_ADMIN","GET"),false,other);
});

test("strict module packages allow compliance APIs only for admins when compliance route is enabled",()=>{
 const compliancePaths=[
  "/api/v1/compliance",
  "/api/v1/compliance/udise-export",
  "/api/v1/compliance/udise",
  "/api/v1/compliance/deadlines",
  "/api/v1/compliance/deadlines/d1",
  "/api/v1/compliance/consents",
  "/api/v1/compliance/apaar/s1",
  "/api/v1/compliance/cases/c1",
  "/api/v1/compliance/students/s1",
 ];
 const withReports={...config,allowedRoutes:toggleSchoolModule(config.allowedRoutes,"REPORTS",true)};
 const withReportsOnly={...config,allowedRoutes:[...config.allowedRoutes,"reports","management-analytics"]};
 for(const path of compliancePaths){
  assert.equal(isAdmissionsPackageApiAllowed(config,path,"SCHOOL_ADMIN","GET"),false,path);
  assert.equal(isAdmissionsPackageApiAllowed(withReportsOnly,path,"SCHOOL_ADMIN","GET"),false,path);
  for(const role of ["SUPER_ADMIN","SCHOOL_ADMIN"])assert.equal(isAdmissionsPackageApiAllowed(withReports,path,role,"GET"),true,`${role} ${path}`);
  for(const role of ["TEACHER","RECEPTIONIST","ACCOUNTANT","STUDENT","PARENT"])assert.equal(isAdmissionsPackageApiAllowed(withReports,path,role,"GET"),false,`${role} ${path}`);
 }
 assert.equal(isAdmissionsPackageApiAllowed(withReports,"/api/v1/compliance-extra","SCHOOL_ADMIN","GET"),false);
 assert.equal(isAdmissionsPackageApiAllowed(withReports,"/api/v1/compliance/udise","SCHOOL_ADMIN","PUT"),true);
 assert.equal(isAdmissionsPackageApiAllowed(withReports,"/api/v1/compliance/deadlines/d1","SCHOOL_ADMIN","PATCH"),true);
 assert.equal(isAdmissionsPackageApiAllowed(withReports,"/api/v1/compliance","SCHOOL_ADMIN","POST"),true);
});

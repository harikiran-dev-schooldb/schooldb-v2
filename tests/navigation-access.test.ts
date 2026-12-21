import assert from "node:assert/strict";
import test from "node:test";

import {
  isMemberRouteAllowed,
  isMemberSchoolPathAllowed,
} from "../src/lib/navigation-access.ts";
import { BULK_OPERATION_ROUTES } from "../src/lib/route-access.ts";

const schoolAdmin = {
  role: "SCHOOL_ADMIN",
  customPermissionsEnabled: false,
  permissions: [],
};

test("registered bulk operations inherit the hub's administrator access", () => {
  const school = { routeAccessRestricted: false, allowedRoutes: [] };
  const superAdmin = { ...schoolAdmin, role: "SUPER_ADMIN" };
  const teacher = { ...schoolAdmin, role: "TEACHER" };
  const delegatedStaff = {
    role: "ACCOUNTANT",
    customPermissionsEnabled: true,
    permissions: ["INVENTORY:MANAGE", "FEES:MANAGE"],
  };

  for (const { href } of BULK_OPERATION_ROUTES) {
    const path = `/demo/${href}`;
    assert.equal(isMemberSchoolPathAllowed(school, schoolAdmin, path, "demo"), true, href);
    assert.equal(isMemberSchoolPathAllowed(school, superAdmin, path, "demo"), true, href);
    assert.equal(isMemberSchoolPathAllowed(school, teacher, path, "demo"), false, href);
    assert.equal(isMemberSchoolPathAllowed(school, delegatedStaff, path, "demo"), false, href);
  }

  assert.equal(isMemberRouteAllowed(schoolAdmin, "bulk-operations/unregistered"), false);
});

test("restricted schools authorize each bulk operation separately", () => {
  const school = {
    routeAccessRestricted: true,
    allowedRoutes: ["bulk-operations/students"],
  };
  const allowed = (path: string) => isMemberSchoolPathAllowed(school, schoolAdmin, path, "demo");

  assert.equal(allowed("/demo/bulk-operations"), true);
  assert.equal(allowed("/demo/bulk-operations/students"), true);
  assert.equal(allowed("/demo/bulk-operations/marks"), false);
});

test("privacy and security hard refresh inherits the protected settings route", () => {
  const restrictedSchool = {
    routeAccessRestricted: true,
    allowedRoutes: ["settings"],
  };
  const noSettingsSchool = {
    routeAccessRestricted: true,
    allowedRoutes: ["dashboard"],
  };

  assert.equal(
    isMemberSchoolPathAllowed(
      restrictedSchool,
      schoolAdmin,
      "/kotak/privacy-security",
      "kotak",
    ),
    true,
  );
  assert.equal(
    isMemberSchoolPathAllowed(
      noSettingsSchool,
      schoolAdmin,
      "/kotak/privacy-security",
      "kotak",
    ),
    false,
  );
});

test("compliance hub participates in restricted school route access", () => {
  const enabledSchool = {
    routeAccessRestricted: true,
    allowedRoutes: ["compliance"],
  };
  const disabledSchool = {
    routeAccessRestricted: true,
    allowedRoutes: ["reports"],
  };

  assert.equal(
    isMemberSchoolPathAllowed(enabledSchool, schoolAdmin, "/demo/compliance", "demo"),
    true,
  );
  assert.equal(
    isMemberSchoolPathAllowed(disabledSchool, schoolAdmin, "/demo/compliance", "demo"),
    false,
  );
});

test("results analytics tabs inherit navigation access without crossing school route grants", () => {
  const enabled = { routeAccessRestricted: true, allowedRoutes: ["toppers", "failures"] };
  const disabled = { routeAccessRestricted: true, allowedRoutes: ["exams/subject-performance"] };

  for (const route of ["toppers", "failures"]) {
    assert.equal(isMemberSchoolPathAllowed(enabled, schoolAdmin, `/demo/${route}`, "demo"), true);
    assert.equal(isMemberSchoolPathAllowed(disabled, schoolAdmin, `/demo/${route}`, "demo"), false);
  }
});

test("the Contact Vault guide inherits school settings access and tenant scope", () => {
  const enabled = { routeAccessRestricted: true, allowedRoutes: ["settings"] };
  const disabled = { routeAccessRestricted: true, allowedRoutes: ["dashboard"] };
  const path = "/demo/privacy-security/vault-guide";
  assert.equal(isMemberSchoolPathAllowed(enabled, schoolAdmin, path, "demo"), true);
  assert.equal(isMemberSchoolPathAllowed(disabled, schoolAdmin, path, "demo"), false);
  assert.equal(isMemberSchoolPathAllowed(enabled, schoolAdmin, path, "other"), false);
});

test("receipt details inherit payment-history role access without relaxing package or tenant boundaries",()=>{
  const school={routeAccessRestricted:true,allowedRoutes:["fees/receipts"]};
  const disabled={routeAccessRestricted:true,allowedRoutes:["fees/payments"]};
  const receipt="/demo/fees/receipts/demo-receipt";
  const legacy="/demo/fee-receipts/demo-receipt";
  for(const role of ["SUPER_ADMIN","SCHOOL_ADMIN","ACCOUNTANT"]){
    const member={...schoolAdmin,role};
    assert.equal(isMemberSchoolPathAllowed(school,member,receipt,"demo"),true,role);
    assert.equal(isMemberSchoolPathAllowed(school,member,legacy,"demo"),true,role);
    assert.equal(isMemberSchoolPathAllowed(disabled,member,receipt,"demo"),false,role);
    assert.equal(isMemberSchoolPathAllowed(disabled,member,legacy,"demo"),false,role);
    assert.equal(isMemberSchoolPathAllowed(school,member,receipt,"other"),false,role);
  }
  for(const role of ["TEACHER","RECEPTIONIST","PARENT","STUDENT"]){
    assert.equal(isMemberSchoolPathAllowed(school,{...schoolAdmin,role},receipt,"demo"),false,role);
  }
  assert.equal(isMemberSchoolPathAllowed(school,{role:"ACCOUNTANT",customPermissionsEnabled:true,permissions:[]},receipt,"demo"),false);
  assert.equal(isMemberSchoolPathAllowed(school,{role:"ACCOUNTANT",customPermissionsEnabled:true,permissions:["FEES:VIEW"]},receipt,"demo"),true);
});

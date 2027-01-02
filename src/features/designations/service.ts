import { prisma } from "@/lib/prisma";
import { createDesignationsService, type DesignationAdminActor } from "./core";

export type { DesignationAdminActor };

const service = createDesignationsService(prisma);

export const ensureSchoolDefaults = service.ensureSchoolDefaults;
export const listSchoolDesignations = service.listSchoolDesignations;
export const createSchoolDesignation = service.createSchoolDesignation;
export const updateSchoolDesignation = service.updateSchoolDesignation;
export const listPermissionTemplates = service.listPermissionTemplates;
export const createPermissionTemplate = service.createPermissionTemplate;
export const updatePermissionTemplate = service.updatePermissionTemplate;
export const duplicatePermissionTemplate = service.duplicatePermissionTemplate;
export const updateStaffAuthorizationProfile = service.updateStaffAuthorizationProfile;

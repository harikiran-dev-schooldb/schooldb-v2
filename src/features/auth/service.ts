import { findSchoolForGoogleComplete, findSchoolForTenantLogin } from "./repository";

export async function getSchoolForTenantLogin(schoolSlug: string) {
  return findSchoolForTenantLogin(schoolSlug);
}

export async function getSchoolForGoogleComplete(schoolSlug: string) {
  return findSchoolForGoogleComplete(schoolSlug);
}

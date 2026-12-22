import { prisma } from "@/lib/prisma";
import { resolveEmailOtpAccounts } from "@/features/auth/otp";
import { effectivePrivacyPolicy, isAuthenticationMethodAvailable } from "@/features/privacy/privacy-policy";
import { universalSchoolChoices } from "./universal-google-selection";

// Called only after Google has proved control of an authoritative email.
// Find candidate schools by exact registered contact, then use the existing
// school-scoped account resolver and policy checks for actual authorization.
export async function resolveUniversalGoogleAccounts(email: string) {
  const match = { equals: email, mode: "insensitive" as const };
  const schools = await prisma.school.findMany({
    where: { OR: [
      { memberships: { some: { isActive: true, OR: [
        { loginEmailManaged: true, loginEmail: email },
        { loginEmailManaged: false, user: { email: match } },
      ] } } },
      { students: { some: { status: "ACTIVE", clerkId: { not: null }, OR: [
        { email: match }, { fatherEmail: match }, { motherEmail: match },
      ] } } },
      { teachers: { some: { active: true, clerkId: { not: null }, email: match } } },
    ] },
    select: { id: true, slug: true, name: true, privacyPolicy: true },
    orderBy: { slug: "asc" },
    take: 21,
  });
  if (schools.length > 20) return [];
  const choices = await Promise.all(schools.map(async school => {
    if (!isAuthenticationMethodAvailable(effectivePrivacyPolicy(school.privacyPolicy), "GOOGLE")) return [];
    const accounts = universalSchoolChoices(await resolveEmailOtpAccounts(school.id, email));
    return accounts.map(account => ({ ...account, schoolSlug: school.slug, schoolId: school.id, schoolName: school.name }));
  }));
  const result = choices.flat();
  return result.length <= 20 ? result : [];
}

import { apiHandler } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, requestIp } from "@/lib/rate-limit";
import { ApiResponse } from "@/lib/response";
import { publicSchoolLogoUrl } from "@/lib/school-branding";
import { schoolDirectorySearchFilters } from "@/features/auth/school-directory";

export async function GET(request: Request) {
  const term = schoolDirectorySearchFilters(new URL(request.url).searchParams.get("q") ?? "");
  if (!term) return ApiResponse.error("Enter your school’s name or code.", 400);
  return apiHandler(async () => {
    const limit = await consumeRateLimit("public-school-name-search", requestIp(request) ?? "unknown", 30, 60_000);
    if (!limit.allowed) {
      return Response.json({ message: "Too many searches. Please wait and try again." }, {
        status: 429,
        headers: { "Cache-Control": "no-store", "Retry-After": String(limit.retryAfterSeconds) },
      });
    }
    const schools = await prisma.school.findMany({
      where: {
        OR: term,
        memberships: { some: { isActive: true } },
      },
      select: { name: true, slug: true, logo: true, updatedAt: true },
      orderBy: [{ name: "asc" }, { slug: "asc" }],
      take: 10,
    });
    return ApiResponse.success({
      schools: schools.map(({ name, slug, logo, updatedAt }) => ({
        name, slug, logo: publicSchoolLogoUrl(slug, logo, updatedAt),
      })),
    });
  });
}

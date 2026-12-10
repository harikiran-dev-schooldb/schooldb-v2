import { apiHandler } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";
import { readSchoolLogo, schoolLogoContentType } from "@/lib/private-storage";
import { prisma } from "@/lib/prisma";

type Props = { params: Promise<{ schoolSlug: string }> };

export async function GET(_request: Request, { params }: Props) {
  return apiHandler(async () => {
    const { schoolSlug } = await params;
    const school = await prisma.school.findUnique({
      where: { slug: schoolSlug },
      select: { logo: true },
    });
    if (!school?.logo) throw new ApiError(404, "School logo not found.");

    let contents: Awaited<ReturnType<typeof readSchoolLogo>>;
    try {
      contents = await readSchoolLogo(school.logo);
    } catch {
      // Do not expose provider error text, storage keys or credentials in a public response.
      // Keep the failure non-cacheable so repaired storage can be retried.
      console.warn("School logo storage read failed.");
      return ApiResponse.error("School logo temporarily unavailable.", 503);
    }
    return new Response(new Uint8Array(contents), {
      headers: {
        "Content-Type": schoolLogoContentType(school.logo),
        "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
        "Content-Disposition": "inline",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}

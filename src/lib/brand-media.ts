import type { LiveScreenId } from "@/components/public-site/LivePhoneScreens";

/**
 * Cloudinary screenshots for the SchoolDB brand website.
 *
 * Option A (a different CDN folder):
 *   NEXT_PUBLIC_BRAND_CDN_BASE_URL="https://cdn.example.com/schooldb"
 *   → resolves `<base>/<filename>.png` for every screen.
 *
 * Option B (individual cloud URLs per screen):
 *   NEXT_PUBLIC_BRAND_IMG_STUDENT_OVERVIEW="https://..."
 *   NEXT_PUBLIC_BRAND_IMG_STUDENT_ATTENDANCE="https://..."
 *   NEXT_PUBLIC_BRAND_IMG_STUDENT_RESULTS="https://..."
 *   NEXT_PUBLIC_BRAND_IMG_STUDENT_HOMEWORK="https://..."
 *   NEXT_PUBLIC_BRAND_IMG_ADMIN_COMMAND="https://..."
 *   NEXT_PUBLIC_BRAND_IMG_ADMIN_PAYMENTS="https://..."
 *
 * The Cloudinary public IDs match the image names below.
 * The showcase can also render its built-in phone screen when no image URL is supplied.
 */

const baseCdnUrl = process.env.NEXT_PUBLIC_BRAND_CDN_BASE_URL?.trim().replace(/\/+$/, "") || "";
const cloudinaryBaseUrl = "https://res.cloudinary.com/o19vnkym/image/upload";

function resolveCloudImage(directEnv: string | undefined, filename: string): string {
  const direct = directEnv?.trim();
  if (direct && /^https:\/\//i.test(direct)) return direct;
  // The images are at this Cloudinary account's root. Ignore the older
  // /schooldb folder setting when it points to the same account.
  if (baseCdnUrl.startsWith(cloudinaryBaseUrl)) {
    return `${cloudinaryBaseUrl}/${filename}`;
  }
  if (baseCdnUrl && /^https:\/\//i.test(baseCdnUrl)) {
    return `${baseCdnUrl}/${filename}`;
  }
  return `${cloudinaryBaseUrl}/${filename}`;
}

export const brandCloudImages: Record<LiveScreenId, string> = {
  "student-overview": resolveCloudImage(
    process.env.NEXT_PUBLIC_BRAND_IMG_STUDENT_OVERVIEW,
    "student-overview.png",
  ),
  "student-attendance": resolveCloudImage(
    process.env.NEXT_PUBLIC_BRAND_IMG_STUDENT_ATTENDANCE,
    "student-attendance.png",
  ),
  "student-results": resolveCloudImage(
    process.env.NEXT_PUBLIC_BRAND_IMG_STUDENT_RESULTS,
    "student-results.png",
  ),
  "student-homework": resolveCloudImage(
    process.env.NEXT_PUBLIC_BRAND_IMG_STUDENT_HOMEWORK,
    "student-homework.png",
  ),
  "admin-command": resolveCloudImage(
    process.env.NEXT_PUBLIC_BRAND_IMG_ADMIN_COMMAND,
    "admin-command-center.png",
  ),
  "admin-payments": resolveCloudImage(
    process.env.NEXT_PUBLIC_BRAND_IMG_ADMIN_PAYMENTS,
    "admin-payments.png",
  ),
};

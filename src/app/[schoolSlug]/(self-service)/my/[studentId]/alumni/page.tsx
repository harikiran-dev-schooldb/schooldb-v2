import { redirect } from "next/navigation";

import { AlumniSelfService } from "@/features/alumni/AlumniSelfService";
import { getOwnAlumniProfile } from "@/features/alumni/self-service";
import { requireStudentAccess } from "@/lib/student-access";

export default async function AlumniSelfServicePage({
  params,
}: {
  params: Promise<{ schoolSlug: string; studentId: string }>;
}) {
  const { schoolSlug, studentId } = await params;
  const { membership, student } = await requireStudentAccess(schoolSlug, studentId);
  if (membership.role !== "STUDENT" || student.status !== "ALUMNI") redirect(`/${schoolSlug}/my/${studentId}`);
  const profile = await getOwnAlumniProfile(studentId, schoolSlug);
  return <AlumniSelfService initialProfile={{ ...profile, updatedAt: profile.updatedAt.toISOString() }} />;
}

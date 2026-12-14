import type { ReactNode } from "react";

import { StudentContextHeader } from "@/components/self-service/StudentContextHeader";
import { StudentWorkspaceNav } from "@/components/self-service/StudentWorkspaceNav";
import { requireStudentAccess } from "@/lib/student-access";

export default async function StudentLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ schoolSlug: string; studentId: string }>;
}) {
  const { schoolSlug, studentId } = await params;
  const { student } = await requireStudentAccess(schoolSlug, studentId);

  return (
    <div className="grid min-w-0 gap-4 sm:gap-5 lg:grid-cols-[13.75rem_minmax(0,1fr)] lg:gap-6 print:block">
      <aside className="min-w-0 space-y-3 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto lg:pb-2 print:hidden">
        <StudentContextHeader student={student} />
        <StudentWorkspaceNav base={`/${schoolSlug}/my/${studentId}`} alumni={student.status === "ALUMNI"} />
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

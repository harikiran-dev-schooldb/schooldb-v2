import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, UserRound } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { listAccessibleStudents } from "@/lib/student-access";

export default async function StudentPickerPage({
  params,
}: {
  params: Promise<{ schoolSlug: string }>;
}) {
  const { schoolSlug } = await params;
  const { students } = await listAccessibleStudents(schoolSlug);

  if (students.length === 1) {
    redirect(`/${schoolSlug}/my/${students[0].id}`);
  }

  return (
    <section className="space-y-6">
      <PageHeader title="Choose a student" description="Open the dashboard for a student linked to this account." eyebrow="Family workspace" />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {students.map((student) => {
          const enrollment = student.enrollments[0];

          return (
            <Link key={student.id} href={`/${schoolSlug}/my/${student.id}`} prefetch={false} className="premium-card group flex min-w-0 items-start gap-3 p-4 transition-colors hover:border-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                <UserRound aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="break-words font-semibold group-hover:text-primary">{student.fullName || "Student"}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {enrollment ? `${enrollment.class.name} · Section ${enrollment.section.name}` : "No active enrollment"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Admission {student.admissionNo}</p>
              </div>
              <ArrowRight aria-hidden="true" className="mt-2 size-4 shrink-0 text-primary" />
            </Link>
          );
        })}
      </div>
    </section>
  );
}

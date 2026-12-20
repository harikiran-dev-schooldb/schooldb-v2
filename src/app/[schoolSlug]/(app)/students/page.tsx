"use client";

import { PageHeader } from "@/components/common/PageHeader";
import { AddStudentButton } from "@/features/students/components/AddStudentButton";
import { StudentTable } from "@/features/students/components/StudentTable";
import { useSchool } from "@/contexts/school-context";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useParams } from "next/navigation";

export default function StudentPage() {
  const { membership } = useSchool();
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const canManageStudents = hasModuleAccess(membership, "STUDENTS", "MANAGE");

  return (
    <div className="schooldb-page-enter space-y-4 pb-10">
      <PageHeader
        title="Students"
        description="Manage student records, admissions, enrollment details, and academic information."
        action={
          <>
            <Button asChild variant="outline">
              <Link href={`/${schoolSlug}/students/class-report`}>
                Class-wise report
              </Link>
            </Button>
            {canManageStudents ? <AddStudentButton /> : null}
          </>
        }
      />

      <section>
        <StudentTable />
      </section>
    </div>
  );
}

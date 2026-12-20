import { PageHeader } from "@/components/common/PageHeader";
import { AddTeacherButton } from "@/features/teachers/components/AddTeacherButton";
import { TeacherTable } from "@/features/teachers/components/TeacherTable";

export default function TeachersPage() {
  return (
    <div className="schooldb-page-enter space-y-4 pb-10">
      <PageHeader
        title="Teachers"
        description="Manage school teachers, assignments, and staff contact records."
        action={<AddTeacherButton />}
      />

      <section>
        <TeacherTable />
      </section>
    </div>
  );
}

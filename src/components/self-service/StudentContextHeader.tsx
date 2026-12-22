import { Badge } from "@/components/ui/badge";

export function StudentContextHeader({
  student,
}: {
  student: {
    id: string;
    fullName: string | null;
    admissionNo: string;
    imageUrl?: string | null;
    status: string;
    relationship: string | null;
    enrollments: Array<{
      class: { name: string };
      section: { name: string };
      academicYear: { name: string };
    }>;
  };
}) {
  const enrollment = student.enrollments[0];
  const initials = (student.fullName?.trim() || "Student")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("");

  return (
    <section aria-label="Current student" className="premium-card overflow-hidden border-t-[3px] border-t-primary p-3.5">
      <div className="flex min-w-0 items-start gap-3">
        <div
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary bg-cover bg-center text-sm font-extrabold text-primary-foreground shadow-sm"
          style={student.imageUrl ? { backgroundImage: `url(${JSON.stringify(student.imageUrl)})` } : undefined}
          role={student.imageUrl ? "img" : undefined}
          aria-label={student.imageUrl ? `${student.fullName || "Student"} profile photo` : undefined}
        >
          {!student.imageUrl && initials}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="break-words text-base leading-snug font-semibold text-foreground">
              {student.fullName || "Student"}
            </p>
            {student.relationship && student.relationship !== "Self" && (
              <Badge variant="outline" className="rounded-full">
                {student.relationship}
              </Badge>
            )}
          </div>
          <p className="mt-1 break-words text-xs leading-5 text-muted-foreground">
            {enrollment
              ? `${enrollment.class.name} · Section ${enrollment.section.name}`
              : student.status === "ALUMNI" ? "Alumni profile" : "No active enrollment"}
          </p>
        </div>
      </div>

      <dl className="mt-3 hidden space-y-1.5 border-t pt-3 text-xs lg:block">
        {enrollment ? (
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Current enrollment year</dt>
            <dd className="text-right font-medium">{enrollment.academicYear.name}</dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground">Admission no.</dt>
          <dd className="min-w-0 break-words text-right font-medium">{student.admissionNo}</dd>
        </div>
      </dl>
    </section>
  );
}

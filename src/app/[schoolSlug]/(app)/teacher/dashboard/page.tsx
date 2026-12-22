import Link from "next/link";
import {
  BellRing,
  CalendarCheck,
  CircleDollarSign,
  ClipboardList,
  Clock3,
  Layers3,
  GraduationCap,
  UserRound,
} from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { WorkspaceMetricCard } from "@/components/common/WorkspaceMetricCard";
import { TeacherFollowUpsPanel } from "@/features/student-follow-ups/components/TeacherFollowUpsPanel";
import { requireCurrentTeacher, requireRole } from "@/lib/auth";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import { prisma } from "@/lib/prisma";
import { isRouteAllowed } from "@/lib/route-access";

export default async function TeacherDashboardPage({
  params,
}: {
  params: Promise<{ schoolSlug: string }>;
}) {
  const { schoolSlug } = await params;
  const membership = await requireRole(["TEACHER"], schoolSlug);
  const teacher = await requireCurrentTeacher(membership.schoolId);
  const showFollowUps = (teacher.resultAccess || teacher.attendanceAccess) &&
    isRouteAllowed(membership.school, "student-follow-ups") &&
    isMemberRouteAllowed(membership, "student-follow-ups");

  const academicYear = await prisma.academicYear.findFirst({
    where: { schoolId: membership.schoolId, active: true },
    orderBy: { startDate: "desc" },
    select: { id: true, name: true },
  });

  const allocations = academicYear
    ? await prisma.teacherAllocation.findMany({
        where: {
          schoolId: membership.schoolId,
          academicYearId: academicYear.id,
          teacherId: teacher.id,
          active: true,
        },
        orderBy: [
          { class: { displayOrder: "asc" } },
          { section: { displayOrder: "asc" } },
        ],
        select: {
          id: true,
          class: { select: { name: true } },
          section: { select: { name: true } },
          subject: { select: { name: true } },
        },
      })
    : [];

  const classAssignments = academicYear
    ? await prisma.classTeacherAssignment.findMany({
        where: {
          schoolId: membership.schoolId,
          academicYearId: academicYear.id,
          teacherId: teacher.id,
          active: true,
        },
        orderBy: [
          { class: { displayOrder: "asc" } },
          { section: { displayOrder: "asc" } },
        ],
        select: {
          id: true,
          class: { select: { name: true } },
          section: { select: { name: true } },
        },
      })
    : [];

  const links = [
    {
      title: "My Profile",
      description: "View your details, assignments, attendance, leave and payroll.",
      href: `/${schoolSlug}/teacher/profile`,
      icon: UserRound,
    },
    ...(teacher.attendanceAccess ? [{
      title: "Mark Attendance",
      description: "Open attendance for your assigned classes and sections.",
      href: `/${schoolSlug}/attendance`,
      icon: CalendarCheck,
    }] : []),
    ...(teacher.homeworkAccess ? [{
      title: "Homework",
      description: "Create and review homework for your assigned classes.",
      href: `/${schoolSlug}/homework`,
      icon: ClipboardList,
    }] : []),
    ...(teacher.examAccess ? [{
      title: "Exams & Results",
      description: "View exams and complete permitted result work.",
      href: `/${schoolSlug}/exams`,
      icon: GraduationCap,
    }] : []),
    ...(teacher.timetableAccess ? [{
      title: "My Timetable",
      description: "View your teaching schedule.",
      href: `/${schoolSlug}/timetable/teacher`,
      icon: Clock3,
    }] : []),
    ...(classAssignments.length
      ? [
          {
            title: "Class Announcements",
            description: "Send notices to students and families in your class.",
            href: `/${schoolSlug}/notifications`,
            icon: BellRing,
          },
          ...(teacher.feeAccess ? [{
            title: "Class Fee View",
            description: "Review outstanding fees for your assigned classes (read only).",
            href: `/${schoolSlug}/fees/outstanding`,
            icon: CircleDollarSign,
          }] : []),
        ]
      : []),
  ];

  return (
    <div className="space-y-4 sm:space-y-5 pb-8">
      <PageHeader
        eyebrow="Teacher workspace"
        title={`Welcome, ${teacher.fullName}`}
        description={academicYear
          ? `${academicYear.name} · Your classes, attendance, homework and results in one place.`
          : "Your teaching workspace. No active academic year is configured yet."}
      />

      <section aria-label="Teaching summary" className="grid grid-cols-2 gap-3">
        <WorkspaceMetricCard compact icon={Layers3} label="Teaching allocations" value={allocations.length} helper={academicYear?.name ?? "No active year"} />
        <WorkspaceMetricCard compact icon={GraduationCap} label="Class sections" value={classAssignments.length} helper="Class teacher responsibilities" />
      </section>

      {showFollowUps && <TeacherFollowUpsPanel schoolSlug={schoolSlug} />}

      {classAssignments.length > 0 && (
        <section className="premium-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
                Class teacher responsibility
              </p>
              <h2 className="mt-1 text-xl font-bold text-foreground">My class sections</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                You can manage daily attendance, homework, announcements, results and read-only fee follow-up for these sections.
              </p>
            </div>
            <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
              {classAssignments.length} {classAssignments.length === 1 ? "section" : "sections"}
            </span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {classAssignments.map((assignment) => (
                <span key={assignment.id} className="rounded-xl border border-border bg-card px-3 py-2 text-sm font-semibold text-foreground">
                {assignment.class.name} · {assignment.section.name}
              </span>
            ))}
          </div>
        </section>
      )}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {links.map((item) => (
          <Link
            key={item.title}
            href={item.href}
            className="premium-card rounded-2xl p-4 transition-colors hover:border-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <item.icon className="size-5" />
            </span>
            <h2 className="mt-4 font-bold text-foreground">{item.title}</h2>
            <p className="mt-1 text-sm leading-5 text-muted-foreground">{item.description}</p>
          </Link>
        ))}
      </section>

      <section className="premium-card rounded-2xl p-4 sm:p-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
              My allocations
            </p>
            <h2 className="mt-1 text-xl font-bold text-foreground">Assigned classes & subjects</h2>
          </div>
          <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
            {allocations.length} allocations
          </span>
        </div>

        {allocations.length === 0 ? (
          <p className="mt-5 rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
            No active teaching allocations found.
          </p>
        ) : (
          <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {allocations.map((allocation) => (
              <div key={allocation.id} className="rounded-2xl border border-border p-4">
                <p className="font-bold text-foreground">
                  {allocation.class.name} · {allocation.section.name}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{allocation.subject.name}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

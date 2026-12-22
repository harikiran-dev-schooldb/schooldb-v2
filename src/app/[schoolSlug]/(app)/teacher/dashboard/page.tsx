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
      accent: "border-l-primary hover:border-primary/45",
      iconClass: "bg-primary text-primary-foreground",
    },
    ...(teacher.attendanceAccess ? [{
      title: "Mark Attendance",
      description: "Open attendance for your assigned classes and sections.",
      href: `/${schoolSlug}/attendance`,
      icon: CalendarCheck,
      accent: "border-l-primary hover:border-primary/45",
      iconClass: "bg-secondary text-primary",
    }] : []),
    ...(teacher.homeworkAccess ? [{
      title: "Homework",
      description: "Create and review homework for your assigned classes.",
      href: `/${schoolSlug}/homework`,
      icon: ClipboardList,
      accent: "border-l-primary hover:border-primary/45",
      iconClass: "bg-secondary text-primary",
    }] : []),
    ...(teacher.examAccess ? [{
      title: "Exams & Results",
      description: "View exams and complete permitted result work.",
      href: `/${schoolSlug}/exams`,
      icon: GraduationCap,
      accent: "border-l-primary hover:border-primary/45",
      iconClass: "bg-secondary text-primary",
    }] : []),
    ...(teacher.timetableAccess ? [{
      title: "My Timetable",
      description: "View your teaching schedule.",
      href: `/${schoolSlug}/timetable/teacher`,
      icon: Clock3,
      accent: "border-l-primary hover:border-primary/45",
      iconClass: "bg-secondary text-primary",
    }] : []),
    ...(classAssignments.length
      ? [
          {
            title: "Class Announcements",
            description: "Send notices to students and families in your class.",
            href: `/${schoolSlug}/notifications`,
            icon: BellRing,
            accent: "border-l-primary hover:border-primary/45",
            iconClass: "bg-secondary text-primary",
          },
          ...(teacher.feeAccess ? [{
            title: "Class Fee View",
            description: "Review outstanding fees for your assigned classes (read only).",
            href: `/${schoolSlug}/fees/outstanding`,
            icon: CircleDollarSign,
            accent: "border-l-primary hover:border-primary/45",
            iconClass: "bg-secondary text-primary",
          }] : []),
        ]
      : []),
  ];

  return (
    <div className="space-y-4 pb-8">
      <PageHeader
        eyebrow="Teacher workspace"
        title={`Welcome, ${teacher.fullName}`}
        description={academicYear
          ? `${academicYear.name} · Your classes, attendance, homework and results in one place.`
          : "Your teaching workspace. No active academic year is configured yet."}
      />

      <section aria-label="Teaching summary" className="grid grid-cols-2 gap-3">
        <WorkspaceMetricCard compact tone="primary" icon={Layers3} label="Teaching allocations" value={allocations.length} helper={academicYear?.name ?? "No active year"} />
        <WorkspaceMetricCard compact tone="primary" icon={GraduationCap} label="Class sections" value={classAssignments.length} helper="Class teacher responsibilities" />
      </section>

      {showFollowUps && <TeacherFollowUpsPanel schoolSlug={schoolSlug} />}

      {classAssignments.length > 0 && (
        <section className="premium-card overflow-hidden border-l-[4px] border-l-teal-600 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-teal-700 dark:text-teal-300">
                Class teacher responsibility
              </p>
              <h2 className="mt-0.5 text-base font-extrabold text-foreground">My class sections</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Daily attendance, homework, announcements, results and read-only fee follow-up for these sections.
              </p>
            </div>
            <span className="rounded-full border border-teal-300 bg-teal-100 px-2.5 py-0.5 text-xs font-bold text-teal-900 dark:border-teal-500/35 dark:bg-teal-500/20 dark:text-teal-200">
              {classAssignments.length} {classAssignments.length === 1 ? "section" : "sections"}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {classAssignments.map((assignment) => (
              <span key={assignment.id} className="rounded-lg border border-teal-200 bg-teal-50/80 px-2.5 py-1.5 text-xs font-bold text-teal-950 dark:border-teal-500/30 dark:bg-teal-950/40 dark:text-teal-100">
                {assignment.class.name} · {assignment.section.name}
              </span>
            ))}
          </div>
        </section>
      )}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {links.map((item) => (
          <Link
            key={item.title}
            href={item.href}
            className={`premium-card premium-card-hover flex items-start gap-3 border-l-[3.5px] p-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${item.accent}`}
          >
            <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl shadow-sm ${item.iconClass}`}>
              <item.icon className="size-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-foreground">{item.title}</h2>
              <p className="mt-0.5 text-xs leading-4.5 text-muted-foreground">{item.description}</p>
            </div>
          </Link>
        ))}
      </section>

      <section className="premium-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-gradient-to-r from-secondary/50 via-muted/35 to-card px-4 py-3">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-primary">
              My allocations
            </p>
            <h2 className="text-base font-extrabold text-foreground">Assigned classes & subjects</h2>
          </div>
          <span className="rounded-full border border-primary/25 bg-secondary px-2.5 py-0.5 text-xs font-bold text-secondary-foreground">
            {allocations.length} allocations
          </span>
        </div>

        <div className="p-4">
          {allocations.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-muted/40 p-4 text-sm text-muted-foreground">
              No active teaching allocations found.
            </p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {allocations.map((allocation) => (
                <div key={allocation.id} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 px-3.5 py-2.5 transition-colors hover:border-primary/35 hover:bg-secondary/35">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-foreground">
                      {allocation.class.name} · {allocation.section.name}
                    </p>
                    <p className="truncate text-xs font-medium text-muted-foreground">{allocation.subject.name}</p>
                  </div>
                  <span className="size-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

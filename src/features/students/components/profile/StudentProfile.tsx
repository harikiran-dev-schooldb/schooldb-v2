"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Activity,
  ArrowLeft,
  Award,
  CalendarDays,
  CreditCard,
  FileText,
  GraduationCap,
  IdCard,
  LayoutDashboard,
  UserRound,
  Users,
} from "lucide-react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { ProtectedStudentContacts } from "@/features/contact-access/ContactAccessWorkspace";
import { StudentProfileHeader } from "./StudentProfileHeader";
import { StudentOverviewTab } from "./StudentOverviewTab";
import { StudentEnrollmentTab } from "./StudentEnrollmentTab";
import { StudentAttendanceTab } from "./StudentAttendanceTab";
import { StudentFeeTab } from "./StudentFeeTab";
import { StudentResultsTab } from "./StudentResultsTab";
import { StudentDocumentsTab } from "./StudentDocumentsTab";
import { StudentActivityTab } from "./StudentActivityTab";
import { StudentParentsTab } from "./StudentParents";
import { StudentDetailsTab } from "./StudentDetailsTab";
import { ConfidentialStudentCare } from "./ConfidentialStudentCare";
import { canReviewStudentConcern, canSubmitStudentConcern } from "../../confidential-care-policy";
import { StudentOverallReport } from "./StudentOverallReport";
import { useSchool } from "@/contexts/school-context";
import { isMemberSchoolPathAllowed } from "@/lib/navigation-access";
import { hasTeacherAccess } from "@/lib/teacher-access";

type Enrollment = {
  id: string;
  rollNo: string | null;
  academicYear: { id: string; name: string };
  class: { id: string; name: string };
  section: { id: string; name: string };
  houseAssignment: { house: { id: string; name: string; code: string | null; color: string | null; iconUrl: string | null } } | null;
};

export type StudentProfileData = {
  contactPrivacyPreview?: boolean;
  id: string;
  admissionNo: string;
  archivedAdmissionNo?: string | null;
  admissionNumberReused?: boolean;
  fullName: string | null;
  gender: string;
  dob: string;
  joinedDate: string | null;
  phone: string | null;
  alternatePhone: string | null;
  email: string | null;
  username: string | null;
  imageUrl: string | null;
  status: string;
  statusChangedAt: string | null;
  statusRemarks: string | null;
  createdAt: string;
  updatedAt: string;
  studentAadhar: string | null;
  apaarId: string | null;
  penNo: string | null;
  emisNo: string | null;
  bloodGroup: string | null;
  nationality: string | null;
  motherTongue: string | null;
  religion: string | null;
  category: string | null;
  caste: string | null;
  subCaste: string | null;
  address: string | null;
  city: string | null;
  district: string | null;
  state: string | null;
  pincode: string | null;
  country: string | null;
  fatherName: string | null;
  fatherPhone: string | null;
  fatherEmail: string | null;
  fatherOccupation: string | null;
  fatherQualification: string | null;
  fatherIncome: number | string | null;
  fatherAadhar: string | null;
  motherName: string | null;
  motherPhone: string | null;
  motherEmail: string | null;
  motherOccupation: string | null;
  motherQualification: string | null;
  motherIncome: number | string | null;
  motherAadhar: string | null;
  guardianName: string | null;
  guardianRelation: string | null;
  guardianPhone: string | null;
  doctorName: string | null;
  doctorPhone: string | null;
  medicalConditions: string | null;
  allergies: string | null;
  isRte: boolean;
  hostelRequired: boolean;
  transportRequired: boolean;
  remarks: string | null;
  enrollments: Enrollment[];
};

type Props = { studentId: string };

const tabs = [
  { value: "overview", label: "Overview", icon: LayoutDashboard },
  { value: "details", label: "All Details", icon: IdCard },
  { value: "enrollment", label: "Enrollment", icon: GraduationCap },
  { value: "attendance", label: "Attendance", icon: CalendarDays },
  { value: "fees", label: "Fees", icon: CreditCard },
  { value: "results", label: "Results", icon: Award },
  { value: "documents", label: "Documents", icon: FileText },
  { value: "activity", label: "Activity", icon: Activity },
  { value: "parents", label: "Parents", icon: Users },
] as const;

function StudentProfileSkeleton() {
  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="motion-safe:animate-pulse p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="size-20 shrink-0 rounded-2xl bg-muted" />
            <div className="flex-1 space-y-3">
              <div className="h-6 w-56 rounded bg-muted" />
              <div className="h-4 w-40 rounded bg-muted" />
              <div className="h-4 w-72 max-w-full rounded bg-muted" />
            </div>
          </div>
        </div>
        <div className="grid motion-safe:animate-pulse border-t sm:grid-cols-3">
          <div className="h-20 border-b bg-muted/30 p-4 sm:border-b-0 sm:border-r" />
          <div className="h-20 border-b bg-muted/20 p-4 sm:border-b-0 sm:border-r" />
          <div className="h-20 bg-muted/30 p-4" />
        </div>
      </div>
      <div className="space-y-4">
        <div className="h-12 motion-safe:animate-pulse rounded-xl bg-muted" />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-32 motion-safe:animate-pulse rounded-xl bg-muted" />
          <div className="h-32 motion-safe:animate-pulse rounded-xl bg-muted" />
        </div>
      </div>
    </div>
  );
}

function StudentProfileNotFound({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex min-h-[360px] items-center justify-center rounded-2xl border border-dashed bg-card">
      <div className="max-w-sm px-6 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-muted">
          <UserRound className="size-7 text-muted-foreground" />
        </div>
        <h2 className="mt-4 text-lg font-semibold">Student profile unavailable</h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          The student record could not be loaded. It may have been removed or you may not have access to it.
        </p>
        <Button type="button" variant="outline" className="mt-4" onClick={onRetry}>Try again</Button>
      </div>
    </div>
  );
}

export function StudentProfile({ studentId, initialTab, decisionEvidence }: Props & { initialTab?: string; decisionEvidence?: React.ReactNode }) {
  const { role, teacherAccess, school, membership } = useSchool();
  const [student, setStudent] = useState<StudentProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    async function loadStudent() {
      try {
        setLoading(true);
        const response = await fetch(`/api/v1/students/${studentId}/profile`, { cache: "no-store", signal: controller.signal });
        const result = await response.json();
        if (cancelled) return;
        if (!response.ok || !result.success) {
          setStudent(null);
          return;
        }
        setStudent(result.data);
      } catch (error) {
        if (!cancelled) {
          console.error("Failed to load student profile:", error);
          setStudent(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadStudent();
    return () => { cancelled = true; controller.abort(); };
  }, [studentId, retry]);

  if (loading) return <StudentProfileSkeleton />;
  if (!student) return <StudentProfileNotFound onRetry={() => { setLoading(true); setRetry(value => value + 1); }} />;

  const canExportCompleteReport = role === "SUPER_ADMIN" || role === "SCHOOL_ADMIN";
  const canReviewCare = canReviewStudentConcern(membership);
  const canOpenCare = canSubmitStudentConcern(membership) && (canReviewCare || student.status === "ACTIVE");
  const baseTabs = role !== "TEACHER"
    ? tabs
    : tabs.filter((tab) => {
        if (tab.value === "attendance") return hasTeacherAccess(teacherAccess, "ATTENDANCE");
        if (tab.value === "fees") return hasTeacherAccess(teacherAccess, "FEES");
        if (tab.value === "results") return hasTeacherAccess(teacherAccess, "RESULTS");
        return !["documents", "activity"].includes(tab.value);
      });

  const visibleTabs = canOpenCare ? [...baseTabs, { value: "care", label: canReviewCare ? "Confidential Care" : "Report a Concern", icon: Activity }] : baseTabs;
  const selectedTab = visibleTabs.some((tab) => tab.value === initialTab)
    ? initialTab
    : "overview";

  const headerActions = canExportCompleteReport ? (
    <>
      <StudentOverallReport studentId={studentId} compact />
      {student.status === "ACTIVE" && isMemberSchoolPathAllowed(school, membership, `/${school.slug}/compliance`, school.slug) && (
        <Button asChild variant="outline" size="sm" className="h-8 rounded-lg px-3 text-xs">
          <Link href={`/${school.slug}/compliance?studentId=${encodeURIComponent(studentId)}`}>APAAR &amp; compliance</Link>
        </Button>
      )}
      {["ACTIVE", "ALUMNI"].includes(student.status) && isMemberSchoolPathAllowed(school, membership, `/${school.slug}/alumni`, school.slug) && (
        <Button asChild variant="outline" size="sm" className="h-8 rounded-lg px-3 text-xs">
          <Link href={`/${school.slug}/alumni?studentId=${encodeURIComponent(studentId)}`}>Alumni lifecycle</Link>
        </Button>
      )}
    </>
  ) : null;

  return (
    <div className="space-y-4 sm:space-y-5">
      <Button asChild variant="outline" size="sm" className="h-8 rounded-full px-3 text-xs font-medium shadow-xs">
        <Link href={`/${school.slug}/students`}><ArrowLeft className="size-3.5" /> Student directory</Link>
      </Button>
      <StudentProfileHeader student={student} actions={headerActions} />
      {student.contactPrivacyPreview && <ProtectedStudentContacts studentId={studentId} />}
      <Tabs key={visibleTabs.map(tab => tab.value).join(":")} defaultValue={selectedTab} className="w-full">
        <div className="sticky top-0 z-10 -mx-1 bg-background/90 px-1 py-1.5 backdrop-blur-md">
          <div className="overflow-x-auto">
            <TabsList className="flex h-auto min-w-max w-full justify-start gap-1 rounded-2xl border bg-card/95 p-1.5 shadow-sm">
              {visibleTabs.map((tab) => {
                const Icon = tab.icon;
                return (
                  <TabsTrigger
                    key={tab.value}
                    value={tab.value}
                    className="group relative min-h-10 shrink-0 gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-muted-foreground transition-all hover:bg-muted/70 hover:text-foreground data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:to-violet-600 data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:shadow-indigo-500/25 sm:text-sm"
                  >
                    <Icon className="size-4" />
                    <span>{tab.label}</span>
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </div>
        </div>

        <TabsContent value="overview" className="mt-3">{decisionEvidence}<StudentOverviewTab student={student} /></TabsContent>
        <TabsContent value="details" className="mt-3"><StudentDetailsTab student={student} /></TabsContent>
        <TabsContent value="enrollment" className="mt-3"><StudentEnrollmentTab student={student} /></TabsContent>
        {visibleTabs.some((tab) => tab.value === "attendance") ? <TabsContent value="attendance" className="mt-3"><StudentAttendanceTab studentId={studentId} /></TabsContent> : null}
        {visibleTabs.some((tab) => tab.value === "fees") ? <TabsContent value="fees" className="mt-3"><StudentFeeTab studentId={studentId} /></TabsContent> : null}
        {visibleTabs.some((tab) => tab.value === "results") ? <TabsContent value="results" className="mt-3"><StudentResultsTab studentId={studentId} /></TabsContent> : null}
        {visibleTabs.some((tab) => tab.value === "documents") ? <TabsContent value="documents" className="mt-3"><StudentDocumentsTab student={student} /></TabsContent> : null}
        {visibleTabs.some((tab) => tab.value === "activity") ? <TabsContent value="activity" className="mt-3"><StudentActivityTab studentId={studentId} /></TabsContent> : null}
        {canOpenCare && <TabsContent value="care" className="mt-3"><ConfidentialStudentCare key={studentId} studentId={studentId} schoolSlug={school.slug} canReview={canReviewCare} active={student.status === "ACTIVE"} /></TabsContent>}
        <TabsContent value="parents" className="mt-3"><StudentParentsTab student={student} /></TabsContent>
      </Tabs>
    </div>
  );
}

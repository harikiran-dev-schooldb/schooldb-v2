import { StudentProfile } from "@/features/students/components/profile/StudentProfile";
import { StudentDecisionPanel } from "@/features/students/components/profile/StudentDecisionPanel";
import { requireTenant } from "@/lib/auth";
import { isRouteAllowed } from "@/lib/route-access";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import { hasModuleAccess, type StaffPermissionModule } from "@/lib/staff-permissions";

type Props = { params: Promise<{id:string;schoolSlug:string}>;searchParams:Promise<{tab?:string}> };

export default async function StudentProfilePage({params,searchParams}:Props) {
  const [{id,schoolSlug},{tab}]=await Promise.all([params,searchParams]);
  const member=await requireTenant(schoolSlug);
  const canRead=(route:string,module:StaffPermissionModule)=>isRouteAllowed(member.school,route)&&isMemberRouteAllowed(member,route)&&hasModuleAccess(member,module,"VIEW");
  const showEvidence=["SUPER_ADMIN","SCHOOL_ADMIN"].includes(member.role)&&canRead("students","STUDENTS");
  const decisionEvidence=showEvidence ? <StudentDecisionPanel schoolId={member.schoolId} schoolSlug={schoolSlug} studentId={id}
      attendance={canRead("attendance/reports/student","ATTENDANCE")} academics={canRead("exams","LEARNING")} followUps={canRead("student-follow-ups","LEARNING")}/> : null;
  return <StudentProfile key={`${id}:${tab ?? "overview"}`} studentId={id} initialTab={tab} decisionEvidence={decisionEvidence}/>;
}

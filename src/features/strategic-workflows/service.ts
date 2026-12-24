import {
  findActiveWorkflowAcademicYear,
  findStrategicWorkflows,
  findStrategicWorkflowStaff,
  findStrategicWorkflowStudents,
  findStrategicWorkflowTeachers,
} from "./repository";

export async function getStrategicWorkflowsPageData(params: {
  schoolId: string;
  isAdmin: boolean;
  userId: string;
  roles: string[];
}) {
  const activeYear = await findActiveWorkflowAcademicYear(params.schoolId);
  const [allWorkflows, staff, students, teachers] = await Promise.all([
    findStrategicWorkflows({
      schoolId: params.schoolId,
      isAdmin: params.isAdmin,
      userId: params.userId,
    }),
    findStrategicWorkflowStaff({
      schoolId: params.schoolId,
      roles: params.roles,
    }),
    activeYear
      ? findStrategicWorkflowStudents({
          schoolId: params.schoolId,
          academicYearId: activeYear.id,
        })
      : Promise.resolve([]),
    findStrategicWorkflowTeachers(params.schoolId),
  ]);

  return { allWorkflows, staff, students, teachers };
}

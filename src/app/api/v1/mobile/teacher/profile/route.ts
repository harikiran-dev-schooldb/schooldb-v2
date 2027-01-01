import { requireCurrentTeacher, requireRole } from "@/lib/auth";
import { apiHandler } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { contactPrivacyEnforced } from "@/features/contact-access/enforcement";
import { redactContactPhones } from "@/features/contact-access/preview";

export async function GET() {
  return apiHandler(async () => {
    const membership = await requireRole(["TEACHER"]);
    const teacher = await requireCurrentTeacher(membership.schoolId);

    const allocations = await prisma.teacherAllocation.findMany({
      where: {
        schoolId: membership.schoolId,
        teacherId: teacher.id,
        active: true,
        academicYear: { active: true },
      },
      orderBy: [
        { class: { displayOrder: "asc" } },
        { section: { displayOrder: "asc" } },
        { subject: { displayOrder: "asc" } },
      ],
      select: {
        classId: true,
        sectionId: true,
        subjectId: true,
        class: { select: { name: true } },
        section: { select: { name: true } },
        subject: { select: { name: true } },
      },
    });

    const classKeys = new Set(
      allocations.map((item) => `${item.classId}:${item.sectionId}`),
    );
    const subjectIds = new Set(allocations.map((item) => item.subjectId));

    const profile = await contactPrivacyEnforced(membership.schoolId) ? redactContactPhones(teacher) : teacher;
    return ApiResponse.success({
      schoolName: membership.school.name,
      teacher: {
        id: teacher.id,
        employeeId: teacher.employeeId,
        fullName: teacher.fullName,
        gender: teacher.gender,
        dob: teacher.dob,
        joiningDate: teacher.joiningDate,
        phone: profile.phone,
        alternatePhone: profile.alternatePhone,
        email: profile.email,
        qualification: teacher.qualification,
        designation: teacher.designation,
        experience: teacher.experience,
        bloodGroup: teacher.bloodGroup,
        imageUrl: teacher.imageUrl,
        address: profile.address,
        city: profile.city,
        district: profile.district,
        state: profile.state,
        pincode: profile.pincode,
      },
      summary: {
        classCount: classKeys.size,
        subjectCount: subjectIds.size,
      },
      allocations: allocations.map((item) => ({
        className: item.class.name,
        sectionName: item.section.name,
        subjectName: item.subject.name,
      })),
    });
  });
}

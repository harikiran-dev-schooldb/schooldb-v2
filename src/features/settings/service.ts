import {
  findPendingStudentProfileImageRequest,
  findPendingStudentProfileImageRequests,
} from "./repository";

export async function hasPendingStudentProfileImageRequest(studentId: string) {
  const request = await findPendingStudentProfileImageRequest(studentId);
  return Boolean(request);
}

export async function listPendingStudentProfileImageRequests(schoolId: string) {
  return findPendingStudentProfileImageRequests(schoolId);
}

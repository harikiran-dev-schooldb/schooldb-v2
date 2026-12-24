import { compareRoster } from "../../../lib/roster-order.ts";
type AttendanceResult = {
  total: number;
  attendancePercentage: number;
};

type StudentWithRollNumber = {
  rollNo: number | null;
  fullName: string | null;
};

export function isLowAttendance(
  result: AttendanceResult,
  threshold: number,
) {
  return result.total > 0 && result.attendancePercentage < threshold;
}

export function compareStudentsByRollNumber(
  first: StudentWithRollNumber,
  second: StudentWithRollNumber,
) {
  return compareRoster(first, second);
}

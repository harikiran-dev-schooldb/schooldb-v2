export const MIN_ATTENDANCE_SESSIONS = 20;

export type AttendanceSignal = {
  percentage: number;
  sessions: number;
  threshold: number;
};

export function interventionSignal(failedResults: number, attendance?: AttendanceSignal) {
  const failures = Number.isSafeInteger(failedResults) && failedResults > 0 ? failedResults : 0;
  const lowAttendance = Boolean(attendance &&
    Number.isFinite(attendance.percentage) && attendance.percentage >= 0 &&
    attendance.percentage <= 100 && Number.isFinite(attendance.threshold) &&
    attendance.threshold > 0 && attendance.threshold <= 100 &&
    Number.isSafeInteger(attendance.sessions) && attendance.sessions >= MIN_ATTENDANCE_SESSIONS &&
    attendance.percentage < attendance.threshold);
  if (!failures && !lowAttendance) return null;

  const priority = failures >= 3 || (failures > 0 && lowAttendance) ? "HIGH" : "NORMAL";
  const reasons: string[] = [];
  if (failures) reasons.push(`${failures} failed or absent examination result${failures === 1 ? "" : "s"}`);
  if (lowAttendance && attendance) {
    reasons.push(`${attendance.percentage}% attendance across ${attendance.sessions} marked sessions (school threshold ${attendance.threshold}%)`);
  }
  return { priority, failedResults: failures, lowAttendance, reasons } as const;
}

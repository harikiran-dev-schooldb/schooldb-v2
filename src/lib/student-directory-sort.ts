import { compareAcademicClasses, compareRoster, sortRoster } from "./roster-order.ts";

export const STUDENT_SORT_COLUMNS = ["admissionNo", "fullName", "rollNo", "className", "sectionName", "dob", "gender", "bloodGroup", "isRte", "fatherName", "phone", "status"] as const;
export type StudentSortColumn = typeof STUDENT_SORT_COLUMNS[number];
const natural = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
const object = (value: unknown): Record<string, unknown> => value && typeof value === "object" ? value as Record<string, unknown> : {};
function value(row: unknown, column: StudentSortColumn) {
  const item = object(row);
  const enrollment = object(Array.isArray(item.enrollments) ? item.enrollments[0] : null);
  if (column === "className") return object(enrollment.class).name;
  if (column === "sectionName") return object(enrollment.section).name;
  if (column === "rollNo") return enrollment.rollNo;
  const result = item[column];
  return result instanceof Date ? result.getTime() : result;
}

export function sortStudentDirectory<T>(rows: T[], column?: StudentSortColumn, direction: "asc" | "desc" = "asc") {
  if (!column) return sortRoster(rows);
  return [...rows].sort((a, b) => {
    const first = value(a, column), second = value(b, column);
    const missingFirst = first == null || first === "", missingSecond = second == null || second === "";
    if (missingFirst !== missingSecond) return missingFirst ? 1 : -1;
    const difference = missingFirst ? 0 : column === "className" ? compareAcademicClasses(String(first), String(second)) :
      typeof first === "number" && typeof second === "number" ? first - second :
      typeof first === "boolean" && typeof second === "boolean" ? Number(first) - Number(second) : natural.compare(String(first), String(second));
    return (direction === "desc" ? -difference : difference) || compareRoster(a, b);
  });
}

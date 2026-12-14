export type StudentExamOption = {
  id: string;
  name: string;
  firstExamDate: Date;
};

export function newestExamFirst<T extends StudentExamOption>(options: readonly T[]): T[] {
  return [...options].sort((a, b) =>
    b.firstExamDate.getTime() - a.firstExamDate.getTime() ||
    a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
  );
}

export function selectStudentExam<T extends StudentExamOption>(options: readonly T[], requested: unknown): T | null {
  const ordered = newestExamFirst(options);
  return (typeof requested === "string" ? ordered.find(exam => exam.id === requested) : undefined) ?? ordered[0] ?? null;
}

export function schoolExamToday(now = new Date()): Date {
  const parts = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)!.value;
  return new Date(get("year") + "-" + get("month") + "-" + get("day") + "T00:00:00.000Z");
}

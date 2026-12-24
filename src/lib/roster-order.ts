const natural = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
const record = (value: unknown): Record<string, unknown> => value && typeof value === "object" ? value as Record<string, unknown> : {};
const text = (value: unknown) => typeof value === "string" ? value.trim() : "";

export function academicClassRank(value: string) {
  const name = value.toLowerCase().replace(/\b(class|grade|standard|std)\b/g, "").replace(/[^a-z0-9]/g, "");
  if (/^(prekg|prekindergarten|playgroup|playschool|prenursery)$/.test(name)) return -4;
  if (name === "nursery") return -3;
  if (/^(lkg|lowerkg|lowerkindergarten|juniorkg|jrkg|pp1)$/.test(name)) return -2;
  if (/^(ukg|upperkg|upperkindergarten|seniorkg|srkg|pp2|kg|kindergarten)$/.test(name)) return -1;
  const roman = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii"];
  if (roman.includes(name)) return roman.indexOf(name) + 1;
  const number = name.match(/^\d+/);
  return number ? Number(number[0]) : Number.MAX_SAFE_INTEGER;
}

export function compareAcademicClasses(a: string, b: string) {
  return academicClassRank(a) - academicClassRank(b) || natural.compare(a, b);
}

function key(value: unknown) {
  const row = record(value);
  const enrollment = record(row.studentEnrollment ?? row.enrollment ?? (Array.isArray(row.enrollments) ? row.enrollments[0] : row));
  const student = record(enrollment.student ?? row.student ?? row);
  const cls = record(enrollment.class), section = record(enrollment.section);
  const rawRoll = enrollment.rollNo ?? row.rollNo;
  const roll = rawRoll === null || rawRoll === undefined || rawRoll === "" ? NaN : Number(rawRoll);
  return {
    classOrder: typeof cls.displayOrder === "number" ? cls.displayOrder : typeof row.classDisplayOrder === "number" ? row.classDisplayOrder : 0,
    className: text(cls.name ?? enrollment.className ?? row.className ?? (typeof row.class === "string" ? row.class : undefined)),
    sectionOrder: typeof section.displayOrder === "number" ? section.displayOrder : typeof row.sectionDisplayOrder === "number" ? row.sectionDisplayOrder : 0,
    sectionName: text(section.name ?? enrollment.sectionName ?? row.sectionName ?? (typeof row.section === "string" ? row.section : undefined)),
    roll: Number.isFinite(roll) && roll > 0 ? roll : Number.MAX_SAFE_INTEGER,
    admission: text(student.admissionNo ?? row.admissionNo), name: text(student.fullName ?? row.fullName ?? row.studentName ?? row.student),
    id: text(row.id),
  };
}

/** Class → section → numeric roll → natural admission number; unassigned rosters last. */
export function compareRoster(a: unknown, b: unknown) {
  const first = key(a), second = key(b);
  if (Boolean(first.className) !== Boolean(second.className)) return first.className ? -1 : 1;
  return first.classOrder - second.classOrder || compareAcademicClasses(first.className, second.className) ||
    first.sectionOrder - second.sectionOrder || natural.compare(first.sectionName, second.sectionName) ||
    first.roll - second.roll || natural.compare(first.admission, second.admission) ||
    natural.compare(first.name, second.name) || natural.compare(first.id, second.id);
}

export function sortRoster<T>(rows: T[]): T[] { return [...rows].sort(compareRoster); }

export function isRosterRow(value: unknown) {
  const item = key(value);
  return Boolean(item.className && (item.admission || item.name || item.roll !== Number.MAX_SAFE_INTEGER));
}

export function sortClasses<T extends { name: string; displayOrder?: number }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || compareAcademicClasses(a.name, b.name));
}

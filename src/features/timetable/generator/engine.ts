export const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"] as const;
export type Day = (typeof DAYS)[number];
export type Allocation = { id: string; teacherId: string; subjectId: string; classId: string; sectionId: string };
export type Period = { id: string; startTime: string; endTime: string };
export type Entry = { allocationId: string; day: Day; periodId: string };
export type Occupied = Entry & { teacherId: string; classId: string; sectionId: string; subjectId: string; active: boolean };
export type Target = { allocationId: string; weekly: number };

function time(value: string) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new Error("Invalid school period time.");
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}

export function planTimetable(input: {
  allocations: Allocation[]; periods: Period[]; existing: Occupied[];
  days: Day[]; periodIds: string[]; targets: Target[]; teacherDailyMax: number;
}) {
  const periods = new Map(input.periods.map(p => {
    const start = time(p.startTime), end = time(p.endTime);
    if (start >= end) throw new Error("Invalid school period range.");
    return [p.id, { start, end }] as const;
  }));
  const allocations = new Map(input.allocations.map(a => [a.id, a]));
  const occupied = [...input.existing];
  const entries: Entry[] = [];
  const demand = input.targets.map(t => {
    const allocation = allocations.get(t.allocationId);
    if (!allocation || !Number.isInteger(t.weekly) || t.weekly < 0 || t.weekly > 36) throw new Error("Invalid allocation target.");
    const existing = occupied.filter(e => e.active && e.allocationId === t.allocationId).length;
    return { allocation, weekly: t.weekly, existing, remaining: Math.max(0, t.weekly - existing) };
  });
  if (new Set(input.targets.map(t => t.allocationId)).size !== input.targets.length) throw new Error("Duplicate allocation target.");
  const slots = DAYS.filter(d => input.days.includes(d)).flatMap(day => input.periodIds.map(periodId => ({ day, periodId })));
  if (slots.some(s => !periods.has(s.periodId)) || occupied.some(e => !periods.has(e.periodId))) throw new Error("Unknown school period.");
  const byTeacher = new Map<string, Occupied[]>();
  const byClass = new Map<string, Occupied[]>();
  const teacherKey = (day: Day, id: string) => JSON.stringify([day, id]);
  const classKey = (day: Day, classId: string, sectionId: string) => JSON.stringify([day, classId, sectionId]);
  const index = (e: Occupied) => {
    const tk = teacherKey(e.day, e.teacherId), ck = classKey(e.day, e.classId, e.sectionId);
    if (!byTeacher.has(tk)) byTeacher.set(tk, []);
    if (!byClass.has(ck)) byClass.set(ck, []);
    byTeacher.get(tk)!.push(e);
    byClass.get(ck)!.push(e);
  };
  occupied.forEach(index);
  const overlaps = (left: string, right: string) => {
    const a = periods.get(left)!, b = periods.get(right)!;
    return a.start < b.end && b.start < a.end;
  };
  const available = (a: Allocation, slot: { day: Day; periodId: string }) => {
    const teacher = byTeacher.get(teacherKey(slot.day, a.teacherId)) ?? [];
    const group = byClass.get(classKey(slot.day, a.classId, a.sectionId)) ?? [];
    return teacher.filter(e => e.active).length < input.teacherDailyMax &&
      !teacher.some(e => overlaps(e.periodId, slot.periodId)) &&
      !group.some(e => overlaps(e.periodId, slot.periodId));
  };
  const rank = (a: Allocation, day: Day) => {
    const group = (byClass.get(classKey(day, a.classId, a.sectionId)) ?? []).filter(e => e.active);
    const teacher = (byTeacher.get(teacherKey(day, a.teacherId)) ?? []).filter(e => e.active);
    return [group.filter(e => e.subjectId === a.subjectId).length, teacher.length, group.length];
  };
  // Most constrained outstanding allocation first; deterministic tie breaking.
  while (true) {
    const candidates = demand.filter(d => d.remaining > 0).map(d => ({
      d, free: slots.filter(slot => available(d.allocation, slot)),
    })).filter(x => x.free.length > 0).sort((a, b) =>
      (a.free.length - a.d.remaining) - (b.free.length - b.d.remaining) ||
      b.d.remaining - a.d.remaining || a.d.allocation.id.localeCompare(b.d.allocation.id));
    const next = candidates[0];
    if (!next) break;
    const a = next.d.allocation;
    const slot = next.free.sort((left, right) => {
      const l = rank(a, left.day), r = rank(a, right.day);
      return l[0] - r[0] || l[1] - r[1] || l[2] - r[2] ||
        DAYS.indexOf(left.day) - DAYS.indexOf(right.day) ||
        periods.get(left.periodId)!.start - periods.get(right.periodId)!.start ||
        left.periodId.localeCompare(right.periodId);
    })[0];
    const entry = { ...slot, allocationId: a.id };
    entries.push(entry);
    index({ ...entry, teacherId: a.teacherId, classId: a.classId, sectionId: a.sectionId, subjectId: a.subjectId, active: true });
    next.d.remaining--;
  }
  return { entries, targets: demand.map(d => ({ allocationId: d.allocation.id, weekly: d.weekly, existing: d.existing, added: Math.max(0, d.weekly - d.existing) - d.remaining, remaining: d.remaining })) };
}

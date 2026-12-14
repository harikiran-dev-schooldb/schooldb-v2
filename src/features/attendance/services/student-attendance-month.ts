// Date-only attendance sessions are stored as PostgreSQL dates, so use UTC
// calendar boundaries. The default month follows the school's India timezone.
export function attendanceMonthKey(date: Date) {
  return date.toISOString().slice(0, 7);
}

export function currentAttendanceMonth(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit" }).formatToParts(now);
  return parts.find(part => part.type === "year")!.value + "-" + parts.find(part => part.type === "month")!.value;
}

export function boundedAttendanceMonth(value: unknown, start: Date, end: Date, now = new Date()) {
  const first = attendanceMonthKey(start);
  const last = attendanceMonthKey(end);
  const requested = typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : currentAttendanceMonth(now);
  return requested < first ? first : requested > last ? last : requested;
}

export function attendanceMonthBounds(month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error("Invalid attendance month");
  const from = new Date(month + "-01T00:00:00.000Z");
  const to = new Date(from);
  to.setUTCMonth(to.getUTCMonth() + 1);
  return { from, to };
}

export function attendanceMonthCells(month: string) {
  const { from, to } = attendanceMonthBounds(month);
  const cells: (string | null)[] = Array.from({ length: from.getUTCDay() }, () => null);
  for (const date = new Date(from); date < to; date.setUTCDate(date.getUTCDate() + 1)) {
    cells.push(date.toISOString().slice(0, 10));
  }
  while (cells.length % 7) cells.push(null);
  return cells;
}

export type CalendarStatus = "PRESENT" | "ABSENT" | "LEAVE" | "LATE";
export function primaryAttendanceStatus(statuses: readonly CalendarStatus[]) {
  return (["ABSENT", "LATE", "LEAVE", "PRESENT"] as const).find(status => statuses.includes(status)) ?? null;
}

/** Keep the selected day inside the currently displayed calendar month. */
export function selectedAttendanceDate(month: string, chosenDate: string | null, recordedDates: Iterable<string>, today: string) {
  const dates = attendanceMonthCells(month).filter((date): date is string => date !== null);
  const allowed = new Set(dates);
  if (chosenDate && allowed.has(chosenDate)) return chosenDate;
  return [...recordedDates].filter(date => allowed.has(date)).sort().at(-1) ?? (allowed.has(today) ? today : dates[0]);
}

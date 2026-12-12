export function automationDayKey(date = new Date(), timeZone = "Asia/Kolkata") {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const value = (type: "year" | "month" | "day") => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function automationHour(date = new Date(), timeZone = "Asia/Kolkata") {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hour12: false }).format(date));
}

export function isAutomationQuietHour(start: number, end: number, hour: number) {
  if (start === end) return false;
  return start > end ? hour >= start || hour < end : hour >= start && hour < end;
}

export function automationDedupeKey(input: { ruleId: string; date: string; entityId: string; channel: string; recipientId?: string | null }) {
  return `${input.ruleId}:${input.date}:${input.entityId}:${input.channel}:${input.recipientId ?? "audience"}`;
}

/** Compare and swap attempts and lease on each delivery claim. */
export function automationClaimAvailable(state: {enabled: boolean; paused: boolean; attempts: number; maxRetries: number; nextAttemptAt: Date; status: string}, now: Date) {
  return state.enabled && !state.paused && state.attempts < state.maxRetries &&
    ["QUEUED","FAILED"].includes(state.status) && state.nextAttemptAt <= now;
}

/** The existing daily cron runs around 08:15 IST; a rule is not run before its configured hour. */
export function automationDue(last: Date | null, hour: number, now: Date) {
  return (!last || automationDayKey(last) !== automationDayKey(now)) && automationHour(now) >= hour;
}

export function automationDateCutoff(now:Date, daysAgo:number) {
  const day=new Date(automationDayKey(now)+"T00:00:00Z");
  day.setUTCDate(day.getUTCDate()-daysAgo);
  return day;
}

export function candidateThresholdMet(count:number, minimum:number) {
  return Number.isSafeInteger(count)&&Number.isSafeInteger(minimum)&&minimum>0&&count>=minimum;
}

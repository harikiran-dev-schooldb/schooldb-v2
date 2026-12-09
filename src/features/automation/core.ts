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

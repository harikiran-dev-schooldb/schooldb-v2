const IST_OFFSET_MS = 330 * 60_000;
const DAY_MS = 86_400_000;

export function indiaDateRange(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const day = Number(parts.find((part) => part.type === "day")?.value);
  const dateUtc = new Date(Date.UTC(year, month - 1, day));
  const todayStart = new Date(dateUtc.getTime() - IST_OFFSET_MS);
  const tomorrowStart = new Date(todayStart.getTime() + DAY_MS);
  const monthStart = new Date(Date.UTC(year, month - 1, 1) - IST_OFFSET_MS);
  const previousMonthStart = new Date(Date.UTC(year, month - 2, 1) - IST_OFFSET_MS);
  return { dateUtc, todayStart, tomorrowStart, monthStart, previousMonthStart };
}

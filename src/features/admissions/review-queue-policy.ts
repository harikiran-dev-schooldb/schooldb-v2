export const reviewQueueFilters = ["entrance-today", "interview-today", "documents", "stalled", "approved", "waitlisted"] as const;
export type ReviewQueueFilter = typeof reviewQueueFilters[number];
export function reviewQueueFilter(value: unknown): ReviewQueueFilter | undefined {
  return reviewQueueFilters.find(item => item === value);
}
export function schoolDayBounds(now: Date) {
  const day = new Date(now.getTime() + 330 * 60000).toISOString().slice(0,10);
  const start = new Date(day + "T00:00:00+05:30");
  return { start, end: new Date(start.getTime() + 86400000) };
}
export function scorePercent(score: number | null, maximum: number | null) {
  return score !== null && maximum !== null && maximum > 0 ? Math.round(score / maximum * 1000) / 10 : null;
}

export const FOLLOW_UP_DAYS = 7;
export const DEADLINE_WINDOW_DAYS = 7;

export function indiaDay(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  return ["year", "month", "day"].map(type => parts.find(p => p.type === type)?.value).join("-");
}
export function shiftDay(day: string, days: number) {
  const date = new Date(day + "T00:00:00.000Z");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

type Notice = { sentAt: Date; deliveryStatus: "RECORDED" | "QUEUED" | "SENT" | "FAILED"; acknowledgedAt: Date | null };
export function classifyFollowUp(notice: Notice | null, today: string) {
  if (!notice) return "NO_NOTICE";
  if (notice.deliveryStatus === "FAILED") return "FAILED";
  if (notice.acknowledgedAt) return "ACKNOWLEDGED";
  if (indiaDay(notice.sentAt) <= shiftDay(today, -FOLLOW_UP_DAYS)) return "REVIEW_DUE";
  return "WAITING";
}

export type Summary = {
  students: number; consentMissing: number; consentPending: number; consentReceived: number;
  consentDeclined: number; consentNotRequired: number; apaarMissing: number; penMissing: number;
  overdueDeadlines: number; upcomingDeadlines: number; openCases: number; noNotice: number;
  failedNotices: number; followUpsDue: number;
};

export function needsDailyReminder(s: Summary, today: string) {
  const monday = new Date(today + "T00:00:00Z").getUTCDay() === 1;
  return s.overdueDeadlines + s.upcomingDeadlines + s.failedNotices + s.followUpsDue + s.noNotice > 0 ||
    (monday && s.consentMissing + s.consentPending + s.apaarMissing + s.penMissing > 0);
}

export function digestBody(s: Summary, year: string, day: string) {
  return `Academic year: ${year}. Snapshot: ${day} (IST). Active students: ${s.students}. APAAR consent: ${s.consentMissing} not recorded, ${s.consentPending} pending, ${s.consentReceived} received, ${s.consentDeclined} declined, ${s.consentNotRequired} not required. Identity fields: ${s.apaarMissing} APAAR and ${s.penMissing} PEN not recorded (not a determination of legal non-compliance). Deadlines: ${s.overdueDeadlines} overdue, ${s.upcomingDeadlines} due within 7 days. Attendance cases: ${s.openCases} unresolved, ${s.noNotice} without notice, ${s.failedNotices} latest delivery failed, ${s.followUpsDue} awaiting review after 7 days. Counts may overlap. Open Compliance to verify evidence and decide next steps. No automatic family contact.`;
}

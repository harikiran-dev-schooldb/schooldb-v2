export type DailyAttendancePoint = {
  date: string;
  total: number;
  attended: number;
  percentage: number;
};

export type DailyCollectionPoint = {
  date: string;
  amount: number;
  count: number;
};

export type ClassAttendanceStat = {
  classId: string;
  className: string;
  totalStudents: number;
  present: number;
  attendancePercentage: number;
};

export type UnmarkedSectionItem = {
  classId: string;
  className: string;
  sectionId: string;
  sectionName: string;
  studentCount: number;
};

export type DashboardAttendanceInsights = {
  topClasses: ClassAttendanceStat[];
  lowestClasses: ClassAttendanceStat[];
  unmarkedSectionsCount: number;
  unmarkedSections: UnmarkedSectionItem[];
  incompleteSessionsToday: number;
};

export type DashboardFeeAgeingBucket = {
  count: number;
  amount: number;
};

export type DashboardFeeAgeing = {
  current: DashboardFeeAgeingBucket;
  days31To60: DashboardFeeAgeingBucket;
  days61To90: DashboardFeeAgeingBucket;
  over90: DashboardFeeAgeingBucket;
};

export type DashboardComplianceSummary = {
  totalStudents: number;
  udiseCoreReady: number;
  apaarReady: number;
  penReady: number;
  readinessPercent: number;
  nextDeadline: {
    id: string;
    title: string;
    category: string;
    dueDate: string;
  } | null;
};

const DAY_MS = 86_400_000;

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day) + deltaDays * DAY_MS);
  return shifted.toISOString().slice(0, 10);
}

export function sectionKey(classId: string, sectionId: string): string {
  return `${classId}:${sectionId}`;
}

export function buildTopAndLowestClasses(
  stats: ClassAttendanceStat[],
  limit = 3,
): { topClasses: ClassAttendanceStat[]; lowestClasses: ClassAttendanceStat[] } {
  const active = stats.filter((item) => item.totalStudents > 0);
  const topClasses = [...active]
    .sort(
      (a, b) =>
        b.attendancePercentage - a.attendancePercentage ||
        a.className.localeCompare(b.className),
    )
    .slice(0, limit);

  const topIds = new Set(topClasses.map((item) => item.classId));
  const lowestClasses = [...active]
    .filter((item) => !topIds.has(item.classId))
    .sort(
      (a, b) =>
        a.attendancePercentage - b.attendancePercentage ||
        a.className.localeCompare(b.className),
    )
    .slice(0, limit);

  return { topClasses, lowestClasses };
}

export function computeUnmarkedSections(
  activeSections: UnmarkedSectionItem[],
  markedKeys: Set<string>,
  limit = 6,
): { count: number; items: UnmarkedSectionItem[] } {
  const unmarked = activeSections
    .filter(
      (section) =>
        section.studentCount > 0 &&
        !markedKeys.has(sectionKey(section.classId, section.sectionId)),
    )
    .sort(
      (a, b) =>
        a.className.localeCompare(b.className) ||
        a.sectionName.localeCompare(b.sectionName),
    );

  return {
    count: unmarked.length,
    items: unmarked.slice(0, limit),
  };
}

export function sliceTrendWindow<T extends { date: string }>(
  points: T[],
  anchorIsoDate: string,
  days: 7 | 30,
): T[] {
  const cutoff = shiftIsoDate(anchorIsoDate, -(days - 1));
  return points.filter(
    (point) => point.date >= cutoff && point.date <= anchorIsoDate,
  );
}

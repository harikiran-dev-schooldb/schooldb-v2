export const familyViews = ["HOME", "ATTENDANCE", "HOMEWORK", "EXAMS", "RESULTS", "REPORT_CARD", "TIMETABLE", "FEES", "LEAVE", "CALENDAR", "TRANSPORT", "LIBRARY", "DOCUMENTS"] as const;
export type FamilyView = typeof familyViews[number];

export function familyWorkspaceQuery(params: URLSearchParams) {
  const raw = params.get("view");
  const view = familyViews.find(item => item === raw) ?? null;
  const page = Math.max(1, Math.min(10000, /^\d{1,5}$/.test(params.get("page") ?? "") ? Number(params.get("page")) : 1));
  return {
    view, page, take: 20, skip: (page - 1) * 20,
    year: params.get("academicYearId"),
    exam: params.get("exam"),
    month: params.get("month"),
    status: params.get("status") ?? "ALL",
    subject: params.get("subject"),
    type: params.get("type"),
    category: params.get("category"),
    period: params.get("period") === "PAST" ? "PAST" as const : "UPCOMING" as const,
    day: params.get("day"),
  };
}

export function familyViewIncludes(view: FamilyView | null, ...sections: FamilyView[]) {
  return view === null || sections.includes(view);
}

export function chooseFamilyOption<T extends { id: string }>(options: readonly T[], requested: string | null) {
  return options.find(option => option.id === requested) ?? options[0] ?? null;
}

export function familyPageItems<T>(items: readonly T[], take: number) {
  return { items: items.slice(0, take), hasNext: items.length > take };
}
